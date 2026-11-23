/**
 * `YdPinInput` 的 `length` 变化不能抹掉已输入的字符。
 *
 * 原实现用单个 `watchEffect` 同时读 `props.length` 与 `props.modelValue` 重建数组：
 * 非受控用法（父组件不把 `update:modelValue` 回写到 prop）下，改长度时
 * `modelValue` 仍是旧值，已输入内容被整体清空 —— 实测 4 位输入 "12" 后
 * 把 `length` 改 6，DOM 直接变成全空。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import YdPinInput from "../src/components/base/pin-input/pin-input.vue";

const dom = (w: { findAll: (s: string) => Array<{ element: unknown }> }) =>
  w.findAll("input").map((i) => (i.element as HTMLInputElement).value);

describe("YdPinInput · length 变化", () => {
  test("变长时保留已输入字符，尾部补空", async () => {
    const w = mount(YdPinInput, { props: { modelValue: "", length: 4 } });
    await w.findAll("input")[0]!.setValue("1");
    await w.findAll("input")[1]!.setValue("2");
    await nextTick();
    expect(dom(w)).toEqual(["1", "2", "", ""]);

    await w.setProps({ length: 6 });
    await nextTick();
    expect(dom(w)).toEqual(["1", "2", "", "", "", ""]);
  });

  test("变短时截断，保留前缀", async () => {
    const w = mount(YdPinInput, { props: { modelValue: "", length: 6 } });
    for (const [i, v] of ["1", "2", "3", "4"].entries()) {
      await w.findAll("input")[i]!.setValue(v);
    }
    await nextTick();
    expect(dom(w)).toEqual(["1", "2", "3", "4", "", ""]);

    await w.setProps({ length: 4 });
    await nextTick();
    expect(dom(w)).toEqual(["1", "2", "3", "4"]);
  });

  test("受控回写优先于长度补齐（对照组）", async () => {
    const val = ref("");
    const w = mount(
      defineComponent({
        setup: () => () =>
          h(YdPinInput, {
            modelValue: val.value,
            length: 4,
            "onUpdate:modelValue": (v: string) => (val.value = v),
          }),
      }),
    );
    await w.findAll("input")[0]!.setValue("7");
    await nextTick();
    expect(val.value).toBe("7");
    expect(dom(w)).toEqual(["7", "", "", ""]);
  });

  test("外部重写 modelValue 仍整体覆盖（对照组）", async () => {
    const w = mount(YdPinInput, { props: { modelValue: "", length: 4 } });
    await w.findAll("input")[0]!.setValue("9");
    await nextTick();

    await w.setProps({ modelValue: "1234" });
    await nextTick();
    expect(dom(w)).toEqual(["1", "2", "3", "4"]);
  });
});
