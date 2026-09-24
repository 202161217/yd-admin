/**
 * YdInput 组件测试 — 输入事件、清除、密码切换、字数统计、错误提示与自动填充。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdInput from "../src/components/base/input/input.vue";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("YdInput", () => {
  test("renders the input with value and placeholder", () => {
    const wrapper = mount(YdInput, {
      props: { modelValue: "hi", placeholder: "请输入" },
    });
    const input = wrapper.find("input");
    expect((input.element as HTMLInputElement).value).toBe("hi");
    expect(input.attributes("placeholder")).toBe("请输入");
  });

  test("typing emits update:modelValue and input", async () => {
    const wrapper = mount(YdInput, { props: { modelValue: "" } });
    await wrapper.find("input").setValue("abc");
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual(["abc"]);
    expect(wrapper.emitted("input")!.at(-1)).toEqual(["abc"]);
  });

  test("change with a different value emits update:modelValue and change", async () => {
    const wrapper = mount(YdInput, { props: { modelValue: "old" } });
    const input = wrapper.find("input");
    (input.element as HTMLInputElement).value = "new";
    await input.trigger("change");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["new"]);
    expect(wrapper.emitted("change")![0]).toEqual(["new"]);
  });

  test("change with the same value only emits change", async () => {
    const wrapper = mount(YdInput, { props: { modelValue: "same" } });
    const input = wrapper.find("input");
    (input.element as HTMLInputElement).value = "same";
    await input.trigger("change");
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
    expect(wrapper.emitted("change")![0]).toEqual(["same"]);
  });

  test("focus and blur emit their events", async () => {
    const wrapper = mount(YdInput, { props: { modelValue: "" } });
    const input = wrapper.find("input");
    await input.trigger("focus");
    expect(wrapper.emitted("focus")).toBeTruthy();
    await input.trigger("blur");
    expect(wrapper.emitted("blur")).toBeTruthy();
  });

  test("keydown is forwarded", async () => {
    const wrapper = mount(YdInput, { props: { modelValue: "" } });
    await wrapper.find("input").trigger("keydown", { key: "a" });
    expect(wrapper.emitted("keydown")).toBeTruthy();
  });

  test("clear button clears the value and refocuses", async () => {
    const wrapper = mount(YdInput, { props: { modelValue: "text", clearable: true } });
    const inputEl = wrapper.find("input").element as HTMLInputElement;
    const focusSpy = vi.spyOn(inputEl, "focus");
    await wrapper.find(".yd-input__clear").trigger("click");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([""]);
    expect(wrapper.emitted("clear")).toBeTruthy();
    expect(focusSpy).toHaveBeenCalled();
  });

  test("clear button on a number input emits zero", async () => {
    const wrapper = mount(YdInput, {
      props: { modelValue: 5, clearable: true, type: "number" },
    });
    await wrapper.find(".yd-input__clear").trigger("click");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([0]);
  });

  test("clear button is hidden when there is no value or the input is disabled", () => {
    const empty = mount(YdInput, { props: { modelValue: "", clearable: true } });
    expect(empty.find(".yd-input__clear").exists()).toBe(false);
    const disabled = mount(YdInput, {
      props: { modelValue: "x", clearable: true, disabled: true },
    });
    expect(disabled.find(".yd-input__clear").exists()).toBe(false);
  });

  test("password toggle switches the input type", async () => {
    const wrapper = mount(YdInput, {
      props: { modelValue: "secret", type: "password", showPasswordToggle: true },
    });
    const input = wrapper.find("input");
    expect(input.attributes("type")).toBe("password");
    await wrapper.find(".yd-input__password-toggle").trigger("click");
    expect(input.attributes("type")).toBe("text");
    await wrapper.find(".yd-input__password-toggle").trigger("click");
    expect(input.attributes("type")).toBe("password");
  });

  test("readonly password inputs render as text without a toggle", () => {
    const wrapper = mount(YdInput, {
      props: { modelValue: "x", type: "password", readonly: true },
    });
    expect(wrapper.find("input").attributes("type")).toBe("text");
    expect(wrapper.find(".yd-input__password-toggle").exists()).toBe(false);
  });

  test("shows the word limit counter", () => {
    const wrapper = mount(YdInput, {
      props: { modelValue: "hello", maxlength: 10, showWordLimit: true },
    });
    expect(wrapper.find(".yd-input__word-limit").text()).toBe("5/10");
  });

  test("shows the error message with the error class", () => {
    const wrapper = mount(YdInput, { props: { modelValue: "", error: "错误信息" } });
    const msg = wrapper.find(".yd-input__message");
    expect(msg.exists()).toBe(true);
    expect(msg.classes()).toContain("yd-input__message--error");
    expect(msg.text()).toBe("错误信息");
  });

  test("shows the hint message without the error class", () => {
    const wrapper = mount(YdInput, { props: { modelValue: "", hint: "提示" } });
    const msg = wrapper.find(".yd-input__message");
    expect(msg.exists()).toBe(true);
    expect(msg.classes()).not.toContain("yd-input__message--error");
    expect(msg.text()).toBe("提示");
  });

  test("renders the prefix and suffix slots", () => {
    const wrapper = mount(YdInput, {
      props: { modelValue: "" },
      slots: { prefix: "<i>@</i>", suffix: "<i>%</i>" },
    });
    expect(wrapper.find(".yd-input__prefix i").text()).toBe("@");
    expect(wrapper.find(".yd-input__suffix i").text()).toBe("%");
  });

  test("detects autofill via the animation name", async () => {
    const wrapper = mount(YdInput, { props: { modelValue: "" } });
    const input = wrapper.find("input");
    (input.element as HTMLInputElement).value = "auto";
    await input.trigger("animationstart", { animationName: "yd-autofill-detected" });
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual(["auto"]);
  });

  test("ignores autofill animations with a different name", async () => {
    const wrapper = mount(YdInput, { props: { modelValue: "" } });
    const input = wrapper.find("input");
    (input.element as HTMLInputElement).value = "x";
    await input.trigger("animationstart", { animationName: "other" });
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("exposes focus, blur and select methods", () => {
    const wrapper = mount(YdInput, { props: { modelValue: "" } });
    const inputEl = wrapper.find("input").element as HTMLInputElement;
    const focusSpy = vi.spyOn(inputEl, "focus");
    const blurSpy = vi.spyOn(inputEl, "blur");
    const selectSpy = vi.spyOn(inputEl, "select");
    (wrapper.vm as { focus: () => void }).focus();
    (wrapper.vm as { blur: () => void }).blur();
    (wrapper.vm as { select: () => void }).select();
    expect(focusSpy).toHaveBeenCalled();
    expect(blurSpy).toHaveBeenCalled();
    expect(selectSpy).toHaveBeenCalled();
  });
});
