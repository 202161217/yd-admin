/**
 * YdSelect 组件测试
 */
import { expect, test, describe } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdSelect from "../src/components/base/select/select.vue";

const defaultOptions = [
  { label: "Option 1", value: "1" },
  { label: "Option 2", value: "2" },
  { label: "Option 3", value: "3" },
];

describe("YdSelect", () => {
  test("renders with default props", () => {
    const wrapper = mount(YdSelect, {
      props: { options: defaultOptions },
    });
    expect(wrapper.classes()).toContain("yd-select-wrapper");
  });

  test("displays placeholder when no value selected", () => {
    const wrapper = mount(YdSelect, {
      props: { options: defaultOptions, placeholder: "请选择" },
    });
    expect(wrapper.text()).toContain("请选择");
  });

  test("displays selected label when value is set", () => {
    const wrapper = mount(YdSelect, {
      props: { options: defaultOptions, modelValue: "1" },
    });
    expect(wrapper.text()).toContain("Option 1");
  });

  test("applies disabled class when disabled", () => {
    const wrapper = mount(YdSelect, {
      props: { options: defaultOptions, disabled: true },
    });
    expect(wrapper.classes()).toContain("yd-select-wrapper--disabled");
  });

  test("applies size class correctly", () => {
    const sizes = ["mini", "small", "medium", "large"] as const;
    for (const size of sizes) {
      const wrapper = mount(YdSelect, {
        props: { options: defaultOptions, size },
      });
      expect(wrapper.classes()).toContain(`yd-select-wrapper--${size}`);
    }
  });

  test("shows error message when error prop is set", () => {
    const wrapper = mount(YdSelect, {
      props: { options: defaultOptions, error: "This field is required" },
    });
    expect(wrapper.text()).toContain("This field is required");
  });

  test("shows hint message when hint prop is set", () => {
    const wrapper = mount(YdSelect, {
      props: { options: defaultOptions, hint: "Please select an option" },
    });
    expect(wrapper.text()).toContain("Please select an option");
  });

  test("shows label when label prop is set", () => {
    const wrapper = mount(YdSelect, {
      props: { options: defaultOptions, label: "Country" },
    });
    expect(wrapper.text()).toContain("Country");
  });

  test("shows required asterisk when required prop is set", () => {
    const wrapper = mount(YdSelect, {
      props: { options: defaultOptions, label: "Country", required: true },
    });
    expect(wrapper.text()).toContain("*");
  });

  test("clearable shows clear button when value is selected", () => {
    const wrapper = mount(YdSelect, {
      props: { options: defaultOptions, modelValue: "1", clearable: true },
    });
    expect(wrapper.find(".yd-select__clear").exists()).toBe(true);
  });

  test("does not show clear button when not clearable", () => {
    const wrapper = mount(YdSelect, {
      props: { options: defaultOptions, modelValue: "1", clearable: false },
    });
    expect(wrapper.find(".yd-select__clear").exists()).toBe(false);
  });

  /**
   * 前缀插槽回归保护。
   *
   * 该插槽曾**完全不渲染**（模板里没有，`<template #prefix>` 被静默吞掉）：
   * 不报错、不警告，宿主只看到"图标没出现"。这类缺陷只有直接断言 DOM 才拦得住。
   */
  test("renders prefix slot content inside .yd-select__prefix", () => {
    const wrapper = mount(YdSelect, {
      props: { options: defaultOptions },
      slots: { prefix: '<span class="probe-prefix">P</span>' },
    });
    const prefix = wrapper.find(".yd-select__prefix");
    expect(prefix.exists()).toBe(true);
    expect(prefix.find(".probe-prefix").exists()).toBe(true);
  });

  test("omits .yd-select__prefix when no prefix slot is provided", () => {
    const wrapper = mount(YdSelect, {
      props: { options: defaultOptions },
    });
    expect(wrapper.find(".yd-select__prefix").exists()).toBe(false);
  });
});
