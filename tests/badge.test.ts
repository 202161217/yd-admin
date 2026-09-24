/**
 * YdBadge 组件测试 — 徽标显示逻辑、max 截断、dot/standalone/offset。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdBadge from "../src/components/base/badge/badge.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdBadge", () => {
  test("renders the default slot content", () => {
    const wrapper = mount(YdBadge, { slots: { default: "<span>item</span>" } });
    expect(wrapper.text()).toContain("item");
  });

  test("hides the dot when value is zero or empty", () => {
    const wrapper = mount(YdBadge, { props: { value: 0 } });
    expect(wrapper.find(".yd-badge__dot").exists()).toBe(false);
  });

  test("shows a numeric value and truncates above max", () => {
    const wrapper = mount(YdBadge, { props: { value: 50 } });
    expect(wrapper.find(".yd-badge__dot").text()).toBe("50");
    const over = mount(YdBadge, { props: { value: 120 } });
    expect(over.find(".yd-badge__dot").text()).toBe("99+");
  });

  test("shows string values as-is", () => {
    const wrapper = mount(YdBadge, { props: { value: "new" } });
    expect(wrapper.find(".yd-badge__dot").text()).toBe("new");
  });

  test("dot mode hides the number and adds the dot class", () => {
    const wrapper = mount(YdBadge, { props: { dot: true, value: 5 } });
    expect(wrapper.find(".yd-badge__dot").exists()).toBe(true);
    expect(wrapper.find(".yd-badge__dot").text()).toBe("");
    expect(wrapper.find(".yd-badge--dot").exists()).toBe(true);
  });

  test("show=false hides the badge entirely", () => {
    const wrapper = mount(YdBadge, { props: { show: false, value: 5 } });
    expect(wrapper.find(".yd-badge__dot").exists()).toBe(false);
  });

  test("applies variant and standalone classes", () => {
    const wrapper = mount(YdBadge, { props: { variant: "success", standalone: true, value: 1 } });
    expect(wrapper.find(".yd-badge--success").exists()).toBe(true);
    expect(wrapper.find(".yd-badge--standalone").exists()).toBe(true);
  });

  test("applies a translate transform when offset is non-zero", () => {
    const wrapper = mount(YdBadge, { props: { value: 1, offset: [4, -6] } });
    const style = wrapper.find(".yd-badge__dot").attributes("style");
    expect(style).toContain("translate(calc(50% + 4px), calc(-50% + -6px))");
  });

  test("no style when offset is zero", () => {
    const wrapper = mount(YdBadge, { props: { value: 1 } });
    expect(wrapper.find(".yd-badge__dot").attributes("style")).toBeUndefined();
  });

  test("uses the ariaLabel prop or the displayed number as aria-label", () => {
    const custom = mount(YdBadge, { props: { value: 3, ariaLabel: "custom label" } });
    expect(custom.attributes("aria-label")).toBe("custom label");
    const numbered = mount(YdBadge, { props: { value: 3 } });
    expect(numbered.attributes("aria-label")).toBe("3");
  });
});
