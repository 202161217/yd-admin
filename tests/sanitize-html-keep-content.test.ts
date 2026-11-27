/**
 * sanitizeHtml 兜底层（`filterByConfig`）的「去标签、保内容」语义回归。
 *
 * 背景：兜底层存在的唯一目的是在 DOMPurify 失效的宿主（happy-dom、VitePress
 * 预渲染）里**模拟 DOMPurify**。DOMPurify 的处理是「上提子节点、只删标签」，
 * 而旧实现一律 `el.remove()`（元素连同子树），于是**普通标签里的文本会整段消失**：
 *
 * ```
 * <div><b>a</b><i>b</i></div>  DOMPurify → '<b>a</b><i>b</i>'   旧实现 → ''
 * a<b>b</b>c                   DOMPurify → 'a<b>b</b>c'         旧实现 → 'c'
 * ```
 *
 * 用户可见后果：`YdTabBar` 的 `sanitizeLabel`（默认 true）用空白名单做展示净化，
 * 标签页标题写成 `<span>首页</span>` 就在这类宿主里渲染成空白 —— 标签还在、字没了。
 *
 * 注意普通标签与 **内容也要丢** 的标签（script / style / iframe / noscript…）
 * 必须分开断言：后者上提内容等于把脚本正文当文本渲染，是安全回退。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { sanitizeHtml } from "../src/utils/sanitize-html";
import YdTabBar from "../src/components/navigation/tabs/tab-bar.vue";
import type { TabItem } from "../src/types";

const EMPTY_ALLOWLIST = { ALLOWED_TAGS: [], ALLOWED_ATTR: [] };

describe("fallback keeps content of non-allowlisted benign tags", () => {
  test("nested elements: text survives tag stripping", () => {
    // 空白名单 = 剥掉全部标签留文本；旧实现返回 ''（外层 div 连子节点一起被移除）
    expect(sanitizeHtml("<div><b>a</b><i>b</i></div>", EMPTY_ALLOWLIST)).toBe("ab");
    expect(sanitizeHtml("<span><b>a</b></span>", EMPTY_ALLOWLIST)).toBe("a");
    expect(sanitizeHtml("<p><b>a</b></p>", EMPTY_ALLOWLIST)).toBe("a");
  });

  test("mixed top-level text is not lost", () => {
    // 旧实现返回 'c'：前导文本 'a' 随 <b> 一起消失
    expect(sanitizeHtml("a<b>b</b>c", EMPTY_ALLOWLIST)).toBe("abc");
  });

  test("display label use case renders as visible text", () => {
    // 消费者的真实写法：用一层 span 给标签加自定义样式
    expect(sanitizeHtml('<span style="color:red">首页</span>', EMPTY_ALLOWLIST)).toBe("首页");
    expect(sanitizeHtml("<span>首页</span><b>2</b>", EMPTY_ALLOWLIST)).toBe("首页2");
  });

  test("text-only input is unchanged", () => {
    expect(sanitizeHtml("首页", EMPTY_ALLOWLIST)).toBe("首页");
  });
});

describe("fallback still drops content of executable tags", () => {
  test("script body never becomes visible text", () => {
    // 上提 script 的文本节点 == 把脚本正文渲染上屏，必须整体丢弃
    const result = sanitizeHtml("<div><p>x</p><script>alert(2)</script></div>", EMPTY_ALLOWLIST);
    expect(result).not.toContain("alert(2)");
    expect(result).toContain("x");
  });

  test("style / iframe / noscript bodies are dropped too", () => {
    const result = sanitizeHtml(
      "<div><p>y</p><style>body{display:none}</style><iframe>fb</iframe><noscript>ns</noscript></div>",
      EMPTY_ALLOWLIST,
    );
    expect(result).not.toContain("body{display:none}");
    expect(result).not.toContain("fb");
    expect(result).not.toContain("ns");
    expect(result).toContain("y");
  });

  test("nested executable tag inside benign wrapper", () => {
    const result = sanitizeHtml("<span>ok<script>alert(3)</script></span>", EMPTY_ALLOWLIST);
    expect(result).not.toContain("alert(3)");
    expect(result).toContain("ok");
  });
});

/**
 * 端到端：用户的真实入口。`sanitizeLabel` 默认开，`v-html` 直接渲染净化结果，
 * 所以「标签还在、文字没了」是**消费者看得见**的缺陷，不能只停留在工具函数层面。
 *
 * ⚠️ 单个外层标签（`<span>首页</span>`）**不足以做回归**：它恰好是首个顶层元素，
 *    坏 DOMPurify 会先把它脱壳，兜底层拿到的已是纯文本 —— 旧实现下同样通过。
 *    真正会红的是「多层嵌套」或「顶层多元素」，那才是这条链路上丢失文本的形状。
 */
describe("YdTabBar default sanitizeLabel keeps the label text", () => {
  function labelTextOf(label: string): string {
    const tabs: TabItem[] = [{ key: "x", label }];
    const wrapper = mount(YdTabBar, { props: { tabs, modelValue: "x" } });
    const el = wrapper.find(".yd-tabs__label");
    expect(el.exists()).toBe(true);
    const text = el.text();
    wrapper.unmount();
    return text;
  }

  test("nested label markup renders its text", () => {
    // 旧实现：坏 DOMPurify 脱掉 span 后交来 `<b>首页</b>`，兜底层连内容一起删 → 空标题
    expect(labelTextOf("<span><b>首页</b></span>")).toBe("首页");
  });

  test("multiple top-level elements all keep their text", () => {
    // 旧实现：只剩 `首页`，`2` 随 <b> 一起消失
    expect(labelTextOf("<span>首页</span><b>2</b>")).toBe("首页2");
  });

  test("plain / single-wrapper labels are unaffected", () => {
    // 正向对照：这两条在旧实现下也通过，用来证明修复没有破坏常规用法
    expect(labelTextOf("首页")).toBe("首页");
    expect(labelTextOf("<span>首页</span>")).toBe("首页");
  });
});
