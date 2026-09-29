/**
 * `renderMermaidSvg` **端到端**集成测试 — 钉死 viewBox 修正的**接线**。
 *
 * ⚠️ 为什么必须单独有这个文件：
 * 单元测试只测 `expandViewBox` / `normalizeSvgViewBox` 的**逻辑**，
 * 若把 `renderMermaidSvg` 里的 `normalizeSvgViewBox(raw)` 调用删掉，
 * 那两层测试**全部照过**（已验证：74 个用例无一失败）—— 正是本项目
 * 反复踩过的「声明了但没接线」静默缺陷。此文件专门覆盖「管线是否正确串联」。
 *
 * 做法：
 *  ① `vi.mock("mermaid")` 提供返回固定 SVG 的假 api；
 *  ② `vi.mock("../src/utils/sanitize-html.js")` 令消毒恒等
 *    （happy-dom 的 DOMPurify 会丢掉 `<svg>` 外壳，与本次要验的接线无关）；
 *  ③ stub `SVGSVGElement.prototype.getBBox` 返回「比声明更大」的内容盒；
 *  ④ 断言 `renderMermaidSvg` 输出的 SVG 根标签 viewBox 已被扩张。
 */
import { describe, test, expect, vi } from "vite-plus/test";

// 假 mermaid：render 返回一张「声明 viewBox 偏小」的图（真机 LR 情形的等价物）
const FIXTURE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" id="mermaid-x" width="100%" ' +
  'viewBox="-55 -49.5 387 120.57" style="max-width: 387px;">' +
  '<g class="node" id="n-A"><rect x="-47" y="-25" width="94" height="50"/></g>' +
  "</svg>";

vi.mock("mermaid", () => ({
  default: {
    initialize: () => {},
    render: () => Promise.resolve({ svg: FIXTURE_SVG }),
  },
}));

// 消毒恒等（保留 <svg> 外壳，聚焦本次要验的 viewBox 接线）
vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (html: string) => html,
}));

/**
 * 在「经 innerHTML 解析出的 SVG 元素」的原型上装/卸 getBBox stub。
 *
 * ⚠️ happy-dom 对 `createElement("svg")` 与 `innerHTML` 解析出的 svg **给的原型不同**
 * （实测 `Object.getPrototypeOf(a) === Object.getPrototypeOf(b)` 为 false），
 * 所以必须按后者取原型，否则 stub 不生效、测试假绿。
 */
function stubGetBBox(
  impl: (() => { x: number; y: number; width: number; height: number }) | null,
): () => void {
  const probe = document.createElement("div");
  probe.innerHTML = "<svg><g/></svg>";
  const proto = Object.getPrototypeOf(probe.querySelector("svg")!) as { getBBox?: unknown };
  const original = Object.getOwnPropertyDescriptor(proto, "getBBox");
  if (impl) {
    Object.defineProperty(proto, "getBBox", { configurable: true, value: impl });
  } else {
    delete proto.getBBox;
  }
  return () => {
    if (original) Object.defineProperty(proto, "getBBox", original);
    else delete proto.getBBox;
  };
}

describe("renderMermaidSvg viewBox 修正接线", () => {
  test("⚠️ 输出 viewBox 必须已按真实内容扩张（接线不得断）", async () => {
    const { renderMermaidSvg, readViewBox } = await import("../src/utils/mermaid-render.js");
    const restore = stubGetBBox(() => ({ x: 8, y: 8, width: 413, height: 83 }));
    try {
      const out = await renderMermaidSvg("graph LR; A-->B", "default");
      const vb = readViewBox(out);
      expect(vb).not.toBeNull();
      // 关键断言：右边 ≥ 421（若接线断了，会停在 332）
      expect(vb![0] + vb![2]).toBeGreaterThanOrEqual(420.9);
      // inline max-width 也必须已被剥掉（顺带覆盖 applyPresentSize 接线）
      expect(out).not.toContain("max-width");
    } finally {
      restore();
    }
  });

  test("内容盒为 0（无排版）时退回原 viewBox，不炸", async () => {
    const { renderMermaidSvg } = await import("../src/utils/mermaid-render.js");
    const restore = stubGetBBox(() => ({ x: 0, y: 0, width: 0, height: 0 }));
    try {
      const out = await renderMermaidSvg("graph LR; A-->B", "default");
      // 0 尺寸 → expandViewBox 判为无效 → 保持原 viewBox
      expect(out).toContain('viewBox="-55 -49.5 387 120.57"');
    } finally {
      restore();
    }
  });
});
