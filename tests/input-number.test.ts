/**
 * YdInputNumber 数字输入框测试。
 */
import { describe, expect, test } from "vite-plus/test";
import { ref } from "vue";
import { mount } from "@vue/test-utils";
import YdInputNumber from "../src/components/base/input-number/input-number.vue";
import { YD_FORM_KEY } from "../src/constants/injection-keys";

describe("YdInputNumber", () => {
  test("renders prefix, suffix and formatted value", () => {
    const wrapper = mount(YdInputNumber, {
      props: { modelValue: 3.5, precision: 1, prefix: "$", suffix: "kg" },
    });
    expect(wrapper.classes()).toContain("yd-input-number--medium");
    expect(wrapper.find(".yd-input-number__prefix").text()).toBe("$");
    expect(wrapper.find(".yd-input-number__suffix").text()).toBe("kg");
    expect((wrapper.find(".yd-input-number__input").element as HTMLInputElement).value).toBe("3.5");
  });

  test("disables decrease at min and increase at max", () => {
    const min = mount(YdInputNumber, { props: { modelValue: 5, min: 5 } });
    expect(min.find(".yd-input-number__btn").attributes("disabled")).toBeDefined();
    const max = mount(YdInputNumber, { props: { modelValue: 5, max: 5 } });
    expect(max.findAll(".yd-input-number__btn")[1].attributes("disabled")).toBeDefined();
  });

  test("increase/decrease emit update and change with clamping", async () => {
    const wrapper = mount(YdInputNumber, {
      props: { modelValue: 1, min: 0, max: 3 },
    });
    await wrapper.find(".yd-input-number__btn").trigger("click");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([0]);
    expect(wrapper.emitted("change")![0]).toEqual([0]);

    const up = mount(YdInputNumber, {
      props: { modelValue: 2, min: 0, max: 3 },
    });
    await up.findAll(".yd-input-number__btn")[1].trigger("click");
    expect(up.emitted("update:modelValue")![0]).toEqual([3]);
    expect(up.emitted("change")![0]).toEqual([3]);
  });

  test("step and precision round the new value", async () => {
    const wrapper = mount(YdInputNumber, {
      props: { modelValue: 1.2, step: 0.5, precision: 1, max: 10 },
    });
    await wrapper.findAll(".yd-input-number__btn")[1].trigger("click");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([1.7]);
  });

  test("disabled blocks the controls and input", () => {
    const wrapper = mount(YdInputNumber, { props: { disabled: true } });
    expect(wrapper.classes()).toContain("yd-input-number--disabled");
    expect(wrapper.find(".yd-input-number__input").attributes("disabled")).toBeDefined();
    expect(wrapper.findAll(".yd-input-number__btn")[0].attributes("disabled")).toBeDefined();
  });

  test("input sanitizes and emits input + update", async () => {
    const wrapper = mount(YdInputNumber, { props: { modelValue: 0, max: 10, precision: 1 } });
    const input = wrapper.find(".yd-input-number__input");
    await input.setValue("-12.5x");
    expect(input.element.value).toBe("-12.5");
    expect(wrapper.emitted("input")![0]).toEqual(["-12.5"]);
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([-12.5]);

    await input.setValue("3.14");
    expect(input.element.value).toBe("3.14");
  });

  test("non-numeric input emits raw value but no update", async () => {
    const wrapper = mount(YdInputNumber, { props: { modelValue: 0 } });
    const input = wrapper.find(".yd-input-number__input");
    await input.setValue("abc");
    expect(wrapper.emitted("input")![0]).toEqual([""]);
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });

  test("change event parses and clamps the value", async () => {
    const wrapper = mount(YdInputNumber, {
      props: { modelValue: 0, precision: 0, max: 6 },
    });
    const input = wrapper.find(".yd-input-number__input");
    await input.setValue("5.9");
    await input.trigger("change");
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual([6]);
    expect(wrapper.emitted("change")!.at(-1)).toEqual([6]);
  });

  test("blur clears the pending user input", async () => {
    const wrapper = mount(YdInputNumber, { props: { modelValue: 2 } });
    const input = wrapper.find(".yd-input-number__input");
    await input.setValue("7");
    expect(input.element.value).toBe("7");
    await input.trigger("blur");
    expect(input.element.value).toBe("2");
  });

  test("arrow keys step up and down", async () => {
    const wrapper = mount(YdInputNumber, { props: { modelValue: 1, min: 0 } });
    const input = wrapper.find(".yd-input-number__input");
    await input.trigger("keydown", { key: "ArrowUp" });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([2]);
    await input.trigger("keydown", { key: "ArrowDown" });
    expect(wrapper.emitted("update:modelValue")![1]).toEqual([0]);
  });

  test("size prop applies the class", () => {
    const wrapper = mount(YdInputNumber, { props: { size: "small" } });
    expect(wrapper.classes()).toContain("yd-input-number--small");
  });

  test("size resolves from the form context when prop is nullish", () => {
    const wrapper = mount(YdInputNumber, {
      props: { size: null as unknown as "medium" },
      global: {
        provide: {
          [YD_FORM_KEY as symbol]: { size: ref("small") },
        },
      },
    });
    expect(wrapper.classes()).toContain("yd-input-number--small");
  });

  test("exposes focus and blur", () => {
    const wrapper = mount(YdInputNumber);
    expect(typeof (wrapper.vm as any).focus).toBe("function");
    expect(typeof (wrapper.vm as any).blur).toBe("function");
  });
});
