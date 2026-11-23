/**
 * 面板关闭后的焦点归还。
 *
 * 弹层内容被 `v-if` 卸载时，若焦点正在其中，浏览器把 `document.activeElement`
 * 复位成 `<body>` —— 键盘用户按 Escape 关闭后位置完全丢失。WAI-ARIA 的
 * combobox / dialog 模式要求焦点回到触发器。
 *
 * 实测修复前：date-picker `button → body`、date-range-picker `button → body`、
 * tree-select `div.yd-tree-select__node → body`。
 *
 * 反向约束同样重要：**点击页面别处关闭时不应抢焦点**（用户已把焦点移到目标）。
 * 因此每条用例都带一条「点外部不抢焦点」的对照。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";

async function openPanel(wrapper: ReturnType<typeof mount>) {
  // tree-select 非 filterable 时触发点是 `div[role=combobox]` 而非 input
  const trigger = wrapper.find("input").exists()
    ? wrapper.find("input")
    : wrapper.find("[role='combobox']");
  await trigger.trigger("click");
  await nextTick();
  await nextTick();
}

function pressEscape() {
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
}

describe("focus restore after panel close", () => {
  test("YdDatePicker: 焦点在面板内按 Escape 后归还给触发器", async () => {
    const w = mount(YdDatePicker, { props: { modelValue: "" }, attachTo: document.body });
    await openPanel(w);
    const panel = document.querySelector(".yd-date-picker__panel")!;
    const btn = panel.querySelector("button") as HTMLElement;
    btn.focus();
    expect(panel.contains(document.activeElement)).toBe(true);

    pressEscape();
    await nextTick();
    await nextTick();

    expect(document.querySelector(".yd-date-picker__panel")).toBeNull();
    const trigger = w.find("input").element as HTMLInputElement;
    expect(document.activeElement).toBe(trigger);
    w.unmount();
    document.body.textContent = "";
  });

  test("YdDatePicker: 点击外部关闭时不抢焦点", async () => {
    const w = mount(YdDatePicker, { props: { modelValue: "" }, attachTo: document.body });
    await openPanel(w);
    const outside = document.createElement("button");
    document.body.appendChild(outside);
    outside.focus();
    expect(document.activeElement).toBe(outside);

    document.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await nextTick();
    await nextTick();

    expect(document.querySelector(".yd-date-picker__panel")).toBeNull();
    expect(document.activeElement).toBe(outside);
    w.unmount();
    document.body.textContent = "";
  });

  test("YdDateRangePicker: 焦点在面板内按 Escape 后归还给触发器", async () => {
    const w = mount(YdDateRangePicker, {
      props: { modelValue: ["", ""] },
      attachTo: document.body,
    });
    await openPanel(w);
    const panel = document.querySelector(".yd-date-range__panel")!;
    (panel.querySelector("button") as HTMLElement).focus();
    expect(panel.contains(document.activeElement)).toBe(true);

    pressEscape();
    await nextTick();
    await nextTick();

    expect(document.querySelector(".yd-date-range__panel")).toBeNull();
    expect(document.activeElement).toBe(w.find("input").element);
    w.unmount();
    document.body.textContent = "";
  });

  test("YdTreeSelect: 焦点在树节点上按 Escape 后归还给触发器", async () => {
    const w = mount(YdTreeSelect, {
      props: { modelValue: "", treeData: [{ key: "a", label: "A" }] },
      attachTo: document.body,
    });
    await openPanel(w);
    const panel = document.querySelector(".yd-tree-select__dropdown")!;
    const node = panel.querySelector(".yd-tree-select__node") as HTMLElement;
    node.focus();
    expect(panel.contains(document.activeElement)).toBe(true);

    pressEscape();
    await nextTick();
    await nextTick();

    expect(document.querySelector(".yd-tree-select__dropdown")).toBeNull();
    expect(document.activeElement).toBe(w.find(".yd-tree-select__display").element);
    w.unmount();
    document.body.textContent = "";
  });

  test("YdTreeSelect: 选中叶子节点后焦点归还给触发器", async () => {
    const w = mount(YdTreeSelect, {
      props: { modelValue: "", treeData: [{ key: "a", label: "A" }] },
      attachTo: document.body,
    });
    await openPanel(w);
    const panel = document.querySelector(".yd-tree-select__dropdown")!;
    const node = panel.querySelector(".yd-tree-select__node") as HTMLElement;
    node.focus();

    node.click();
    await nextTick();
    await nextTick();

    expect(document.querySelector(".yd-tree-select__dropdown")).toBeNull();
    expect(document.activeElement).toBe(w.find(".yd-tree-select__display").element);
    w.unmount();
    document.body.textContent = "";
  });
});
