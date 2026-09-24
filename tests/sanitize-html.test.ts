/**
 * sanitizeHtml 表征测试 — SSR 安全消毒封装：
 * 浏览器环境走 DOMPurify，无 window（SSR）环境原样返回不崩溃。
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
  test("returns input unchanged when window is undefined", () => {
    vi.stubGlobal("window", undefined);
    expect(sanitizeHtml("<script>alert(1)</script>")).toBe("<script>alert(1)</script>");
  });
});
