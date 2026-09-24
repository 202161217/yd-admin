/**
 * YdInlineCitation 组件测试 — 渲染、链接安全、点击事件、预览卡（R18-2）
 *
 * 预览卡走 usePopper 的 hover 触发，而 usePopper 已把「键盘聚焦」也纳入 hover 触发
 * （WAI-ARIA 要求 hover 与 focus 等价），故这里同时覆盖鼠标与键盘两条路径。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdInlineCitation from "../src/components/base/inline-citation/inline-citation.vue";

/** 等待 usePopper 的 show/hide 延迟定时器（组件内 delay=120ms） */
const wait = (ms = 180) => new Promise((r) => setTimeout(r, ms));

/**
 * 挂到 body 的用例统一登记，由 afterEach 兜底卸载。
 * ⚠️ 预览卡 Teleport 到 body：用例中途断言失败会跳过结尾的 `unmount()`，
 * 残留实例仍持有 visible=true 且仍监听 document —— 后续用例一按 Escape
 * 就会让残留卡片重新插回 body，把「本来能过」的用例也带崩（级联假失败）。
 */
const mounted: Array<{ unmount(): void }> = [];

function mountCitation(props: Record<string, unknown>) {
  const wrapper = mount(YdInlineCitation, { props, attachTo: document.body });
  mounted.push(wrapper);
  return wrapper;
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  document.body.innerHTML = "";
});

function preview(): HTMLElement | null {
  return document.body.querySelector(".yd-inline-citation__preview");
}

/** 模拟键盘导航：usePopper 用 Tab 键把「键盘聚焦」与「鼠标点击聚焦」区分开 */
function pressTab(): void {
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" }));
}

function pressEscape(): void {
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
}

function pressPointerDown(): void {
  document.dispatchEvent(new Event("pointerdown"));
}

describe("YdInlineCitation", () => {
  test("renders [index] marker", () => {
    const wrapper = mount(YdInlineCitation, { props: { index: 3 } });
    expect(wrapper.find(".yd-inline-citation__text").text()).toBe("[3]");
  });

  test("renders as button without url and emits select on click", async () => {
    const wrapper = mount(YdInlineCitation, { props: { index: 1, title: "Vue Docs" } });
    const button = wrapper.find(".yd-inline-citation__button");
    expect(button.exists()).toBe(true);
    expect(button.attributes("aria-label")).toContain("Vue Docs");
    await button.trigger("click");
    expect(wrapper.emitted("select")).toBeTruthy();
    expect(wrapper.emitted("select")![0]).toEqual([1]);
  });

  test("renders as link with safe url", () => {
    const wrapper = mount(YdInlineCitation, {
      props: { index: 2, url: "https://example.com", external: true },
    });
    const link = wrapper.find(".yd-inline-citation__link");
    expect(link.exists()).toBe(true);
    expect(link.attributes("href")).toBe("https://example.com");
    expect(link.attributes("target")).toBe("_blank");
  });

  test("blocks unsafe url", () => {
    const wrapper = mount(YdInlineCitation, {
      props: { index: 1, url: "javascript:alert(1)" },
    });
    expect(wrapper.find(".yd-inline-citation__link").exists()).toBe(false);
    expect(wrapper.find(".yd-inline-citation__button").exists()).toBe(true);
  });

  test("applies filled variant class", () => {
    const wrapper = mount(YdInlineCitation, { props: { index: 1, variant: "filled" } });
    expect(wrapper.find(".yd-inline-citation--filled").exists()).toBe(true);
  });

  test("button variant no longer renders a native title tooltip", () => {
    // 原生 :title 会与自绘预览卡叠成两个 tooltip
    const wrapper = mount(YdInlineCitation, { props: { index: 1, title: "Vue Docs" } });
    expect(wrapper.find(".yd-inline-citation__button").attributes("title")).toBeUndefined();
  });
});

describe("YdInlineCitation 预览卡", () => {
  const richProps = {
    index: 1,
    title: "Vue 官方文档",
    summary: "渐进式 JavaScript 框架",
    url: "https://vuejs.org",
  };

  test("hover 展开预览卡并渲染标题 / 摘要 / URL / 打开提示", async () => {
    const wrapper = mountCitation(richProps);
    await wrapper.trigger("mouseenter");
    await wait();

    const card = preview();
    expect(card).not.toBeNull();
    expect(card!.getAttribute("role")).toBe("tooltip");
    expect(card!.querySelector(".yd-inline-citation__preview-title")!.textContent).toBe(
      "Vue 官方文档",
    );
    expect(card!.querySelector(".yd-inline-citation__preview-summary")!.textContent).toBe(
      "渐进式 JavaScript 框架",
    );
    expect(card!.querySelector(".yd-inline-citation__preview-url")!.textContent).toBe(
      "https://vuejs.org",
    );

    // 提示文案来自 i18n；未命中键时 fallbackT 会原样返回键名，故顺带守住「键存在」
    const hint = card!.querySelector(".yd-inline-citation__preview-hint")!.textContent ?? "";
    expect(hint.length).toBeGreaterThan(0);
    expect(hint).not.toBe("inlineCitation.openHint");

    await wrapper.trigger("mouseleave");
    await wrapper.vm.$nextTick();
    expect(preview()).toBeNull();
  });

  test("键盘聚焦与 hover 等价，focusout 后关闭", async () => {
    const wrapper = mountCitation(richProps);
    pressTab();
    await wrapper.trigger("focusin");
    await wait();
    expect(preview()).not.toBeNull();

    await wrapper.trigger("focusout");
    await wrapper.vm.$nextTick();
    expect(preview()).toBeNull();
  });

  test("鼠标点击引起的聚焦不弹卡（只有键盘导航才算聚焦）", async () => {
    const wrapper = mountCitation(richProps);
    pressPointerDown();
    await wrapper.trigger("focusin");
    await wait();
    expect(preview()).toBeNull();
  });

  test("无标题 / 摘要 / URL 时不弹空卡", async () => {
    const wrapper = mountCitation({ index: 7 });
    await wrapper.trigger("mouseenter");
    await wait();
    expect(preview()).toBeNull();
  });

  test("只有 title（无 URL）也能弹卡，且不出现 URL 行与打开提示", async () => {
    const wrapper = mountCitation({ index: 2, title: "内部知识库" });
    await wrapper.trigger("mouseenter");
    await wait();
    const card = preview();
    expect(card).not.toBeNull();
    expect(card!.querySelector(".yd-inline-citation__preview-title")).not.toBeNull();
    expect(card!.querySelector(".yd-inline-citation__preview-url")).toBeNull();
    expect(card!.querySelector(".yd-inline-citation__preview-hint")).toBeNull();
  });

  test("卡片内不含任何可交互元素（role=tooltip 的语义前提）", async () => {
    const wrapper = mountCitation(richProps);
    await wrapper.trigger("mouseenter");
    await wait();
    const card = preview()!;
    expect(card.querySelector("a, button, input, select, textarea, [tabindex]")).toBeNull();
  });

  test("aria-describedby 只在展开时挂上，且指向卡片 id", async () => {
    const wrapper = mountCitation(richProps);
    const link = wrapper.find(".yd-inline-citation__link");
    expect(link.attributes("aria-describedby")).toBeUndefined();

    await wrapper.trigger("mouseenter");
    await wait();
    const card = preview()!;
    expect(card.id.length).toBeGreaterThan(0);
    expect(link.attributes("aria-describedby")).toBe(card.id);

    await wrapper.trigger("mouseleave");
    await wrapper.vm.$nextTick();
    expect(link.attributes("aria-describedby")).toBeUndefined();
  });

  test("Escape 关闭已展开的预览卡", async () => {
    const wrapper = mountCitation(richProps);
    await wrapper.trigger("mouseenter");
    await wait();
    expect(preview()).not.toBeNull();

    pressEscape();
    await wrapper.vm.$nextTick();
    expect(preview()).toBeNull();
  });

  test("定位由 usePopperPosition 产出，且箭头贴在卡片朝向触发元素的一侧", async () => {
    const wrapper = mountCitation(richProps);
    await wrapper.trigger("mouseenter");
    await wait();

    const card = preview()!;
    const style = card.getAttribute("style") ?? "";
    // 有真实定位结果（而不是 usePopperPosition 的空态兜底）
    expect(style).toContain("position: fixed");

    // happy-dom 无布局，rect 全 0，故这里不假定翻转到哪一侧 ——
    // 只断言「箭头方位与卡片方位一致」这条不变量
    const cardAbove = style.includes("translate(-50%, -100%)");
    const arrow = card.querySelector(".yd-inline-citation__arrow")!;
    expect(arrow.className).toContain(cardAbove ? "arrow--top" : "arrow--bottom");
  });
});
