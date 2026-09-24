/**
 * YdPinInput pin-input component tests.
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdPinInput from "../src/components/base/pin-input/pin-input.vue";

describe("YdPinInput", () => {
  test("renders length inputs with value distribution", () => {
    const wrapper = mount(YdPinInput, { props: { modelValue: "123", length: 4 } });
    const inputs = wrapper.findAll(".yd-pin-input__input");
    expect(inputs.length).toBe(4);
    expect((inputs[0].element as HTMLInputElement).value).toBe("1");
    expect((inputs[1].element as HTMLInputElement).value).toBe("2");
    expect((inputs[2].element as HTMLInputElement).value).toBe("3");
    expect((inputs[3].element as HTMLInputElement).value).toBe("");
    expect(inputs[0].attributes("maxlength")).toBe("1");
  });

  test("mask renders bullets for filled cells", () => {
    const wrapper = mount(YdPinInput, { props: { modelValue: "12", mask: true } });
    const inputs = wrapper.findAll(".yd-pin-input__input");
    expect((inputs[0].element as HTMLInputElement).value).not.toBe("1");
    expect((inputs[1].element as HTMLInputElement).value).not.toBe("2");
  });

  test("error adds error class and message", () => {
    const wrapper = mount(YdPinInput, {
      props: { error: true, errorMessage: "invalid" },
    });
    expect(wrapper.find(".yd-pin-input__input").classes()).toContain("yd-pin-input__input--error");
    expect(wrapper.find(".yd-pin-input__error").text()).toBe("invalid");
  });

  test("disabled disables all inputs", () => {
    const wrapper = mount(YdPinInput, { props: { disabled: true } });
    const inputs = wrapper.findAll(".yd-pin-input__input");
    for (const input of inputs) {
      expect(input.attributes("disabled")).toBeDefined();
    }
  });

  test("typing emits update", async () => {
    const wrapper = mount(YdPinInput, { props: { length: 3 } });
    const inputs = wrapper.findAll(".yd-pin-input__input");
    await inputs[0].setValue("9");
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual(["9"]);
  });

  test("single char is kept when multiple pasted into an input", async () => {
    const wrapper = mount(YdPinInput, { props: { length: 3 } });
    const inputs = wrapper.findAll(".yd-pin-input__input");
    await inputs[0].setValue("abc");
    expect((inputs[0].element as HTMLInputElement).value).toBe("c");
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual(["c"]);
  });

  test("backspace on empty input clears the previous cell", async () => {
    const wrapper = mount(YdPinInput, { props: { modelValue: "12", length: 3 } });
    const inputs = wrapper.findAll(".yd-pin-input__input");
    await inputs[2].trigger("keydown", { key: "Backspace" });
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual(["1"]);
  });

  test("backspace on filled input clears the current cell", async () => {
    const wrapper = mount(YdPinInput, { props: { modelValue: "12", length: 3 } });
    const inputs = wrapper.findAll(".yd-pin-input__input");
    await inputs[1].trigger("keydown", { key: "Backspace" });
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual(["1"]);
  });

  test("arrow keys trigger without error", async () => {
    const wrapper = mount(YdPinInput, { props: { length: 3 } });
    const inputs = wrapper.findAll(".yd-pin-input__input");
    await inputs[1].trigger("keydown", { key: "ArrowLeft" });
    await inputs[1].trigger("keydown", { key: "ArrowRight" });
    expect(true).toBe(true);
  });

  test("paste fills digits and emits update", async () => {
    const wrapper = mount(YdPinInput, { props: { length: 4 } });
    const inputs = wrapper.findAll(".yd-pin-input__input");
    await inputs[0].trigger("paste", {
      clipboardData: { getData: () => "12ab34" },
    });
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual(["1234"]);
  });

  test("completes when all cells are filled", async () => {
    const wrapper = mount(YdPinInput, { props: { length: 3 } });
    const inputs = wrapper.findAll(".yd-pin-input__input");
    await inputs[0].setValue("1");
    await inputs[1].setValue("2");
    await inputs[2].setValue("3");
    expect(wrapper.emitted("complete")!.at(-1)).toEqual(["123"]);
  });

  test("exposed clear resets all cells", async () => {
    const wrapper = mount(YdPinInput, { props: { modelValue: "12", length: 3 } });
    const vm = wrapper.vm as any;
    vm.clear();
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual([""]);
  });

  test("size class applies", () => {
    const wrapper = mount(YdPinInput, { props: { size: "small" } });
    expect(wrapper.classes()).toContain("yd-pin-input--small");
  });
});
