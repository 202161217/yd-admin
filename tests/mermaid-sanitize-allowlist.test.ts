/**
 * `sanitizeMermaidSvg` **白名单配置**回归测试 — 钉死「只放行 SVG 档 + 显式保 role」。
 *
 * ## 为什么必须单独有这个文件（审计 #8，2026-09-29）
 *
 * `sanitizeMermaidSvg` 曾用 `{ html: true, svg: true, svgFilters: true }`，
 * 注释理由是「边标签可能产出 foreignObject，故保留 html 档」。
 * 真机 CDP 实测（`scripts/audit-foreignobject-impact.mjs`）证明该假设**不成立**：
 * `htmlLabels:false` 下 12 类 mermaid 图的 foreignObject 恒为 0，HTML 元素恒为 0
 * → html 档是**纯攻击面、零功能收益**。
 *
 * 但**不能**简单删掉 html 档：真机核验（`scripts/audit-profile-tightening.mjs`）发现
 * svg-only 会连带丢掉 mermaid 写在 `<svg>` 上的 ARIA
 * `role="graphics-document document"` —— html 档的**唯一实际作用**就是顺带保住它。
 *
 * ## 观测面的选择（关键，踩过坑）
 *
 * ⚠️⚠️ **happy-dom 下无法用产物内容区分这两个 profile**：
 * `test/` 环境里 `DOMPurify` 默认导出是**未初始化的工厂函数**（`typeof === "function"`，
 * 非实例），happy-dom 又**没有真正的 `window`** 供其绑定 → `sanitize()` 走的是
 * 退化的纯文本路径：**连 `<svg>` 外壳都丢掉**，两个 profile 返回完全相同的结果
 * （实测均为 `<rect width="9" height="9"></rect>`）。
 * `sanitize-html.ts` 的 `typeof window === "undefined"` 守卫**拦不住**这种情形 ——
 * happy-dom 提供了 `window` 对象，守卫通过，但工厂仍未初始化。
 *
 * ⇒ 在 happy-dom 里断言「产物含/不含 `<div>`」**必然无效**（既会假绿也会假红）。
 * 真正会因配置改变而改变、且不依赖 DOMPurify 运行时能力的量是：
 *
 *   **「传给 DOMPurify 的 config 对象长什么样」**
 *
 * 做法：mock `sanitize-html`，捕获 `config` 实参并断言其形态
 * （与本项目 `mermaid-sanitize-order.test.ts` 捕获 `innerHTML` 实参同源）。
 * 产物层面的等价性由 CDP 真机脚本负责（`scripts/audit-allowlist-role-fix.mjs`）。
 */
import { describe, test, expect, vi, beforeEach } from "vite-plus/test";

/** 捕获最后一次传给 DOMPurify 的 config。 */
const captured: { config: Record<string, unknown> | undefined } = { config: undefined };

vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (_html: string, config?: Record<string, unknown>) => {
    captured.config = config;
    return "<sanitized/>";
  },
}));

const { sanitizeMermaidSvg } = await import("../src/utils/mermaid-render.js");

beforeEach(() => {
  captured.config = undefined;
});

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" ' +
  'role="graphics-document document"><rect width="9" height="9"/></svg>';

describe("sanitizeMermaidSvg 白名单配置", () => {
  test("放行 svg 档（图元必需）", () => {
    sanitizeMermaidSvg(SVG);
    const profiles = captured.config?.USE_PROFILES as Record<string, boolean> | undefined;
    // 证伪点：删掉 svg: true → 必红。
    expect(profiles?.svg).toBe(true);
  });

  test("放行 svgFilters 档（mermaid 阴影/发光依赖 feGaussianBlur 等）", () => {
    sanitizeMermaidSvg(SVG);
    const profiles = captured.config?.USE_PROFILES as Record<string, boolean> | undefined;
    // 证伪点：删掉 svgFilters: true → 必红。
    expect(profiles?.svgFilters).toBe(true);
  });

  test("⚠️ 不放行 html 档 —— htmlLabels:false 下 12 类图零 HTML 元素，html 档是纯攻击面", () => {
    sanitizeMermaidSvg(SVG);
    const profiles = captured.config?.USE_PROFILES as Record<string, boolean> | undefined;
    // 证伪点：改回 `html: true` → 必红（这正是本轮修复的核心）。
    expect(profiles?.html).toBeUndefined();
  });

  test("⚠️ 显式追加 role 属性 —— 否则丢掉 mermaid 的 ARIA 语义", () => {
    sanitizeMermaidSvg(SVG);
    // 证伪点：删掉 `ADD_ATTR: ["role"]` → 必红。
    // （真机实测：svg 档默认不认 role，8 类图会全部丢 `role="graphics-document document"`。）
    expect(captured.config?.ADD_ATTR).toContain("role");
  });

  test("配置形态整体钉死（三条判据同时成立才放行）", () => {
    sanitizeMermaidSvg(SVG);
    expect(captured.config).toEqual({
      USE_PROFILES: { svg: true, svgFilters: true },
      ADD_ATTR: ["role"],
    });
  });

  test("无论入参如何都调用消毒器（不短路、不跳过）", () => {
    sanitizeMermaidSvg("");
    expect(captured.config).toBeDefined();
    sanitizeMermaidSvg("<svg/>");
    expect(captured.config).toBeDefined();
  });

  test("不引入 ALLOWED_TAGS / FORBID_TAGS 之类的额外收紧（避免误伤 mermaid 图元）", () => {
    sanitizeMermaidSvg(SVG);
    // 若将来需要收紧，应改 svg 档白名单上游，而不是在本函数里加黑名单。
    expect(captured.config?.FORBID_TAGS).toBeUndefined();
    expect(captured.config?.ALLOWED_TAGS).toBeUndefined();
  });
});
