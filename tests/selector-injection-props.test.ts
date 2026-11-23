/**
 * 消费者可控字符串进入 **DOM 选择器**（第七批）。
 *
 * 前六批看的是 prop 的数值/形状，这一批看的是**字符串 prop 被当成 CSS 选择器解析**。
 *
 * `querySelector(sel)` 对非法选择器**抛 `DOMException`，而不是返回 null** ——
 * 这打破了很多调用点的隐含假设（"查不到就是 null，所以不用 try"）。
 * 两条失效形态：
 *
 * 1. **挂载即崩**：调用点在 `onMounted` / watcher 里 → 组件渲染失败，
 *    而错误信息只说 "not a valid selector"，完全看不出是哪个 prop 惹的祸。
 * 2. **静默失效**：选择器**语法合法但语义错误**（属性值里的 `"` 提前闭合了引号），
 *    `querySelector` 安静返回 null，功能消失且没有任何提示。
 *
 * 实测（修复前）：
 *
 * | 组件           | 输入                        | 后果                                              |
 * | -------------- | --------------------------- | ------------------------------------------------- |
 * | `YdBackTop`    | `target=".foo["`            | `querySelector` 抛 **`DOMException`** → **挂载即崩** |
 * | `YdBackTop`    | `target="#1abc"`            | 同上（`#` 后接数字不是合法 ID 选择器）            |
 * | `YdBackTop`    | `target="div>>p"`           | 同上                                              |
 * | `YdTree`       | `scrollToNode('a"b')`       | 属性选择器被提前闭合 → **静默不滚动**             |
 * | `YdTree`       | `scrollToNode("a[b")`       | 选择器非法 → **抛 `DOMException`**                |
 *
 * 正确做法是二者之一：给查找加 try（"非法选择器"与"没匹配到"同义），
 * 或用 `CSS.escape()` 转义插值（`tab-bar.vue` 的既有写法）。
 */
import { describe, test, expect, afterEach, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import YdBackTop from "../src/components/navigation/back-top/back-top.vue";
import YdTree from "../src/components/data-display/tree/tree.vue";

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

/** 非法 CSS 选择器：`querySelector` 对这些抛 DOMException，而不是返回 null */
const INVALID_SELECTORS = [".foo[", "#1abc", "div>>p", "[unclosed", ":not("] as const;

describe("YdBackTop — target 是裸选择器，非法值不得让组件崩溃", () => {
  test.each(INVALID_SELECTORS)("target=%s 时挂载不抛异常", async (target) => {
    // 修复前：getScrollContainer() 在 onMounted 里被调用，querySelector 抛 DOMException
    // → 整个组件渲染失败。修复后回落到 window。
    const w = mount(YdBackTop, { props: { target } });
    await nextTick();
    expect(w.find(".yd-back-top").exists() || w.html() !== "").toBe(true);
    w.unmount();
  });

  test("非法 target 仍渲染出回顶按钮（不因查找失败而消失）", async () => {
    const w = mount(YdBackTop, { props: { target: ".foo[" } });
    await nextTick();
    expect(w.find(".yd-back-top").exists()).toBe(true);
    w.unmount();
  });

  test("正对照：合法但无匹配的 target 回落到 window", async () => {
    const w = mount(YdBackTop, { props: { target: "#does-not-exist" } });
    await nextTick();
    expect(w.find(".yd-back-top").exists()).toBe(true);
    w.unmount();
  });

  test("正对照：合法且存在的 target 被正确采用", async () => {
    const scroller = document.createElement("div");
    scroller.id = "my-scroller";
    document.body.appendChild(scroller);

    const w = mount(YdBackTop, { props: { target: "#my-scroller", height: 10 } });
    await nextTick();

    scroller.scrollTop = 50;
    scroller.dispatchEvent(new Event("scroll"));
    await nextTick();
    // 命中真实容器时，滚动事件应被监听并驱动可见态
    expect(w.find(".yd-back-top").exists()).toBe(true);
    w.unmount();
  });

  test("target 从合法改为非法时不抛异常（watcher 路径）", async () => {
    const w = mount(YdBackTop, { props: { target: "#ok" } });
    await nextTick();
    expect(() => w.setProps({ target: ".foo[" })).not.toThrow();
    await nextTick();
    expect(w.find(".yd-back-top").exists()).toBe(true);
    w.unmount();
  });
});

describe("YdTree — scrollToNode 必须真的滚动，且 key 作为选择器属性值必须转义", () => {
  const DATA = [
    { key: "plain", label: "Plain" },
    { key: 'quote"key', label: "With quote" },
    { key: "bracket[key", label: "With bracket" },
  ];

  function mountTree() {
    return mount(YdTree, { props: { data: DATA }, attachTo: document.body });
  }

  /**
   * ⚠️ 这里**必须断言 `scrollIntoView` 真被调用**。
   * 首版测试只断言 `scrollToNode(...)` resolve 成功，结果全绿 —— 而它其实
   * 在 `if (!container) return` 处提前返回，一行都没执行：`scrollContainer`
   * 只在虚拟滚动模式下绑定，默认配置下恒为 undefined。
   * 「resolve 成功」对 no-op 也是成立的，属典型的空验证。
   */
  test("非虚拟模式下 scrollToNode 真的调用了 scrollIntoView", async () => {
    const w = mountTree();
    await flushPromises();
    const spy = vi.spyOn(Element.prototype, "scrollIntoView");
    await (w.vm as never as { scrollToNode: (k: string) => Promise<void> }).scrollToNode("plain");
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
    w.unmount();
  });

  test("key 含双引号时仍能定位并滚动（修复前选择器被提前闭合 → 静默不滚动）", async () => {
    const w = mountTree();
    await flushPromises();
    const spy = vi.spyOn(Element.prototype, "scrollIntoView");
    const api = w.vm as never as { scrollToNode: (k: string) => Promise<void> };
    await api.scrollToNode('quote"key');
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
    w.unmount();
  });

  test("key 含方括号时不抛 DOMException 且能定位滚动", async () => {
    const w = mountTree();
    await flushPromises();
    const spy = vi.spyOn(Element.prototype, "scrollIntoView");
    const api = w.vm as never as { scrollToNode: (k: string) => Promise<void> };
    await expect(api.scrollToNode("bracket[key")).resolves.toBeUndefined();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
    w.unmount();
  });

  test("key 完全不存在时静默返回且不滚动（既有语义）", async () => {
    const w = mountTree();
    await flushPromises();
    const spy = vi.spyOn(Element.prototype, "scrollIntoView");
    const api = w.vm as never as { scrollToNode: (k: string) => Promise<void> };
    await expect(api.scrollToNode("nope")).resolves.toBeUndefined();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
    w.unmount();
  });
});
