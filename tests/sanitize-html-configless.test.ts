/**
 * 无配置形态（`sanitizeHtml(html)` 不传 config）的兜底层行为回归。
 *
 * 兜底层存在的唯一目的是在 DOMPurify 失效的宿主里**模拟 DOMPurify**。
 * DOMPurify 无配置时走 `DEFAULT_ALLOWED_TAGS`（`html$1 + svg$1 + svgFilters +
 * mathMl$1`，共 215 项），是一份**白名单**；而兜底层无配置时走的是黑名单
 * `EXECUTABLE_TAGS`。两者的差集里藏着 `link` / `meta` / `noscript`：
 *
 * ```
 * 输入                                       旧兜底（原样保留）        DOMPurify 默认
 * <link rel=stylesheet href=//evil/x.css>   保留 <link>               剥掉
 * <meta http-equiv=refresh content=…>       保留 <meta>               剥掉
 * <noscript><b>n</b></noscript>             保留整棵                  剥掉（FORBID_CONTENTS）
 * ```
 *
 * `link` 的全部用途是加载外部资源、`meta http-equiv` 的全部用途是重定向 ——
 * 两个都不在参照实现的白名单里，兜底层没有理由比它更宽松。
 *
 * 可达调用点：`flow-node.htmlContent` / `menu.iconFallback` /
 * `menu-item-content.iconFallback` 三个消费者可控输入都走无配置形态。
 */
import { describe, test, expect } from "vite-plus/test";
import { sanitizeHtml } from "../src/utils/sanitize-html";

describe("config-less fallback drops tags outside DOMPurify's default allow-list", () => {
  test("external stylesheet link is removed", () => {
    // 旧实现原样返回整个 <link>
    const result = sanitizeHtml('<link rel="stylesheet" href="//evil.example.com/x.css">');
    expect(result).not.toContain("<link");
    expect(result).not.toContain("evil.example.com");
  });

  test("meta refresh is removed", () => {
    const result = sanitizeHtml('<meta http-equiv="refresh" content="0;url=//evil.example.com">');
    expect(result).not.toContain("<meta");
    expect(result).not.toContain("evil.example.com");
  });

  test("noscript subtree is dropped with its content", () => {
    // noscript 在 FORBID_CONTENTS 里 —— 内容也要一起丢，不是上提成可见文本
    const result = sanitizeHtml("<noscript><b>fallback</b></noscript>");
    expect(result).not.toContain("<noscript");
    expect(result).not.toContain("fallback");
  });

  test("benign markup still survives (positive contrast)", () => {
    // 无配置形态不应退化成「全剥」：这些都在 DOMPurify 默认白名单内
    expect(sanitizeHtml("<p>a</p>")).toBe("<p>a</p>");
    expect(sanitizeHtml("<b>bold</b>")).toBe("<b>bold</b>");
    expect(sanitizeHtml("<svg><path d='M0 0'/></svg>")).toContain("<svg");
    expect(sanitizeHtml("<style>a{color:red}</style>")).toContain("<style");
  });

  test("explicit allow-list is unaffected by the new blocked tags", () => {
    // 形态隔离：显式白名单由 tagSet 独占判定，不受 EXECUTABLE_TAGS 影响
    expect(sanitizeHtml("<link>", { ALLOWED_TAGS: ["link"] })).toContain("<link");
    expect(sanitizeHtml("<meta>", { ALLOWED_TAGS: ["meta"] })).toContain("<meta");
  });

  test("USE_PROFILES shape keeps style when it lives in normal HTML context", () => {
    // 回归护栏：mermaid / katex 靠保留 <style> 维持配色，不能被这次收窄误伤。
    // ⚠️ 不能把 style 放进 <svg> 里断言：happy-dom 的 DOMParser 会丢弃 svg 的全部
    //    子元素（实测 `<svg><style>…</style></svg>` 解析后只剩 `<svg></svg>`），
    //    那是宿主限制，与兜底层的取舍无关 —— 放进去只会得到一条永远红的假用例。
    const result = sanitizeHtml("<div><style>.a{fill:red}</style>t</div>", {
      USE_PROFILES: { svg: true, svgFilters: true },
    });
    expect(result).toContain("<style");
    expect(result).toContain("fill:red");
    expect(result).toContain("t");
  });
});
