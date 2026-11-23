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
    // DOMPurify 在 happy-dom 下不工作 → 走 filterByConfig；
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

/**
 * 第二十一轮（2026-11-23）修复的回归：兜底层原来在「没有白名单」时直接
 * `return html`，导致无配置 / 只有 FORBID_* 的调用点在 DOMPurify 失效的环境
 * （happy-dom、VitePress 预渲染）下**原样放行** `<script>` / `onerror=`。
 * 实测受影响的真实调用点 5 处：flow-node、menu-item-content、menu（无配置）、
 * modal-factory 的两处（只有 FORBID_*）。
 */
describe("sanitizeHtml fallback — danger must never pass through", () => {
  const DANGEROUS = /<script|<iframe|onerror=|onclick=/i;

  test("no config: script in the SECOND position is stripped", () => {
    // script 在首位时坏 DOMPurify 也会脱壳，必须放第二个位置才是有效探针
    const result = sanitizeHtml("<p>safe</p><script>alert(1)</script>");
    expect(result).not.toMatch(DANGEROUS);
    expect(result).toContain("safe");
  });

  test("no config: inline event handler on an image is stripped", () => {
    const result = sanitizeHtml('<p>a</p><img src="x" onerror="alert(1)">');
    expect(result).not.toMatch(DANGEROUS);
  });

  test("no config: iframe with javascript scheme is stripped", () => {
    const result = sanitizeHtml('<p>a</p><iframe src="javascript:alert(1)"></iframe>');
    expect(result).not.toMatch(DANGEROUS);
  });

  test("FORBID_* form keeps benign siblings while removing the forbidden tag", () => {
    const result = sanitizeHtml("<p>keep</p><script>alert(1)</script>", {
      FORBID_TAGS: ["script", "iframe"],
      FORBID_ATTR: ["onerror"],
    });
    expect(result).not.toContain("<script");
    expect(result).toContain("keep");
  });

  test("ALLOWED_TAGS form still filters (no regression)", () => {
    const result = sanitizeHtml("<p>keep</p><script>x</script>", {
      ALLOWED_TAGS: ["p"],
      ALLOWED_ATTR: [],
    });
    expect(result).not.toContain("<script");
    expect(result).toContain("keep");
  });
});
