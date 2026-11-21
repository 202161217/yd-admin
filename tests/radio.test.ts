/**
 * YdRadio / YdRadioGroup 组件测试
 */
import { expect, test, describe } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdRadio from "../src/components/base/radio/radio.vue";
import YdRadioGroup from "../src/components/base/radio/radio-group.vue";

describe("YdRadio", () => {
  test("renders with default props", () => {
    const wrapper = mount(YdRadio);
    expect(wrapper.find(".yd-radio-wrapper").exists()).toBe(true);
    expect(wrapper.find("input[type='radio']").exists()).toBe(true);
  });

  test("renders label text from prop", () => {
    const wrapper = mount(YdRadio, { props: { label: "Option A" } });
    expect(wrapper.text()).toContain("Option A");
  });

  test("renders label text from slot", () => {
    const wrapper = mount(YdRadio, { slots: { default: "Slot Label" } });
    expect(wrapper.text()).toContain("Slot Label");
  });

  test("shows checked state when modelValue matches value", () => {
    const wrapper = mount(YdRadio, {
      props: { modelValue: "a", value: "a", label: "A" },
    });
    expect(wrapper.find(".yd-radio-wrapper").classes()).toContain("yd-radio-wrapper--checked");
    expect(wrapper.find("input").attributes("checked")).toBeDefined();
  });

  test("shows unchecked state when modelValue does not match", () => {
    const wrapper = mount(YdRadio, {
      props: { modelValue: "b", value: "a", label: "A" },
    });
    expect(wrapper.find(".yd-radio-wrapper").classes()).not.toContain("yd-radio-wrapper--checked");
  });

  test("applies size classes correctly", () => {
    const sizes = ["mini", "small", "medium", "large"] as const;
    for (const size of sizes) {
      const wrapper = mount(YdRadio, { props: { size } });
      expect(wrapper.find(".yd-radio-wrapper").classes()).toContain(`yd-radio-wrapper--${size}`);
    }
  });

  test("applies disabled class and attribute", () => {
    const wrapper = mount(YdRadio, { props: { disabled: true } });
    expect(wrapper.find(".yd-radio-wrapper").classes()).toContain("yd-radio-wrapper--disabled");
    expect(wrapper.find("input").attributes("disabled")).toBeDefined();
  });

  test("does not emit when disabled", async () => {
    const wrapper = mount(YdRadio, { props: { disabled: true, value: "a" } });
    await wrapper.find("input").trigger("change");
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
    expect(wrapper.emitted("change")).toBeFalsy();
  });

  test("applies border class when bordered is true", () => {
    const wrapper = mount(YdRadio, { props: { bordered: true } });
    expect(wrapper.find(".yd-radio-wrapper").classes()).toContain("yd-radio-wrapper--border");
  });

  test("does not apply border class by default", () => {
    const wrapper = mount(YdRadio);
    expect(wrapper.find(".yd-radio-wrapper").classes()).not.toContain("yd-radio-wrapper--border");
  });

  test("emits update:modelValue on change", async () => {
    const wrapper = mount(YdRadio, { props: { value: "a" } });
    await wrapper.find("input").setValue(true);
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["a"]);
  });

  test("emits change event on selection", async () => {
    const wrapper = mount(YdRadio, { props: { value: "b" } });
    await wrapper.find("input").setValue(true);
    expect(wrapper.emitted("change")![0]).toEqual(["b"]);
  });

  test("uses label as value when value prop is not set", async () => {
    const wrapper = mount(YdRadio, { props: { label: "my-label" } });
    await wrapper.find("input").setValue(true);
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["my-label"]);
  });

  test("sets name attribute on native input", () => {
    const wrapper = mount(YdRadio, { props: { name: "group-1" } });
    expect(wrapper.find("input").attributes("name")).toBe("group-1");
  });

  test("omits name attribute by default so independent radios do not cross-clear", () => {
    // 修复前默认 name="yd-radio"：同页两个独立 YdRadio 原生互斥（选 A 清 B）
    const wrapper = mount(YdRadio);
    expect(wrapper.find("input").attributes("name")).toBeUndefined();
  });

  test("renders radio dot and inner elements", () => {
    const wrapper = mount(YdRadio);
    expect(wrapper.find(".yd-radio__dot").exists()).toBe(true);
    expect(wrapper.find(".yd-radio__inner").exists()).toBe(true);
  });
});

describe("YdRadioGroup — bordered", () => {
  test("option.bordered applies the border class to that option only", () => {
    const wrapper = mount(YdRadioGroup, {
      props: {
        options: [
          { label: "A", value: "a", bordered: true },
          { label: "B", value: "b" },
        ],
      },
    });
    const wrappers = wrapper.findAll(".yd-radio-wrapper");
    expect(wrappers).toHaveLength(2);
    expect(wrappers[0]!.classes()).toContain("yd-radio-wrapper--border");
    expect(wrappers[1]!.classes()).not.toContain("yd-radio-wrapper--border");
  });

  test("group bordered propagates to every option", () => {
    const wrapper = mount(YdRadioGroup, {
      props: {
        bordered: true,
        options: [
          { label: "A", value: "a" },
          { label: "B", value: "b" },
        ],
      },
    });
    const wrappers = wrapper.findAll(".yd-radio-wrapper");
    expect(wrappers).toHaveLength(2);
    expect(wrappers.every((w) => w.classes().includes("yd-radio-wrapper--border"))).toBe(true);
  });
});
