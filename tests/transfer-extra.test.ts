/**
 * YdTransfer 补充测试 — 覆盖 select/toggle/selectAll、move 系列、
 * 搜索（含 filterMethod）、clear、键盘导航（Arrow/Enter/Home/End）、
 * loading、disabled、searchable、size 解析等分支。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTransfer from "../src/components/base/transfer/transfer.vue";

afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
});

const data = [
  { value: "a", label: "Apple" },
  { value: "b", label: "Banana" },
  { value: "c", label: "Cherry", disabled: true },
  { value: "d", label: "Date" },
];

const stubs = {
  YdCheckbox: {
    props: ["modelValue", "disabled"],
    emits: ["change"],
    template:
      "<input type='checkbox' class='yd-cb-stub' :checked='modelValue' :disabled='disabled' @change='$emit(\"change\", $event.target.checked)' />",
  },
  YdButton: { template: "<button class='yd-btn-stub'><slot /></button>" },
  YdIcon: true,
  YdEmpty: { props: ["description"], template: "<div class='yd-empty-stub' />" },
};

function mountT(props: Record<string, unknown> = {}) {
  return mount(YdTransfer, {
    props: { data, ...props },
    global: { stubs },
    attachTo: document.body,
  });
}

describe("YdTransfer (extra)", () => {
  test("toggling an item emits select-change", async () => {
    const wrapper = mountT();
    await nextTick();
    const item = wrapper.find(".yd-transfer__item");
    await item.trigger("click");
    expect(wrapper.emitted("select-change")![0]).toEqual([{ panel: "source", selected: ["a"] }]);
  });

  test("select-all source moves to target on move button", async () => {
    const wrapper = mountT();
    await nextTick();
    const headerCb = wrapper.findAll(".yd-transfer__panel")[0].find("input.yd-cb-stub");
    await headerCb.setValue(true);
    await nextTick();
    // move button (first action button)
    const moveBtn = wrapper.findAll(".yd-btn-stub")[0];
    await moveBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([["a", "b", "d"]]);
  });

  test("moveAllToTarget transfers all movable items", async () => {
    const wrapper = mountT();
    await nextTick();
    // third action button is moveAllToTarget
    const moveAllBtn = wrapper.findAll(".yd-btn-stub")[2];
    await moveAllBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([["a", "b", "d"]]);
  });

  test("moveToSource removes selected target item", async () => {
    const wrapper = mountT({ modelValue: ["a", "b"] });
    await nextTick();
    const targetItem = wrapper.findAll(".yd-transfer__panel")[1].find(".yd-transfer__item");
    await targetItem.trigger("click");
    await nextTick();
    const moveSourceBtn = wrapper.findAll(".yd-btn-stub")[1];
    await moveSourceBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([["b"]]);
  });

  test("moveAllToSource clears all target items", async () => {
    const wrapper = mountT({ modelValue: ["a", "b"] });
    await nextTick();
    const moveAllSourceBtn = wrapper.findAll(".yd-btn-stub")[3];
    await moveAllSourceBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([[]]);
  });

  test("search filters source options", async () => {
    vi.useFakeTimers();
    const wrapper = mountT();
    await nextTick();
    const input = wrapper.find(".yd-transfer__search-input");
    await input.setValue("app");
    vi.advanceTimersByTime(300);
    await nextTick();
    const items = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item");
    expect(items.length).toBe(1);
    // clear search
    const clearBtn = wrapper.findAll(".yd-transfer__search-clear")[0];
    await clearBtn.trigger("click");
    await nextTick();
    expect(wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item").length).toBe(4);
  });

  test("custom filterMethod is used when provided", async () => {
    vi.useFakeTimers();
    const wrapper = mountT({
      filterMethod: (q: string, o: any) => o.value.includes(q),
    });
    await nextTick();
    const input = wrapper.find(".yd-transfer__search-input");
    await input.setValue("b");
    vi.advanceTimersByTime(300);
    await nextTick();
    const items = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item");
    expect(items.length).toBe(1);
  });

  test("keyboard navigation triggers selection via Enter", async () => {
    const wrapper = mountT();
    await nextTick();
    const body = wrapper.findAll(".yd-transfer__panel")[0].find(".yd-transfer__panel-body");
    await body.trigger("keydown", { key: "ArrowDown" });
    await body.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(wrapper.emitted("select-change")).toBeTruthy();
  });

  test("keyboard Home/End set focused index without error", async () => {
    const wrapper = mountT();
    await nextTick();
    const body = wrapper.findAll(".yd-transfer__panel")[0].find(".yd-transfer__panel-body");
    await body.trigger("keydown", { key: "Home" });
    await body.trigger("keydown", { key: "End" });
    await nextTick();
    expect(wrapper.findAll(".yd-transfer__item").length).toBe(4);
  });

  test("disabled transfer does not toggle or move", async () => {
    const wrapper = mountT({ disabled: true });
    await nextTick();
    const item = wrapper.find(".yd-transfer__item");
    await item.trigger("click");
    await nextTick();
    expect(wrapper.emitted("select-change")).toBeFalsy();
  });

  test("loading state renders loading indicator", () => {
    const wrapper = mountT({ loading: true });
    expect(wrapper.find(".yd-transfer__loading").exists()).toBe(true);
  });

  test("no options renders empty state", () => {
    const wrapper = mountT({ data: [] });
    expect(wrapper.find(".yd-empty-stub").exists()).toBe(true);
  });

  test("size prop resolves to size class", () => {
    const wrapper = mountT({ size: "large" });
    expect(wrapper.find(".yd-transfer").classes()).toContain("yd-transfer__--large");
  });
});
