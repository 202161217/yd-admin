/**
 * 无 DOM 降级路径（`stripTagsToText`）的标签词法回归。
 *
 * 背景：`sanitizeHtml` 在无 `window` 的宿主（VitePress SSR、Node 脚本）里只能
 * 剥标签保文本。旧实现 `/<[^>]*>/g` 把**数学比较符**当标签切掉：
 *
 * ```
 * x < 3 and y > 2   →  "x  2"      （期望原样保留）
 * 5 < 10 > 3        →  "5  3"
 * <img alt="5 > 3"> →  ' 3">'      （属性值里的 > 被当成标签结束）
 * ```
 *
 * 同一个字符串在浏览器路径下走 DOMPurify、`<` 原样保留 —— SSR 产物与
 * hydration 后的结果因此不一致。可达路径：`docs:build` 未关 SSR，
 * `flow-node.htmlContent` / `menu.iconFallback` 都接受消费者数据。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { sanitizeHtml } from "../src/utils/sanitize-html";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SSR strip keeps comparison operators", () => {
  test("math comparisons survive untouched", () => {
    vi.stubGlobal("window", undefined);
    // 旧实现：'x  2' / '5  3'
    expect(sanitizeHtml("x < 3 and y > 2")).toBe("x < 3 and y > 2");
    expect(sanitizeHtml("5 < 10 > 3")).toBe("5 < 10 > 3");
    expect(sanitizeHtml("1 < 2")).toBe("1 < 2");
    expect(sanitizeHtml("价格 <100 元")).toBe("价格 <100 元");
  });

  test("quoted > inside an attribute is not a tag terminator", () => {
    vi.stubGlobal("window", undefined);
    // 旧实现：' y">t' —— 属性尾巴漏进正文
    expect(sanitizeHtml('<a href="x > y">t</a>')).toBe("t");
    expect(sanitizeHtml('<img src="a.png" alt="5 > 3">')).toBe("");
  });

  test("real tags are still stripped (positive contrast)", () => {
    vi.stubGlobal("window", undefined);
    expect(sanitizeHtml("<p>a</p><p>b</p>")).toBe("ab");
    expect(sanitizeHtml("a<b>b</b>c")).toBe("abc");
    expect(sanitizeHtml("<!-- note -->text")).toBe("text");
    expect(sanitizeHtml("<script>alert(1)</script>")).toBe("alert(1)");
    expect(sanitizeHtml("首页")).toBe("首页");
  });
});

describe("no-DOMParser fallback must not pass raw HTML through", () => {
  test("script tag cannot reach the browser unparsed", () => {
    // 旧实现 return html → 原串（含可执行 <script>）直接交给 v-html
    vi.stubGlobal("DOMParser", undefined);
    const result = sanitizeHtml("<p>a</p><script>alert(1)</script>");
    expect(result).not.toContain("<script");
    expect(result).not.toContain("<p>");
    expect(result).toContain("a");
  });
});
