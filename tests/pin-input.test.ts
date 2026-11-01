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
    // 必须挂到 document 上：焦点移动断言依赖真实 document.activeElement
    const wrapper = mount(YdPinInput, {
      props: { length: 3 },
      attachTo: document.body,
    });
    const inputs = wrapper.findAll(".yd-pin-input__input");
    (inputs[1]!.element as HTMLInputElement).focus();
    expect(document.activeElement).toBe(inputs[1]!.element);

    await inputs[1]!.trigger("keydown", { key: "ArrowLeft" });
    expect(document.activeElement).toBe(inputs[0]!.element);

    await inputs[1]!.trigger("keydown", { key: "ArrowRight" });
    expect(document.activeElement).toBe(inputs[2]!.element);

    // 边界：第一格 ArrowLeft / 最后一格 ArrowRight 不越界（焦点留在原处）
    (inputs[0]!.element as HTMLInputElement).focus();
    await inputs[0]!.trigger("keydown", { key: "ArrowLeft" });
    expect(document.activeElement).toBe(inputs[0]!.element);

    (inputs[2]!.element as HTMLInputElement).focus();
    await inputs[2]!.trigger("keydown", { key: "ArrowRight" });
    expect(document.activeElement).toBe(inputs[2]!.element);

    // 方向键只移动焦点，不该改动值或 emit
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
    wrapper.unmount();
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

  // ⚠️ `attachTo: document.body` 是必需的：未挂载到文档的输入框 `focus()` 不会
  //    改变 `document.activeElement` → 断言会**恒绿**（假绿）。
  // ⚠️ 证伪实测（两轮，逐条记录）：
  //    ① 删掉 onMounted 里的 focus 调用 → **只有第 1 条红**，第 2、3 条绿。
  //    ② 只去掉 `!props.disabled` 条件 → **16 条全绿**。
  //    → 只有第 1 条构成「focus 调用存在」的证据；第 2、3 条是回归保护，
  //      **不能**证伪 disabled 分支（happy-dom 里 disabled 输入框的 focus()
  //      本来就不改变 activeElement，两种实现观察结果相同）。
  test("autoFocus focuses the first cell on mount", () => {
    const wrapper = mount(YdPinInput, {
      props: { autoFocus: true, length: 4 },
      attachTo: document.body,
    });
    const first = wrapper.findAll(".yd-pin-input__input")[0].element;
    expect(document.activeElement).toBe(first);
    wrapper.unmount();
  });

  test("does not focus when autoFocus is off", () => {
    const wrapper = mount(YdPinInput, {
      props: { length: 4 },
      attachTo: document.body,
    });
    const first = wrapper.findAll(".yd-pin-input__input")[0].element;
    expect(document.activeElement).not.toBe(first);
    wrapper.unmount();
  });

  test("autoFocus does not steal focus when disabled", () => {
    const wrapper = mount(YdPinInput, {
      props: { autoFocus: true, disabled: true, length: 4 },
      attachTo: document.body,
    });
    const first = wrapper.findAll(".yd-pin-input__input")[0].element;
    expect(document.activeElement).not.toBe(first);
    wrapper.unmount();
  });
});
