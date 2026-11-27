/**
 * R6 块级增量渲染验收：性能闸门（parse 调用数）、稳定块 DOM 身份、缓存命中。
 * 闸门规格（master plan R6）：约 4000 字 / 30 chunk 流式，
 * 流式阶段 parse 调用 ≤ 块数 + chunk 数；final 二阶段（开启高亮）再 + 块数。
 */
import { beforeEach, describe, expect, test } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import YdStreamingMarkdown from "../src/components/base/streaming-markdown/streaming-markdown.vue";
import { createStreamingBlockSplitter } from "../src/utils/streaming-block-split";
import {
  resetStreamingRenderStats,
  streamingRenderStats,
} from "../src/utils/streaming-render-stats";

/** 轮询等待直到条件满足，避免满载下定时器延迟导致的 flaky */
async function waitUntil(cond: () => boolean, timeoutMs = 3000) {
  const start = Date.now();
  while (!cond() && Date.now() - start < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, 10));
    await flushPromises();
  }
  if (!cond()) throw new Error("waitUntil: condition not met within timeout");
}

function buildBenchmarkDoc(): string {
  const para =
    "这是一段用于流式渲染基准的中文段落文本，长度适中，包含标点与英文 mixed words。".repeat(4);
  const blocks: string[] = [];
  for (let i = 0; i < 20; i++) {
    blocks.push(`## Section ${i}\n\n${para}`);
  }
  const md = blocks.join("\n\n") + "\n";
  return md;
}

beforeEach(() => {
  resetStreamingRenderStats();
});

describe("R6 性能闸门 — 流式 parse 调用数", () => {
  test("4000 字 × 30 chunk：流式阶段 parse ≤ 块数 + chunk 数，final 再 + 块数", async () => {
    const md = buildBenchmarkDoc();
    expect(md.length).toBeGreaterThan(3500);
    const split = createStreamingBlockSplitter();
    const blockCount = split(md).starts.length;

    const CHUNKS = 30;
    const size = Math.ceil(md.length / CHUNKS);
    const wrapper = mount(YdStreamingMarkdown, {
      props: { content: "", streaming: true, final: false, debounceInterval: 0 },
      attachTo: document.body,
    });

    resetStreamingRenderStats();
    for (let i = 0; i < CHUNKS; i++) {
      await wrapper.setProps({ content: md.slice(0, (i + 1) * size) });
      // 每个 chunk 渲染一次再喂下一个，保证 tick 数与 chunk 数一致上限
      await waitUntil(() => wrapper.vm.getRenderedHtml().includes("Section"));
      await flushPromises();
    }
    await waitUntil(() => wrapper.vm.getRenderedHtml().includes("Section 19"));
    const streamCalls = streamingRenderStats.parseCalls;
    const streamChars = streamingRenderStats.parsedChars;
    // 流式阶段：每 tick 至多 1 次尾块 parse + 每块转稳定时 1 次缓存写入 parse
    expect(streamCalls).toBeLessThanOrEqual(blockCount + CHUNKS + 1);
    // 增量语义：累计被 parse 字符量必须远小于「整篇 × chunk 数」的全量重扫
    // （旧实现 ≈ Σ 前缀长度 ≈ 6 万；块级增量 ≈ 文档 1~2 倍 + 各 tick 尾块）
    expect(streamChars).toBeLessThan((md.length * CHUNKS) / 4);

    resetStreamingRenderStats();
    await wrapper.setProps({ final: true });
    await flushPromises();
    await waitUntil(
      () => streamingRenderStats.parseCalls > 0 || wrapper.vm.getRenderedHtml().includes("hljs"),
    );
    // final 二阶段：模式位切换，每块各 parse 一次（不再随 chunk 增长）
    expect(streamingRenderStats.parseCalls).toBeLessThanOrEqual(blockCount + 1);

    wrapper.unmount();
  });
});

describe("R6 稳定块 DOM 身份", () => {
  test("尾块增长不触碰已稳定块的 DOM 元素与内容", async () => {
    const wrapper = mount(YdStreamingMarkdown, {
      props: { content: "para one\n\n", streaming: true, debounceInterval: 0 },
      attachTo: document.body,
    });
    await waitUntil(() => wrapper.vm.getRenderedHtml().includes("para one"));
    const contentEl = wrapper.find(".yd-streaming-markdown__content").element;
    const firstBlock = contentEl.children[0];
    expect(firstBlock.className).toBe("yd-streaming-markdown__block");
    const firstHtml = firstBlock.innerHTML;
    // 块的 markdown 结构必须在：块级 sanitize 若把首个标签脱壳，
    // 段落/标题/列表的包裹元素会消失，只剩裸文本（预渲染时样式全失效）
    expect(firstHtml).toContain("<p>");

    await wrapper.setProps({ content: "para one\n\npara two\n" });
    await waitUntil(() => wrapper.vm.getRenderedHtml().includes("para two"));
    expect(contentEl.children[0]).toBe(firstBlock); // 同一 DOM 节点
    expect(firstBlock.innerHTML).toBe(firstHtml); // 内容未被重写

    await wrapper.setProps({ content: "para one\n\npara two\n\npara three\n" });
    await waitUntil(() => wrapper.vm.getRenderedHtml().includes("para three"));
    expect(contentEl.children[0]).toBe(firstBlock);
    expect(firstBlock.innerHTML).toBe(firstHtml);
    expect(contentEl.children.length).toBe(3);
    wrapper.unmount();
  });
});

describe("R6 稳定块缓存", () => {
  test("内容相同的稳定块共享缓存，不重复 parse", async () => {
    resetStreamingRenderStats();
    // "a\n\na\n\na\n" → 块 ["a\n\n", "a\n\n", "a\n"]，前两块缓存 key 相同
    const wrapper = mount(YdStreamingMarkdown, {
      props: { content: "a\n\na\n\na\n", streaming: false, debounceInterval: 0 },
      attachTo: document.body,
    });
    await waitUntil(() => wrapper.vm.getRenderedHtml().includes("a"));
    // 3 块只 parse 2 次（重复块命中缓存）；final 二阶段即高亮模式，无额外 pass
    expect(streamingRenderStats.parseCalls).toBe(2);
    wrapper.unmount();
  });
});

/**
 * 跑一遍流式，返回累计被 parse 的字符量（用于线性增长断言）。
 *
 * ⚠️ `setProps` 之后必须**显式让出一个宏任务**，让 `setTimeout(0)` 的 debounce 落地。
 * 原实现用 `waitUntil(() => getRenderedHtml().length > 0)`：该条件在第一个 chunk 后
 * 恒为真 ⇒ 后续 `setProps` 在 timer 触发前反复 `clearTimeout`，多个 chunk 合并成一次
 * 渲染。实测并发跑时 c1 从 ~1930 掉到 ~500，翻倍比值被抬到 3.5× 而**误报「平方级」**
 * —— 是度量失真，不是性能回归。
 *
 * 不能等 `parseCalls` 增长（块全命中缓存时本就不增长，会误判超时），
 * 也不能用内容锚点（chunk 末尾常是半行，被 `fixBrokenMarkdown` 改写后匹配不上）。
 */
async function runStreamingChars(md: string): Promise<number> {
  const wrapper = mount(YdStreamingMarkdown, {
    props: { content: "", streaming: true, final: false, debounceInterval: 0 },
    attachTo: document.body,
  });
  resetStreamingRenderStats();
  const CHUNKS = 30;
  const size = Math.ceil(md.length / CHUNKS);
  for (let i = 0; i < CHUNKS; i++) {
    await wrapper.setProps({ content: md.slice(0, (i + 1) * size) });
    // 让 debounce 的 setTimeout(0) 必然先于下一步执行；轮询会退化成「检查得太早」
    await new Promise((resolve) => setTimeout(resolve, 20));
    await flushPromises();
  }
  // 锚点取文档末尾的**文字**而不是 `md.slice(-4)`：后者是 `"ds。\n"`，
  // 其中的换行只有在段落 `</p>` 被剥掉时才出现（旧兜底层脱壳的副产品）。
  // 文字锚点在标签保留后依然成立，也不会因块边界切分位置变化而误判。
  const tail = md.trimEnd().slice(-12);
  await waitUntil(() => wrapper.vm.getRenderedHtml().includes(tail));
  const chars = streamingRenderStats.parsedChars;
  wrapper.unmount();
  return chars;
}

describe("R6 线性增长闸门 — 随长度线性，而非 O(n²) 全量重扫", () => {
  test("文档翻倍时累计 parse 字符量近似翻倍（≤ 2.5×），拒绝平方级", async () => {
    const base = buildBenchmarkDoc();
    const double = base + base; // 约 2× 长度
    const c1 = await runStreamingChars(base);
    const c2 = await runStreamingChars(double);
    expect(c1).toBeGreaterThan(0);
    // 块级增量：流式阶段每 tick 只扫尾块 + 稳定块各 parse 一次，
    // 总 parse 字符量 ≈ O(文档长度)，文档翻倍应 ≈ 翻倍；若回退成每 chunk 全量重扫，
    // 则变成 O(chunk × 文档长度) = O(n²)，翻倍会 ≈ 4× 甚至更多。
    expect(c2).toBeLessThanOrEqual(c1 * 2.5);
  });
});
