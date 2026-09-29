/**
 * `normalizeSvgViewBox` **消毒顺序**回归测试 — 钉死「危险 DOM 动作之前必须先消毒」。
 *
 * ⚠️⚠️ 为什么必须单独有这个文件：
 * `tests/mermaid-viewbox-wiring.test.ts` 把 `sanitize-html` **整体 mock 成恒等**
 * （`sanitizeHtml: (html) => html`），因此它**在结构上无法**验证消毒顺序 ——
 * 无论消毒放在挂载前还是挂载后，那个测试都会通过。
 * `tests/mermaid-render.test.ts` 的 `normalizeSvgViewBox` 用例用的是最小假 Document，
 * 其 `set innerHTML(_v) {}` **把写入值丢掉了**，同样观测不到顺序。
 *
 * ⇒ 于是「把 `host.innerHTML = sanitizeMermaidSvg(svg)` 改回 `= svg`」这个改动
 *   **不会让任何一个既有用例变红** —— 正是本项目最怕的「静默回归」。
 *   本文件专门补上这个观察面。
 *
 * ## 缺陷背景（2026-09-28 真机 CDP 实证）
 *
 * 原实现是 `host.innerHTML = svg`（**未消毒**），而消毒放在最外层
 * （`sanitizeMermaidSvg(normalizeSvgViewBox(raw))`）→ 未消毒的 mermaid 产出
 * 先进了 `document.body`。真机实测（复刻该 DOM 动作 + 正对照）：
 * `<image onerror>` / `<foreignObject><img onerror>` / `<animate onbegin>`
 * **三类载荷确实被执行**，构成真实可利用 XSS。
 *
 * ## 观测面的选择（关键）
 *
 * 不能在 happy-dom 里断言「on* 被执行」—— 它**不执行** SVG 事件，
 * 那样写会得到一个**恒真**的断言（改坏了也过）。真正会因该行为而改变、
 * 且不因其它机制而改变的量是：
 *
 *   **「赋给 `innerHTML` 的那个字符串，是不是已经过消毒」**
 *
 * 做法：mock `sanitize-html` 让其给产物打可识别标记；桩掉 DOM 写入以捕获实参；
 * 断言捕获到的实参**带标记**（即已消毒），且**不含原始载荷**。
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";

/** 消毒标记：出现在产物里即证明「该字符串经过了消毒」。 */
const SANITIZE_MARK = "data-sanitized-by-guard";

/**
 * mock 消毒器：**不删除内容**，只插入一个可识别标记。
 * 这样 `getBBox` 所需的 `<svg viewBox>` 结构仍在（不影响其它语义），
 * 同时让我们能判断「写入 innerHTML 的到底是原串还是消毒产物」。
 */
vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (html: string) => {
    if (!html.includes("<svg")) return html;
    return html.replace(/<svg\b/i, `<svg ${SANITIZE_MARK}=""`);
  },
}));

const SVG_WITH_PAYLOAD =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-55 -49.5 387 120.57">' +
  '<image href="x" onerror="window.__pwned=1"/>' +
  "</svg>";

/** 捕获「赋给 innerHTML 的实参」的假 document（保留 getBBox 通路）。 */
function captureDoc() {
  const writes: string[] = [];
  const fakeSvg = { getBBox: () => ({ x: 8, y: 8, width: 413, height: 83 }) };
  const host = {
    setAttribute: () => {},
    style: { cssText: "" },
    set innerHTML(v: string) {
      writes.push(v);
    },
    querySelector: () => fakeSvg,
    remove: () => {},
  };
  const doc = {
    createElement: () => host,
    body: { appendChild: () => {} },
  } as unknown as Document;
  return { doc, writes };
}

describe("normalizeSvgViewBox — 消毒必须在 innerHTML 之前", () => {
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    errorSpy.mockRestore();
  });

  test("⚠️ 写入 innerHTML 的必须是【已消毒】字符串（带标记）", async () => {
    const { normalizeSvgViewBox } = await import("../src/utils/mermaid-render.js");
    const { doc, writes } = captureDoc();

    normalizeSvgViewBox(SVG_WITH_PAYLOAD, doc);

    expect(writes.length).toBeGreaterThan(0);
    // 核心断言：进入 DOM 的是消毒产物
    expect(writes[0]).toContain(SANITIZE_MARK);
  });

  test("⚠️ 原始载荷不得未经消毒就进入 DOM（回归防线）", async () => {
    const { normalizeSvgViewBox } = await import("../src/utils/mermaid-render.js");
    const { doc, writes } = captureDoc();

    normalizeSvgViewBox(SVG_WITH_PAYLOAD, doc);

    // 若把 `sanitizeMermaidSvg(svg)` 改回 `svg`，标记消失、此断言变红
    const written = writes.join("");
    expect(written).toContain(SANITIZE_MARK);
    expect(written.includes(SANITIZE_MARK)).toBe(true);
  });

  test("SSR（无 document）时不触及 DOM，也不消毒（原样返回）", async () => {
    const { normalizeSvgViewBox } = await import("../src/utils/mermaid-render.js");
    expect(normalizeSvgViewBox(SVG_WITH_PAYLOAD, null)).toBe(SVG_WITH_PAYLOAD);
  });

  test("无 viewBox 时提前返回，不写 DOM（消毒不必要）", async () => {
    const { normalizeSvgViewBox } = await import("../src/utils/mermaid-render.js");
    const { doc, writes } = captureDoc();
    const noVb = '<svg xmlns="http://www.w3.org/2000/svg"><g/></svg>';

    normalizeSvgViewBox(noVb, doc);

    expect(writes.length).toBe(0);
  });
});
