/**
 * 块级增量渲染的性能闸门（P4）。
 *
 * 判据来自方案的实测基线（真实 Edge headless，40k 字 / 467 块文档）：
 * 全量管线 15.08 ms（parse 25% + **sanitize 81%** + DOM 14%），块级增量 3.76 ms。
 * 所以闸门不能只看 parse 次数 —— 「parse 命中缓存但每块重新消毒」这种退化
 * 必须被 `sanitizeCalls` 抓住。
 *
 * ⚠️ 这里断言的是**调用次数**而不是毫秒数：happy-dom 的绝对耗时不代表真机，
 * 毫秒断言会变成 flaky。调用次数是确定性指标，且正是复杂度的来源。
 */
import { beforeEach, describe, expect, test } from "vite-plus/test";
import { Marked } from "marked";
import { buildMarkdownBlocks, createMarkdownBlockCache } from "../src/utils/markdown-blocks";
import { markdownRenderStats, resetMarkdownRenderStats } from "../src/utils/markdown-render-stats";

const para = "这是一段用于闸门的中文段落文本，包含标点与英文 mixed words。".repeat(3);

/** 生成 6 种块型轮转的文档（与真机验收脚本同构） */
function buildDoc(nBlocks: number): string {
  const out: string[] = [];
  for (let i = 0; i < nBlocks; i++) {
    if (i % 6 === 0) out.push(`## Section ${i}\n\n${para}`);
    else if (i % 6 === 1) out.push("- item a\n- item b\n- item c");
    else if (i % 6 === 2) out.push("```js\nconst a = 1;\nconsole.log(a);\n```");
    else if (i % 6 === 3) out.push("| a | b |\n| - | - |\n| 1 | 2 |");
    else out.push(para);
  }
  return out.join("\n\n") + "\n";
}

let marked: Marked;

beforeEach(() => {
  marked = new Marked({ gfm: true, breaks: true });
  resetMarkdownRenderStats();
});

describe("块级增量 — parse/sanitize 调用数闸门", () => {
  test("首轮：每块各 parse + sanitize 一次", () => {
    const cache = createMarkdownBlockCache();
    const views = buildMarkdownBlocks(marked, buildDoc(30), cache, { mode: "p" });
    expect(views).not.toBeNull();
    const n = views!.length;
    expect(markdownRenderStats.parseCalls).toBe(n);
    expect(markdownRenderStats.sanitizeCalls).toBe(n);
  });

  test("相同内容再渲染：零 parse、零 sanitize（全命中）", () => {
    const cache = createMarkdownBlockCache();
    const doc = buildDoc(30);
    buildMarkdownBlocks(marked, doc, cache, { mode: "p" });
    resetMarkdownRenderStats();

    buildMarkdownBlocks(marked, doc, cache, { mode: "p" });
    expect(markdownRenderStats.parseCalls).toBe(0);
    // 这条是关键：只缓存 parse 不缓存 sanitize 的实现会在这里失败
    expect(markdownRenderStats.sanitizeCalls).toBe(0);
  });

  test("末尾追加：只重算尾部（≤2 块），不是全篇", () => {
    const cache = createMarkdownBlockCache();
    const doc = buildDoc(60);
    buildMarkdownBlocks(marked, doc, cache, { mode: "p" });
    const total = markdownRenderStats.parseCalls;
    resetMarkdownRenderStats();

    buildMarkdownBlocks(marked, doc + "\n新增末尾段落\n", cache, { mode: "p" });
    // 末块 raw 的尾随换行变化会让它重算，加上新块本身 → 最多 2 块
    expect(markdownRenderStats.parseCalls).toBeLessThanOrEqual(2);
    // 与全篇块数相比必须是常数级
    expect(markdownRenderStats.parseCalls).toBeLessThan(total / 10);
    expect(markdownRenderStats.sanitizeCalls).toBeLessThanOrEqual(2);
  });

  test("中间单块修改：只重算那 1 块", () => {
    const cache = createMarkdownBlockCache();
    const doc = buildDoc(60);
    buildMarkdownBlocks(marked, doc, cache, { mode: "p" });
    resetMarkdownRenderStats();

    const changed = doc.replace("item b", "item B（改）");
    buildMarkdownBlocks(marked, changed, cache, { mode: "p" });
    expect(markdownRenderStats.parseCalls).toBe(1);
    expect(markdownRenderStats.sanitizeCalls).toBe(1);
  });

  test("累计被处理字符量远小于全篇 × 次数（增量语义）", () => {
    const cache = createMarkdownBlockCache();
    const doc = buildDoc(60);
    buildMarkdownBlocks(marked, doc, cache, { mode: "p" });
    resetMarkdownRenderStats();

    // 模拟 10 次「末尾追加一个字」
    let cur = doc;
    for (let i = 0; i < 10; i++) {
      cur += `追加${i}`;
      buildMarkdownBlocks(marked, cur, cache, { mode: "p" });
    }
    // 全量重扫会是 10 × doc.length；增量应远低于此
    expect(markdownRenderStats.parsedChars).toBeLessThan(doc.length);
    expect(markdownRenderStats.sanitizedChars).toBeLessThan(doc.length);
  });

  test("mode 变更：全部重算（缓存键含 mode 位，不会串味）", () => {
    const cache = createMarkdownBlockCache();
    const doc = buildDoc(12);
    buildMarkdownBlocks(marked, doc, cache, { mode: "hl" });
    resetMarkdownRenderStats();

    buildMarkdownBlocks(marked, doc, cache, { mode: "plain" });
    // 换 mode 必须全量重算，否则关高亮后仍拿到高亮产物
    expect(markdownRenderStats.parseCalls).toBeGreaterThan(0);
    expect(markdownRenderStats.sanitizeCalls).toBe(markdownRenderStats.parseCalls);
  });

  test("块数超限退回整篇：不产生任何块级 parse 记账", () => {
    const cache = createMarkdownBlockCache();
    const views = buildMarkdownBlocks(marked, buildDoc(20), cache, { mode: "p", maxBlocks: 5 });
    expect(views).toBeNull();
    // 退回由调用方做整篇渲染，块级路径不应有记账
    expect(markdownRenderStats.parseCalls).toBe(0);
  });
});
