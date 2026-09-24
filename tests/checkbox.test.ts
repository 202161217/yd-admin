/**
 * YdCheckbox 组件测试
 */
import { expect, test, describe } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdCheckbox from "../src/components/base/checkbox/checkbox.vue";

describe("YdCheckbox", () => {
  test("renders with default props", () => {
    const wrapper = mount(YdCheckbox);
    expect(wrapper.find(".yd-checkbox-wrapper").exists()).toBe(true);
    const input = wrapper.find("input[type='checkbox']");
    expect(input.exists()).toBe(true);
    expect(input.attributes("checked")).toBeUndefined();
  });

  test("renders checked state when modelValue is true", () => {
    const wrapper = mount(YdCheckbox, { props: { modelValue: true } });
    const input = wrapper.find("input[type='checkbox']");
    expect(input.attributes("checked")).toBeDefined();
    expect(wrapper.find(".yd-checkbox__box--checked").exists()).toBe(true);
  });

  test("renders label text from prop", () => {
    const wrapper = mount(YdCheckbox, { props: { label: "Accept Terms" } });
    expect(wrapper.text()).toContain("Accept Terms");
  });

  test("renders label text from slot", () => {
    const wrapper = mount(YdCheckbox, {
      slots: { default: "Slot Label" },
    });
    expect(wrapper.text()).toContain("Slot Label");
  });

  test("applies size classes correctly", () => {
    const sizes = ["mini", "small", "medium", "large"] as const;
    for (const size of sizes) {
      const wrapper = mount(YdCheckbox, { props: { size } });
      expect(wrapper.find(".yd-checkbox-wrapper").classes()).toContain(
        `yd-checkbox-wrapper--${size}`,
      );
    }
  });

  test("applies disabled class and attribute", () => {
    const wrapper = mount(YdCheckbox, { props: { disabled: true } });
    expect(wrapper.find(".yd-checkbox-wrapper").classes()).toContain(
      "yd-checkbox-wrapper--disabled",
    );
    expect(wrapper.find("input[type='checkbox']").attributes("disabled")).toBeDefined();
  });

  test("applies indeterminate class", () => {
    const wrapper = mount(YdCheckbox, { props: { indeterminate: true } });
    expect(wrapper.find(".yd-checkbox__box--indeterminate").exists()).toBe(true);
  });

  test("does not show check icon when indeterminate", () => {
    const wrapper = mount(YdCheckbox, { props: { indeterminate: true, modelValue: true } });
    expect(wrapper.find(".yd-checkbox__icon").exists()).toBe(false);
    expect(wrapper.find(".yd-checkbox__indeterminate").exists()).toBe(true);
  });

  test("shows check icon when checked and not indeterminate", () => {
    const wrapper = mount(YdCheckbox, { props: { modelValue: true } });
    expect(wrapper.find(".yd-checkbox__icon").exists()).toBe(true);
  });

  test("emits update:modelValue on change", async () => {
    const wrapper = mount(YdCheckbox, { props: { modelValue: false } });
    await wrapper.find("input[type='checkbox']").setValue(true);
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([true]);
  });

  test("emits change event on toggle", async () => {
    const wrapper = mount(YdCheckbox, { props: { modelValue: false } });
    await wrapper.find("input[type='checkbox']").setValue(true);
    expect(wrapper.emitted("change")![0]).toEqual([true]);
  });

  test("sets value attribute on native input", () => {
    const wrapper = mount(YdCheckbox, { props: { value: "option-a" } });
    expect(wrapper.find("input").attributes("value")).toBe("option-a");
  });

  test("hides box when hideBox is true", () => {
    const wrapper = mount(YdCheckbox, { props: { hideBox: true } });
    expect(wrapper.find(".yd-checkbox__box").exists()).toBe(false);
  });

  test("hides icon when hideIcon is true", () => {
    const wrapper = mount(YdCheckbox, { props: { modelValue: true, hideIcon: true } });
    expect(wrapper.find(".yd-checkbox__icon").exists()).toBe(false);
  });
});
