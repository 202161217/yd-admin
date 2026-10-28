/**
 * YdSuggestion 测试 — 建议项渲染、图标、禁用与 select 事件。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import { mount } from "@vue/test-utils";
import YdSuggestion from "../src/components/base/suggestion/suggestion.vue";
import { YD_CONFIG_KEY } from "../src/constants/injection-keys";
import type { ConfigContext } from "../src/composables/use-config";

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

describe("YdSuggestion — size 回退链", () => {
  function mountWithConfig(size: string) {
    const config = {
      theme: ref("light"),
      locale: ref("zh-CN"),
      size: ref(size),
      zIndex: ref(1000),
    } as unknown as ConfigContext;
    return mount(YdSuggestion, {
      props: { suggestions },
      global: { provide: { [YD_CONFIG_KEY as symbol]: config } },
    });
  }

  test("未显式传 size 时默认为 medium", () => {
    const wrapper = mount(YdSuggestion, { props: { suggestions } });
    expect(wrapper.find(".yd-suggestion--medium").exists()).toBe(true);
  });

  test("全局配置尺寸生效（不再被默认值短路）", () => {
    const wrapper = mountWithConfig("small");
    expect(wrapper.find(".yd-suggestion--small").exists()).toBe(true);
    expect(wrapper.find(".yd-suggestion--medium").exists()).toBe(false);
  });

  test("显式 size 优先于全局配置", () => {
    const wrapper = mount(YdSuggestion, {
      props: { suggestions, size: "large" },
      global: {
        provide: {
          [YD_CONFIG_KEY as symbol]: {
            theme: ref("light"),
            locale: ref("zh-CN"),
            size: ref("small"),
            zIndex: ref(1000),
          } as unknown as ConfigContext,
        },
      },
    });
    expect(wrapper.find(".yd-suggestion--large").exists()).toBe(true);
  });
});
