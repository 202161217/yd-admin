/**
 * YdTransfer select-all indeterminate (half-state) tests.
 *
 * 全选框与同族（table-header / tree-select / tree-node）一样必须实现半选通道。
 * YdCheckbox 是自绘视觉：原生 input 不绑定 DOM .indeterminate 属性，可靠观测面是
 * ① aria-checked="mixed"（checkbox.vue 第 11 行，非半选时属性不存在）
 * ② .yd-checkbox__indeterminate 半线 span（第 30 行）
 * ③ .yd-checkbox__box--indeterminate 修饰类（第 115 行）。
 * 选中视觉是图标 span（第 16 行 v-if="modelValue && !indeterminate"），非 DOM checked 属性。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTransfer from "../src/components/base/transfer/transfer.vue";
import type { TransferOption } from "../src/components/base/transfer/transfer.types";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdTransfer select-all indeterminate", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  const data: TransferOption[] = [
    { label: "Apple", value: "a" },
    { label: "Banana", value: "b" },
    { label: "Cherry", value: "c" },
    { label: "Date", value: "d", disabled: true },
  ];

  /** 面板头（全选框所在），限定作用域避免与条目内每行的 YdCheckbox 混淆。 */
  const header = (panelIndex: number) =>
    wrapper.findAll(".yd-transfer__panel")[panelIndex].find(".yd-transfer__panel-header");

  const selectAllInput = (panelIndex: number) => header(panelIndex)!.find("input[type=checkbox]");

  test("partial source selection: aria-checked mixed + indeterminate span, no check icon", async () => {
    wrapper = mount(YdTransfer, { props: { data } });
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item");
    await sourceItems[0].trigger("click");
    await nextTick();

    const input = selectAllInput(0);
    expect(input.element).toBeTruthy();
    expect(input.attributes("aria-checked")).toBe("mixed");
    const box = header(0)!.find(".yd-checkbox__box");
    expect(box.classes()).toContain("yd-checkbox__box--indeterminate");
    expect(box.find(".yd-checkbox__indeterminate").exists()).toBe(true);
    expect(box.find(".yd-checkbox__icon").exists()).toBe(false);
  });

  test("no selection: both select-alls are neither mixed nor indeterminate", () => {
    wrapper = mount(YdTransfer, { props: { data } });
    for (const i of [0, 1]) {
      const input = selectAllInput(i);
      expect(input.attributes("aria-checked")).toBeUndefined();
      expect(header(i)!.find(".yd-checkbox__indeterminate").exists()).toBe(false);
      expect(header(i)!.find(".yd-checkbox__box--indeterminate").exists()).toBe(false);
    }
  });

  test("all non-disabled selected: full check, disabled excluded from basis", async () => {
    wrapper = mount(YdTransfer, { props: { data } });
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item");
    for (const i of [0, 1, 2]) {
      await sourceItems[i].trigger("click");
    }
    await nextTick();

    const input = selectAllInput(0);
    expect(input.attributes("aria-checked")).toBeUndefined();
    const box = header(0)!.find(".yd-checkbox__box");
    expect(box.classes()).not.toContain("yd-checkbox__box--indeterminate");
    expect(box.find(".yd-checkbox__icon").exists()).toBe(true);
  });

  test("partial target selection: target mixed, source unaffected", async () => {
    wrapper = mount(YdTransfer, { props: { data, modelValue: ["a", "b", "c"] } });
    const targetItems = wrapper.findAll(".yd-transfer__panel")[1].findAll(".yd-transfer__item");
    await targetItems[0].trigger("click");
    await nextTick();

    expect(selectAllInput(1).attributes("aria-checked")).toBe("mixed");
    expect(selectAllInput(0).attributes("aria-checked")).toBeUndefined();
  });

  test("toggle from indeterminate state selects all non-disabled options", async () => {
    wrapper = mount(YdTransfer, { props: { data } });
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item");
    await sourceItems[0].trigger("click");
    await nextTick();

    const input = selectAllInput(0);
    await input.setValue(true);
    await nextTick();

    expect(wrapper.findAll(".yd-transfer__item--selected").length).toBe(3);
    expect(input.attributes("aria-checked")).toBeUndefined();
    expect(input.element.checked).toBe(true);
    expect(header(0)!.find(".yd-checkbox__indeterminate").exists()).toBe(false);
  });

  test("two panels render with clickable select-alls (positive contrast)", async () => {
    wrapper = mount(YdTransfer, { props: { data } });
    expect(wrapper.findAll(".yd-transfer__panel").length).toBe(2);
    const input = selectAllInput(0);
    expect(input.exists()).toBe(true);
    await input.setValue(true);
    await nextTick();
    expect(wrapper.findAll(".yd-transfer__item--selected").length).toBe(3);
  });
});
