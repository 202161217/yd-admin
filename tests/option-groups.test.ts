/**
 * YdCheckboxGroup / YdRadioGroup 组件测试 — 选项渲染、选中状态与事件。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdCheckboxGroup from "../src/components/base/checkbox/checkbox-group.vue";
import YdRadioGroup from "../src/components/base/radio/radio-group.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const checkboxOptions = [
  { label: "A", value: "a" },
  { label: "B", value: "b" },
];

describe("YdCheckboxGroup", () => {
  test("renders a checkbox for each option with the checked state", () => {
    const wrapper = mount(YdCheckboxGroup, {
      props: { modelValue: ["a"], options: checkboxOptions },
    });
    const inputs = wrapper.findAll('input[type="checkbox"]');
    expect(inputs).toHaveLength(2);
    expect(inputs[0]!.element.checked).toBe(true);
    expect(inputs[1]!.element.checked).toBe(false);
  });

  test("clicking an unchecked option emits update:modelValue and change", async () => {
    const wrapper = mount(YdCheckboxGroup, {
      props: { modelValue: [], options: checkboxOptions },
    });
    const input = wrapper.findAll('input[type="checkbox"]')[1]!;
    (input.element as HTMLInputElement).checked = true;
    await input.trigger("change");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([["b"]]);
    expect(wrapper.emitted("change")![0]).toEqual([["b"]]);
  });

  test("clicking a checked option removes it", async () => {
    const wrapper = mount(YdCheckboxGroup, {
      props: { modelValue: ["a", "b"], options: checkboxOptions },
    });
    const input = wrapper.findAll('input[type="checkbox"]')[0]!;
    (input.element as HTMLInputElement).checked = false;
    await input.trigger("change");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([["b"]]);
  });

  test("disables options flagged disabled or via the group prop", () => {
    const wrapper = mount(YdCheckboxGroup, {
      props: {
        modelValue: [],
        disabled: true,
        options: [{ label: "A", value: "a", disabled: false }],
      },
    });
    expect(wrapper.find('input[type="checkbox"]').attributes("disabled")).toBeDefined();
  });

  test("sets the aria-label when provided", () => {
    const wrapper = mount(YdCheckboxGroup, {
      props: { ariaLabel: "选择项", options: checkboxOptions },
    });
    expect(wrapper.attributes("aria-label")).toBe("选择项");
  });
});

const radioOptions = [
  { label: "X", value: "x" },
  { label: "Y", value: "y" },
];

describe("YdRadioGroup", () => {
  test("renders YdRadio options with the checked state", () => {
    const wrapper = mount(YdRadioGroup, {
      props: { modelValue: "x", options: radioOptions },
    });
    const inputs = wrapper.findAll('input[type="radio"]');
    expect(inputs).toHaveLength(2);
    expect(inputs[0]!.element.checked).toBe(true);
    expect(inputs[1]!.element.checked).toBe(false);
  });

  test("selecting an option emits update:modelValue and change", async () => {
    const wrapper = mount(YdRadioGroup, {
      props: { modelValue: "x", options: radioOptions },
    });
    await wrapper.findAll('input[type="radio"]')[1]!.trigger("change");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["y"]);
    expect(wrapper.emitted("change")![0]).toEqual(["y"]);
  });

  test("button type renders native inputs with checked state", async () => {
    const wrapper = mount(YdRadioGroup, {
      props: { modelValue: "y", options: radioOptions, type: "button" },
    });
    expect(wrapper.find(".yd-radio-group--button").exists()).toBe(true);
    const inputs = wrapper.findAll('input[type="radio"]');
    expect(inputs[1]!.element.checked).toBe(true);
    await inputs[0]!.trigger("change");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["x"]);
  });

  test("applies button style and block modifiers", () => {
    const wrapper = mount(YdRadioGroup, {
      props: { options: radioOptions, type: "button", buttonStyle: "solid", block: true },
    });
    expect(wrapper.find(".yd-radio-group--button-solid").exists()).toBe(true);
    expect(wrapper.find(".yd-radio-group--block").exists()).toBe(true);
  });

  test("marks the checked button with the checked class", () => {
    const wrapper = mount(YdRadioGroup, {
      props: { options: radioOptions, type: "button", modelValue: "x" },
    });
    const labels = wrapper.findAll(".yd-radio-group__button");
    expect(labels[0]!.classes()).toContain("yd-radio-group__button--checked");
  });

  test("applies the vertical modifier class", () => {
    const wrapper = mount(YdRadioGroup, {
      props: { options: radioOptions, vertical: true },
    });
    expect(wrapper.find(".yd-radio-group--vertical").exists()).toBe(true);
  });

  test("disables an option flagged disabled", () => {
    const wrapper = mount(YdRadioGroup, {
      props: { options: [{ label: "X", value: "x", disabled: true }] },
    });
    expect(wrapper.find('input[type="radio"]').attributes("disabled")).toBeDefined();
  });
});
