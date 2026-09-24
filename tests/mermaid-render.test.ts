/**
 * mermaid-render util 测试 — 围栏提取与 SVG 消毒。
 */
import { describe, test, expect } from "vite-plus/test";
import { extractMermaidFence, sanitizeMermaidSvg } from "../src/utils/mermaid-render.js";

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
