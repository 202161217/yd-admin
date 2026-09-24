/**
 * safeHref 表征测试 — 锁死外部内容（LLM 输出 Markdown）URI 白名单校验行为。
 */
import { expect, test, describe } from "vite-plus/test";
import { safeHref } from "../src/utils/safe-href";

describe("safeHref allow-list", () => {
  test("keeps https / mailto / anchors / relative urls", () => {
    expect(safeHref("https://a.com/x")).toBe("https://a.com/x");
    expect(safeHref("http://a.com")).toBe("http://a.com");
    expect(safeHref("/docs")).toBe("/docs");
    expect(safeHref("mailto:x@y.com")).toBe("mailto:x@y.com");
    expect(safeHref("#sec")).toBe("#sec");
    expect(safeHref("?tab=1")).toBe("?tab=1");
  });

  test("throws nothing on empty input", () => {
    expect(safeHref("")).toBe("");
    expect(safeHref("   ")).toBe("");
  });
});

describe("safeHref blocking", () => {
  test("blocks javascript / vbscript schemes", () => {
    expect(safeHref("javascript:alert(1)")).toBe("");
    expect(safeHref("  javascript:alert(1)  ")).toBe("");
    expect(safeHref("vbscript:msgbox(1)")).toBe("");
  });

  test("blocks obfuscated schemes (whitespace / null bytes)", () => {
    expect(safeHref("java\u0000script:alert(1)")).toBe("");
    expect(safeHref("java script:alert(1)")).toBe("");
  });

  test("blocks svg/text data URIs by default", () => {
    expect(safeHref("data:image/svg+xml;base64,X")).toBe("");
    expect(safeHref("data:text/html,<script>alert(1)</script>")).toBe("");
  });
});

describe("safeHref data image exception", () => {
  test("allows base64 raster images when allowDataImage is true", () => {
    expect(safeHref("data:image/png;base64,AAAA", true)).toBe("data:image/png;base64,AAAA");
    expect(safeHref("data:image/webp;base64,BBBB", true)).toBe("data:image/webp;base64,BBBB");
  });

  test("still blocks svg data URI even with allowDataImage", () => {
    expect(safeHref("data:image/svg+xml;base64,X", true)).toBe("");
  });
});
