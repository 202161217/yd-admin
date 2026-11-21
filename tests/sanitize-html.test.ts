/**
 * sanitizeHtml 表征测试 — SSR 安全消毒封装：
 * 浏览器环境走 DOMPurify，无 window（SSR）环境剥标签保留纯文本。
 */
import { expect, test, describe, vi, afterEach } from "vite-plus/test";
import { sanitizeHtml } from "../src/utils/sanitize-html";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("sanitizeHtml browser path", () => {
  test("strips script tags", () => {
    const result = sanitizeHtml('<script>alert("xss")</script>');
    expect(result).not.toContain("<script");
  });

  test("strips inline event handlers", () => {
    const result = sanitizeHtml('<p onclick="x()">hi</p>');
    expect(result).not.toContain("onclick");
    expect(result).toContain("hi");
  });

  test("passes config through to DOMPurify", () => {
    const result = sanitizeHtml("<b>bold</b>", { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
    expect(result).not.toContain("<b>");
    expect(result).toContain("bold");
  });
});

describe("sanitizeHtml SSR path", () => {
  test("strips tags to plain text when window is undefined", () => {
    vi.stubGlobal("window", undefined);
    // 不放行原 HTML：脚本标签剥除，脚本体降级为无害文本
    expect(sanitizeHtml("<script>alert(1)</script>")).toBe("alert(1)");
    expect(sanitizeHtml("<p>hello</p>")).toBe("hello");
  });

  test("keeps only text content of mixed html in SSR", () => {
    vi.stubGlobal("window", undefined);
    expect(sanitizeHtml('<b>a</b><img src="x" onerror="y()">tail')).toBe("atail");
  });
});

describe("sanitizeHtml fallback allowlist URI check", () => {
  test("removes href with obfuscated javascript scheme (tab infix)", () => {
    // DOMPurify 在 happy-dom 下不工作 → 走 filterByAllowlist；
    // 判定必须基于 normalizeUri 形态，`java\tscript:` 才拦得住
    const result = sanitizeHtml('<a href="java\tscript:alert(1)">x</a>', {
      ALLOWED_TAGS: ["a"],
      ALLOWED_ATTR: ["href"],
    });
    expect(result).not.toContain("href");
    // （"正常 href 保留"无法在本环境验证：happy-dom 的坏 DOMPurify 连合法属性
    // 也会先剥掉，到不了兜底层；真实浏览器走 DOMPurify 路径不经过这里）
  });
});
