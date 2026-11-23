import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdPinInput from "../src/components/base/pin-input/pin-input.vue";

/**
 * 粘贴语义必须是**替换**，不是「从头部覆盖」。
 *
 * 旧实现：
 * ```ts
 * for (let i = 0; i < digits.length; i++) pins.value[i] = digits[i] ?? "";
 * ```
 * 只写 `digits.length` 个槽位，剩余槽位**保留原值** —— 已填 `123456` 时粘贴 `99`
 * 得到 `993456`，并把这个拼接值 emit 给父组件。用户的真实场景正是「验证码输错了，
 * 全选粘贴一段更短的码」，结果拿到一个既不是旧码也不是新码的字符串。
 */
function paste(wrapper: ReturnType<typeof mount>, text: string, index = 0) {
  return wrapper.findAll("input")[index]!.trigger("paste", {
    clipboardData: { getData: () => text },
  });
}

function values(wrapper: ReturnType<typeof mount>): string[] {
  return wrapper.findAll("input").map((i) => (i.element as HTMLInputElement).value);
}

describe("YdPinInput — 粘贴替换已有内容", () => {
  test("短码粘贴清空后续槽位，而不是保留旧值", async () => {
    const wrapper = mount(YdPinInput, { props: { modelValue: "123456", length: 6 } });
    await paste(wrapper, "99");
    expect(values(wrapper)).toEqual(["9", "9", "", "", "", ""]);
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual(["99"]);
  });

  test("等长粘贴完全替换", async () => {
    const wrapper = mount(YdPinInput, { props: { modelValue: "123456", length: 6 } });
    await paste(wrapper, "987654");
    expect(values(wrapper)).toEqual(["9", "8", "7", "6", "5", "4"]);
  });

  test("超长粘贴按 length 截断，不残留尾部旧值", async () => {
    const wrapper = mount(YdPinInput, { props: { modelValue: "111", length: 3 } });
    await paste(wrapper, "987654321");
    expect(values(wrapper)).toEqual(["9", "8", "7"]);
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual(["987"]);
  });

  test("非数字内容不改变任何槽位、不 emit", async () => {
    const wrapper = mount(YdPinInput, { props: { modelValue: "123456", length: 6 } });
    await paste(wrapper, "abc-!@");
    expect(values(wrapper)).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
    expect(wrapper.emitted("complete")).toBeFalsy();
  });

  test("空剪贴板不 emit（旧实现会 emit 当前值，可能在已填满时误触发 complete）", async () => {
    const wrapper = mount(YdPinInput, { props: { modelValue: "123456", length: 6 } });
    await paste(wrapper, "");
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
    expect(wrapper.emitted("complete")).toBeFalsy();
  });

  test("粘贴后只在填满时触发一次 complete", async () => {
    const wrapper = mount(YdPinInput, { props: { length: 4 } });
    await paste(wrapper, "12");
    expect(wrapper.emitted("complete")).toBeFalsy();
    await paste(wrapper, "1234");
    expect(wrapper.emitted("complete")!.length).toBe(1);
    expect(wrapper.emitted("complete")!.at(-1)).toEqual(["1234"]);
  });

  test("粘贴把焦点移到首个空槽（未填满时）", async () => {
    // `focus()` 对游离元素无效 —— 必须挂进 document，否则 activeElement 恒为 body
    const wrapper = mount(YdPinInput, {
      props: { length: 6 },
      attachTo: document.body,
    });
    await paste(wrapper, "123");
    expect(document.activeElement).toBe(wrapper.findAll("input")[3]!.element);
    wrapper.unmount();
  });

  test("回归：空状态下粘贴仍然正常填充", async () => {
    const wrapper = mount(YdPinInput, { props: { length: 4 } });
    await paste(wrapper, "12ab34");
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual(["1234"]);
    expect(values(wrapper)).toEqual(["1", "2", "3", "4"]);
  });
});
