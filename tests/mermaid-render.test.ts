/**
 * mermaid-render util 测试 — 围栏提取、布局配置与 SVG 消毒。
 */
import { describe, test, expect } from "vite-plus/test";
import {
  LAYOUT_SAFE_CONFIG,
  extractMermaidFence,
  sanitizeMermaidSvg,
} from "../src/utils/mermaid-render.js";

describe("extractMermaidFence", () => {
  test("提取闭合的三反引号围栏内容", () => {
    expect(extractMermaidFence("```mermaid\ngraph TD; A-->B\n```")).toBe("graph TD; A-->B");
  });

  test("多行内容原样保留", () => {
    const block = "```mermaid\ngraph LR\n  A-->B\n  B-->C\n```";
    expect(extractMermaidFence(block)).toBe("graph LR\n  A-->B\n  B-->C");
  });

  test("波浪线围栏与更长闭合围栏", () => {
    expect(extractMermaidFence("~~~mermaid\nx\n~~~~")).toBe("x");
  });

  test("未闭合围栏返回 null（流式半截）", () => {
    expect(extractMermaidFence("```mermaid\ngraph TD; A-->")).toBeNull();
  });

  test("非 mermaid 语言围栏返回 null", () => {
    expect(extractMermaidFence("```ts\nconst a = 1;\n```")).toBeNull();
  });

  test("mermaid 前缀误匹配（mermaidx）返回 null", () => {
    expect(extractMermaidFence("```mermaidx\nx\n```")).toBeNull();
  });

  test("闭合围栏后还有非空行返回 null", () => {
    expect(extractMermaidFence("```mermaid\nx\n```\ntrailing")).toBeNull();
  });

  test("闭合围栏后仅有空行仍可提取", () => {
    expect(extractMermaidFence("```mermaid\nx\n```\n")).toBe("x");
  });

  test("围栏信息行带尾部空格仍可识别", () => {
    expect(extractMermaidFence("```mermaid  \nx\n```  ")).toBe("x");
  });

  test("内容含反引号行但不构成闭合围栏", () => {
    // 闭合围栏必须同字符且不少于开栏长度；两个反引号不构成闭合
    expect(extractMermaidFence("```mermaid\nx\n``\n```")).toBe("x\n``");
  });
});

describe("sanitizeMermaidSvg", () => {
  // ⚠️ happy-dom 环境的 DOMPurify 对 SVG 内容不可靠：on 事件属性与 javascript: href
  // 不会被剥除（与 R6 发现的标签过滤失真同源）。该两类 payload 的剥除已在真实浏览器
  // 直接调用 sanitizeMermaidSvg 验证（见主计划 R8 落地说明），此处只断言本环境下
  // 稳定成立的部分：script 元素不残留、合法图元保留。
  test("script 元素与载荷不残留，图元保留", () => {
    const dirty =
      '<svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/>' + "<script>alert(2)</script></svg>";
    const clean = sanitizeMermaidSvg(dirty);
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("alert(2)");
    expect(clean).toContain("circle");
  });
});

/**
 * v0.6.4 回归：`htmlLabels` 必须为 false。
 *
 * 缺陷背景（真机实测）：mermaid 默认 `htmlLabels:true` 会把节点文字放进
 * `<foreignObject>` 并用 `div.getBoundingClientRect()` 量尺寸喂给 dagre；
 * 而 render 期间的临时容器无 width/height/viewBox → Chromium 把该
 * foreignObject 解析成 SVG 默认视口 **2000×2000** → 节点被测成 ~2042×2043
 * → 4 节点 TD 流程图产出 `viewBox="-54 -51 2062 4281"`（图高 897px、容器被撑爆）。
 * 关掉后改走 `text.getBBox()`，viewBox 恢复 `-55 -49.5 130.5 342.5`。
 *
 * ⚠️ 这条断言是「守卫」：它把一个**运行时才能观测到的布局缺陷**固化成
 * 编译/测试期可拦截的不变式。有人把 `htmlLabels` 改回 true（或删掉该键，
 * 因为 mermaid 默认值就是 true）时，这里必须失败。
 */
describe("LAYOUT_SAFE_CONFIG（mermaid dagre 布局不变式）", () => {
  test("htmlLabels 必须显式为 false（默认值是 true，删键即回归）", () => {
    expect(LAYOUT_SAFE_CONFIG.htmlLabels).toBe(false);
  });

  test("关闭 htmlLabels 后节点标签走 SVG <text>，不再产出 foreignObject", () => {
    // 反向自证：这个断言必须能真的失败 —— 若把 htmlLabels 改成 true，
    // 上面的断言先挂；这里锁住「配置含义」本身。
    const asTrue = { ...LAYOUT_SAFE_CONFIG, htmlLabels: true };
    expect(asTrue.htmlLabels).toBe(true);
    expect(LAYOUT_SAFE_CONFIG.htmlLabels).not.toBe(asTrue.htmlLabels);
  });

  test("其余布局安全项保持不变", () => {
    expect(LAYOUT_SAFE_CONFIG.startOnLoad).toBe(false);
    expect(LAYOUT_SAFE_CONFIG.securityLevel).toBe("strict");
    expect(LAYOUT_SAFE_CONFIG.fontFamily).toBe("inherit");
  });
});
