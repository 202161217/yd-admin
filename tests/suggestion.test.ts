/**
 * YdSuggestion 测试 — 建议项渲染、图标、禁用与 select 事件。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdSuggestion from "../src/components/base/suggestion/suggestion.vue";

const suggestions = [
  { text: "解释概念", value: "explain" },
  { text: "给示例", value: "example", icon: "code" },
];

describe("YdSuggestion — rendering", () => {
  test("renders suggestion items from props", () => {
    const wrapper = mount(YdSuggestion, { props: { suggestions } });
    expect(wrapper.findAll(".yd-suggestion__item").length).toBe(2);
    expect(wrapper.text()).toContain("解释概念");
    expect(wrapper.text()).toContain("给示例");
  });

  test("renders label when provided", () => {
    const wrapper = mount(YdSuggestion, { props: { suggestions, label: "推荐问题" } });
    expect(wrapper.find(".yd-suggestion__label").exists()).toBe(true);
    expect(wrapper.text()).toContain("推荐问题");
  });

  test("hides label by default", () => {
    const wrapper = mount(YdSuggestion, { props: { suggestions } });
    expect(wrapper.find(".yd-suggestion__label").exists()).toBe(false);
  });

  test("renders icon for items with icon", () => {
    const wrapper = mount(YdSuggestion, { props: { suggestions } });
    expect(wrapper.findAll(".yd-suggestion__item-icon").length).toBe(1);
  });
});

describe("YdSuggestion — interaction", () => {
  test("emits select with the suggestion item", async () => {
    const wrapper = mount(YdSuggestion, { props: { suggestions } });
    await wrapper.findAll(".yd-suggestion__item")[0].trigger("click");
    const emitted = wrapper.emitted("select");
    expect(emitted).toBeTruthy();
    expect(emitted![0][0].value).toBe("explain");
    expect(emitted![0][0].text).toBe("解释概念");
  });

  test("disables buttons when disabled", async () => {
    const wrapper = mount(YdSuggestion, { props: { suggestions, disabled: true } });
    const buttons = wrapper.findAll(".yd-suggestion__item");
    expect(buttons.every((b) => (b.element as HTMLButtonElement).disabled)).toBe(true);
    await buttons[0].trigger("click");
    expect(wrapper.emitted("select")).toBeFalsy();
  });
});
