/**
 * IME 组合输入守卫：输入法组合期间的回车/空格是「确认候选词」，
 * 不是「选中下拉项」。未加守卫时，中文/日文用户打字按回车确认候选词，
 * 会同时选中下拉项并 preventDefault 掉候选词确认。
 *
 * 判定口径：派发 isComposing=true 的 Enter，组件不得 emit 选中类事件；
 * 对照组（isComposing=false）必须选中 —— 证明守卫没有把正常回车一并杀掉。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import type { VueWrapper } from "@vue/test-utils";
import YdSelect from "../src/components/base/select/select.vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";
import YdMention from "../src/components/base/mention/mention.vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";

/** 派发一个可控 isComposing 的 keydown（happy-dom 不提供该属性，需 defineProperty） */
function keydown(el: Element, key: string, isComposing: boolean) {
  const ev = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  Object.defineProperty(ev, "isComposing", { value: isComposing });
  el.dispatchEvent(ev);
  return ev;
}

/** select 的下拉项用 ArrowDown 逐项下移；两次 ArrowDown 让 focusedIndex 落到 0 */
async function focusFirstOptionOfSelect(input: VueWrapper) {
  await input.trigger("keydown", { key: "ArrowDown" }); // 打开
  await flushPromises();
  await input.trigger("keydown", { key: "ArrowDown" }); // focusedIndex = 0
  await flushPromises();
}

describe("IME 组合输入 — YdSelect", () => {
  test("组合中的回车不选中，对照组正常回车仍选中", async () => {
    const props = {
      modelValue: "",
      options: [
        { label: "apple", value: "apple" },
        { label: "banana", value: "banana" },
      ],
      filterable: true,
    };

    // 对照组
    const normal = mount(YdSelect, { props, attachTo: document.body });
    const normalInput = normal.find("input");
    await normalInput.trigger("focus");
    await focusFirstOptionOfSelect(normalInput);
    keydown(normalInput.element, "Enter", false);
    await flushPromises();
    const normalUpdates = normal.emitted("update:modelValue");
    normal.unmount();
    expect(normalUpdates?.length).toBeGreaterThan(0);

    // 组合中
    const composing = mount(YdSelect, { props, attachTo: document.body });
    const composingInput = composing.find("input");
    await composingInput.trigger("focus");
    await focusFirstOptionOfSelect(composingInput);
    const ev = keydown(composingInput.element, "Enter", true);
    await flushPromises();
    const composingUpdates = composing.emitted("update:modelValue");
    composing.unmount();
    expect(composingUpdates).toBeUndefined();
    // 组合期间连 preventDefault 都不能做，否则候选词确认被吞
    expect(ev.defaultPrevented).toBe(false);
  });
});

describe("IME 组合输入 — YdTreeSelect", () => {
  test("组合中的回车不选中节点，对照组正常回车仍选中", async () => {
    const props = {
      modelValue: "",
      treeData: [{ key: "a", title: "Node A" }],
      filterable: true,
    };

    // 对照组：先证明这条路径确实会 emit（否则下面的否定断言是空验证）
    const normal = mount(YdTreeSelect, { props, attachTo: document.body });
    const normalInput = normal.find("input");
    await normalInput.trigger("focus");
    // 两次 ArrowDown：第一次只展开（与 YdSelect 同口径，未展开时方向键不移动高亮），
    // 第二次才让 focusedIndex 落到首项。
    await normalInput.trigger("keydown", { key: "ArrowDown" });
    await flushPromises();
    await normalInput.trigger("keydown", { key: "ArrowDown" });
    await flushPromises();
    keydown(normalInput.element, "Enter", false);
    await flushPromises();
    const normalUpdates = normal.emitted("update:modelValue");
    normal.unmount();
    expect(normalUpdates?.length).toBeGreaterThan(0);

    // 组合中：必须一条都不发
    const w = mount(YdTreeSelect, { props, attachTo: document.body });
    const input = w.find("input");
    await input.trigger("focus");
    await input.trigger("keydown", { key: "ArrowDown" });
    await flushPromises();
    const ev = keydown(input.element, "Enter", true);
    await flushPromises();
    expect(w.emitted("update:modelValue")).toBeUndefined();
    expect(ev.defaultPrevented).toBe(false);
    w.unmount();
  });
});

describe("IME 组合输入 — YdMention", () => {
  test("组合中的回车不选中提及项", async () => {
    const w = mount(YdMention, {
      props: {
        modelValue: "",
        options: [{ label: "alice", value: "alice" }],
        prefix: "@",
      },
      attachTo: document.body,
    });
    const input = w.find("input");
    await input.trigger("focus");
    // 输入 @ 让 suggestions 出现
    await input.setValue("@");
    await input.trigger("input");
    await flushPromises();
    keydown(input.element, "Enter", true);
    await flushPromises();
    // 组合中被拦：输入框内容仍是刚输入的 "@"（未被替换成 "@alice "）
    expect((input.element as HTMLInputElement).value).toBe("@");
    w.unmount();
  });
});

describe("IME 组合输入 — YdCascader", () => {
  test("组合中的回车不展开/不选中，对照组正常回车仍派发", async () => {
    const props = {
      modelValue: "" as string | string[],
      options: [{ label: "Zhejiang", value: "zj" }],
      filterable: true,
    };

    const normal = mount(YdCascader, { props, attachTo: document.body });
    const normalInput = normal.find("input");
    await normalInput.trigger("focus");
    keydown(normalInput.element, "Enter", false); // 展开
    await flushPromises();
    keydown(normalInput.element, "Enter", false); // 选中首项
    await flushPromises();
    const normalUpdates = normal.emitted("update:modelValue");
    normal.unmount();
    expect(normalUpdates?.length).toBeGreaterThan(0);

    const w = mount(YdCascader, { props, attachTo: document.body });
    const input = w.find("input");
    await input.trigger("focus");
    const ev = keydown(input.element, "Enter", true);
    await flushPromises();
    expect(w.emitted("update:modelValue")).toBeUndefined();
    expect(ev.defaultPrevented).toBe(false);
    w.unmount();
  });
});

describe("IME 组合输入 — YdTimePicker", () => {
  test("组合中的回车不关闭面板", async () => {
    const w = mount(YdTimePicker, {
      props: { modelValue: "", format: "HH:mm" },
      attachTo: document.body,
    });
    const input = w.find("input");
    await input.trigger("focus");
    keydown(input.element, "Enter", false); // 展开
    await flushPromises();
    const openedEl = document.querySelector(".yd-time-picker__panel");
    expect(openedEl).not.toBeNull(); // 前提：面板确实打开了

    keydown(input.element, "Enter", true); // 组合中的回车
    await flushPromises();
    expect(document.querySelector(".yd-time-picker__panel")).not.toBeNull();

    keydown(input.element, "Enter", false); // 对照：正常回车应关闭
    await flushPromises();
    expect(document.querySelector(".yd-time-picker__panel")).toBeNull();
    w.unmount();
  });
});
