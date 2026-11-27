/**
 * `YdTransfer` 行内复选框的一次点击只切换一次选中态。
 *
 * 缺陷形态（第一百六十六轮）：行 div 绑 `@click`、内层 `YdCheckbox` 绑 `@change`，
 * 两者都调 `toggleSelect`。`YdCheckbox` 的根是 `<label>`，点它内部的方框或文字时
 * 浏览器会**转发**一次 click 给原生 input（label 的激活行为），于是产生三条切换路径：
 *   ① 原始 click 冒泡到行
 *   ② 转发出去的 click 再冒泡到行
 *   ③ input 的原生 `change`
 * 真机实测一次点击发出 **3 次** `select-change`（选中 → 取消 → 选中）。
 *
 * why 必须用完整事件序列模拟：happy-dom 的 `el.click()` 只派发 click、**不派发 change**；
 * `trigger("click")` 更是合成事件。两者都无法复现缺陷 —— 既有 5 个 transfer 测试文件
 * 全部点 `.yd-transfer__item`（行 div），从没点过复选框本身，因此结构上撞不上。
 *
 * 真机对照见 `scripts/browser-verify-transfer-click.mjs`（10 项断言，用 CDP
 * `Input.dispatchMouseEvent` 发真实鼠标事件）。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTransfer from "../src/components/base/transfer/transfer.vue";

const DATA = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta" },
  { value: "c", label: "Gamma" },
];

function mountTransfer() {
  return mount(YdTransfer, {
    props: { data: DATA, modelValue: [] },
    attachTo: document.body,
  });
}

/**
 * 复刻真实浏览器点击 `<label>` 内部元素时的完整事件序列。
 *
 * 只派发「用户实际点到的那个元素」上的 click，其余链路交给 DOM 自己的行为：
 * label 的激活行为会把 click **转发**给关联的原生 input，input 再自行派发 `change`。
 * happy-dom 已实现这条链（实测 `label.click → input.click → change`），
 * 因此这里不要手动补 input 的 click/change —— 手动补会让一次点击变成两次切换，
 * 测出来的就不是真实缺陷。
 */
function realLabelClick(target: HTMLElement) {
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
}

function toggleCount(wrapper: ReturnType<typeof mountTransfer>): number {
  return (wrapper.emitted("select-change") ?? []).length;
}

function firstRow(wrapper: ReturnType<typeof mountTransfer>) {
  return wrapper.findAll(".yd-transfer__panel")[0]!.findAll(".yd-transfer__item")[0]!;
}

describe("transfer — 行内复选框点击只切换一次", () => {
  test("点复选框方框：一次点击只产生一次 select-change", async () => {
    const wrapper = mountTransfer();
    const box = firstRow(wrapper).find(".yd-checkbox__box");
    expect(box.exists()).toBe(true);

    realLabelClick(box.element as HTMLElement);
    await nextTick();
    await nextTick();

    // 缺陷版这里是 3（选中 → 取消 → 选中）
    expect(toggleCount(wrapper)).toBe(1);
    const payloads = wrapper.emitted("select-change")!;
    expect(payloads[0]).toEqual([{ panel: "source", selected: ["a"] }]);
    wrapper.unmount();
  });

  test("点复选框文字 label：一次点击只产生一次 select-change", async () => {
    const wrapper = mountTransfer();
    const label = firstRow(wrapper).find(".yd-checkbox__label");
    expect(label.exists()).toBe(true);

    realLabelClick(label.element as HTMLElement);
    await nextTick();
    await nextTick();

    expect(toggleCount(wrapper)).toBe(1);
    wrapper.unmount();
  });

  test("正向对照：点行空白处仍恰好切换一次", async () => {
    const wrapper = mountTransfer();
    await firstRow(wrapper).trigger("click");
    await nextTick();
    await nextTick();

    expect(toggleCount(wrapper)).toBe(1);
    wrapper.unmount();
  });

  test("正向对照：行进入选中态（净效果不是零）", async () => {
    const wrapper = mountTransfer();
    const box = firstRow(wrapper).find(".yd-checkbox__box");

    realLabelClick(box.element as HTMLElement);
    await nextTick();
    await nextTick();

    expect(firstRow(wrapper).classes()).toContain("yd-transfer__item--selected");
    wrapper.unmount();
  });

  test("target 侧同源：点目标列复选框也只切换一次", async () => {
    const wrapper = mount(YdTransfer, {
      props: { data: DATA, modelValue: ["a"] },
      attachTo: document.body,
    });
    const targetRow = wrapper.findAll(".yd-transfer__panel")[1]!.findAll(".yd-transfer__item")[0]!;
    const box = targetRow.find(".yd-checkbox__box");
    expect(box.exists()).toBe(true);

    realLabelClick(box.element as HTMLElement);
    await nextTick();
    await nextTick();

    expect(toggleCount(wrapper)).toBe(1);
    expect(wrapper.emitted("select-change")![0]).toEqual([{ panel: "target", selected: ["a"] }]);
    wrapper.unmount();
  });
});

describe("transfer — 键盘可达性", () => {
  test("列表容器有 tabindex=0（可被 Tab 聚焦）", () => {
    const wrapper = mountTransfer();
    const body = wrapper.findAll(".yd-transfer__panel-body");
    expect(body.length).toBe(2);
    for (const el of body) expect(el.attributes("tabindex")).toBe("0");
    wrapper.unmount();
  });

  test("行有 tabindex=-1（可被程序化 focus，但不在 Tab 序列里）", () => {
    const wrapper = mountTransfer();
    const rows = wrapper.findAll(".yd-transfer__item");
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.attributes("tabindex")).toBe("-1");
    wrapper.unmount();
  });

  test("disabled 时容器退出 Tab 序列（tabindex=-1）", () => {
    const wrapper = mount(YdTransfer, {
      props: { data: DATA, modelValue: [], disabled: true },
      attachTo: document.body,
    });
    for (const el of wrapper.findAll(".yd-transfer__panel-body"))
      expect(el.attributes("tabindex")).toBe("-1");
    wrapper.unmount();
  });

  test("ArrowDown 后 document.activeElement 落在列表行上", async () => {
    const wrapper = mountTransfer();
    const panelBody = wrapper.findAll(".yd-transfer__panel-body")[0]!;
    (panelBody.element as HTMLElement).focus();

    await panelBody.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await nextTick();

    const active = document.activeElement as HTMLElement | null;
    expect(active?.classList.contains("yd-transfer__item")).toBe(true);
    // ⚠️ happy-dom 的 `.focus()` 对**没有 tabindex 的元素也生效**（真实浏览器只聚焦
    // 可聚焦元素），因此上面那条断言在缺陷代码上同样是绿的。真正区分修复与否的是
    // 「行是否声明了 tabindex」—— 真实浏览器里没有它，`element.focus()` 是空操作。
    expect(active?.getAttribute("tabindex")).toBe("-1");
    wrapper.unmount();
  });
});
