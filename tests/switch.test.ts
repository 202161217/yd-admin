/**
 * YdSwitch 组件测试
 */
import { expect, test, describe } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdSwitch from "../src/components/base/switch/switch.vue";

describe("YdSwitch", () => {
  test("renders with default props", () => {
    const wrapper = mount(YdSwitch);
    const button = wrapper.find("button");
    expect(button.classes()).toContain("yd-switch");
    expect(button.classes()).toContain("yd-switch--medium");
    expect(button.attributes("role")).toBe("switch");
    expect(button.attributes("aria-checked")).toBe("false");
  });

  test("renders checked state when modelValue is true", () => {
    const wrapper = mount(YdSwitch, { props: { modelValue: true } });
    const button = wrapper.find("button");
    expect(button.classes()).toContain("yd-switch--active");
    expect(button.attributes("aria-checked")).toBe("true");
  });

  test("does not have active class when modelValue is false", () => {
    const wrapper = mount(YdSwitch, { props: { modelValue: false } });
    expect(wrapper.find("button").classes()).not.toContain("yd-switch--active");
  });

  test("applies size classes correctly", () => {
    const sizes = ["mini", "small", "medium", "large"] as const;
    for (const size of sizes) {
      const wrapper = mount(YdSwitch, { props: { size } });
      expect(wrapper.find("button").classes()).toContain(`yd-switch--${size}`);
    }
  });

  test("applies disabled class and attribute", () => {
    const wrapper = mount(YdSwitch, { props: { disabled: true } });
    const button = wrapper.find("button");
    expect(button.classes()).toContain("yd-switch--disabled");
    expect(button.attributes("disabled")).toBeDefined();
  });

  test("does not emit when disabled", async () => {
    const wrapper = mount(YdSwitch, { props: { disabled: true, modelValue: false } });
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
    expect(wrapper.emitted("change")).toBeFalsy();
  });

  test("emits update:modelValue and change on click", async () => {
    const wrapper = mount(YdSwitch, { props: { modelValue: false } });
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([true]);
    expect(wrapper.emitted("change")![0]).toEqual([true]);
  });

  test("toggles from true to false on click", async () => {
    const wrapper = mount(YdSwitch, { props: { modelValue: true } });
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([false]);
  });

  test("renders thumb element", () => {
    const wrapper = mount(YdSwitch);
    expect(wrapper.find(".yd-switch__thumb").exists()).toBe(true);
  });

  test("renders unchecked by default", () => {
    const wrapper = mount(YdSwitch);
    expect(wrapper.find("button").attributes("aria-checked")).toBe("false");
  });
});
