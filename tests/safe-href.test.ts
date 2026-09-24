/**
 * safeHref 表征测试 — 锁死外部内容（LLM 输出 Markdown）URI 白名单校验行为。
 */
import { expect, test, describe } from "vite-plus/test";
import { safeHref, safeLinkHref } from "../src/utils/safe-href";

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

describe("safeLinkHref 链接白名单（校验与取值同源）", () => {
  test("默认只放行 http(s) / mailto", () => {
    expect(safeLinkHref("https://a.com/x")).toBe("https://a.com/x");
    expect(safeLinkHref("HTTPS://A.COM/X")).toBe("HTTPS://A.COM/X");
    expect(safeLinkHref("mailto:x@y.com")).toBe("mailto:x@y.com");
    // safeHref 本身是黑名单（放行 /docs、#sec），链接场景要再叠一层白名单
    expect(safeLinkHref("/docs")).toBe("");
    expect(safeLinkHref("#sec")).toBe("");
    expect(safeLinkHref("?tab=1")).toBe("");
  });

  test("allowRelative 额外放行 #锚点 与 /站内路径", () => {
    expect(safeLinkHref("#sec", true)).toBe("#sec");
    expect(safeLinkHref("/docs", true)).toBe("/docs");
    expect(safeLinkHref("?tab=1", true)).toBe("");
  });

  test("协议相对地址即使 allowRelative 也拒绝", () => {
    // //evil.com 会被浏览器解析成 https://evil.com，等于绕过白名单
    expect(safeLinkHref("//evil.com/x")).toBe("");
    expect(safeLinkHref("//evil.com/x", true)).toBe("");
  });

  test("undefined / 空串一律视为不安全", () => {
    expect(safeLinkHref(undefined)).toBe("");
    expect(safeLinkHref("")).toBe("");
    expect(safeLinkHref("   ")).toBe("");
  });

  test("javascript: 的空白 / 控制字符混淆变体一律拒绝", () => {
    expect(safeLinkHref("javascript:alert(1)")).toBe("");
    expect(safeLinkHref("java\tscript:alert(1)")).toBe("");
    expect(safeLinkHref("java\u0000script:alert(1)")).toBe("");
  });

  test("返回的是 safeHref 的结果（不做规范化），但保证不安全 ⇒ 空串", () => {
    // 合法地址原样返回，连前后空白一起保留 —— 不要指望这里 trim
    expect(safeLinkHref("  https://a.com  ")).toBe("  https://a.com  ");
  });
});
