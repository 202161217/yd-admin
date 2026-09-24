/**
 * YdCrudPage 补充测试 — 覆盖 filter toggle/change、collapse toggle、
 * action 的 show/disabled 分支、filterControlStyle 宽度分支。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdCrudPage from "../src/components/layout/crud-page/crud-page.vue";
import type { Column } from "../src/components/data-display/table/types";

const stubs = {
  YdButton: { template: "<button class='yd-btn-stub'><slot /></button>" },
  YdIcon: true,
  YdTable: {
    props: ["columns", "data", "loading"],
    template: "<div class='yd-table-stub'><slot /></div>",
  },
  YdPagination: {
    props: ["currentPage", "pageSize", "total"],
    template: "<div class='yd-pagination-stub' />",
  },
  YdCheckbox: {
    props: ["modelValue", "size", "hideBox"],
    emits: ["update:modelValue"],
    template:
      "<input type='checkbox' class='yd-checkbox-stub' :checked='modelValue' @change='$emit(\"update:modelValue\", $event.target.checked)' />",
  },
  YdInput: {
    props: ["modelValue"],
    emits: ["update:modelValue"],
    template:
      "<input class='yd-input-stub' :value='modelValue' @input='$emit(\"update:modelValue\", $event.target.value)' />",
  },
};

const columns: Column[] = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
];

function mountCrud(props: Record<string, unknown> = {}) {
  return mount(YdCrudPage, {
    props: { columns, data: [], ...props },
    global: { stubs },
    attachTo: document.body,
  });
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdCrudPage (extra)", () => {
  test("toggling a filter checkbox emits filter-toggle and updates enabledFilters", async () => {
    const wrapper = mountCrud({
      filters: [{ field: "name", type: "input", label: "Name", showCheckbox: true }],
    });
    await nextTick();
    const checkbox = wrapper.find(".yd-checkbox-stub");
    expect(checkbox.exists()).toBe(true);
    await checkbox.setValue(false);
    await nextTick();
    expect(wrapper.emitted("filter-toggle")![0][0]).toEqual({
      field: "name",
      enabled: false,
    });
  });

  test("changing a filter input emits filter-change", async () => {
    const wrapper = mountCrud({
      filters: [{ field: "name", type: "input", label: "Name" }],
    });
    await nextTick();
    const input = wrapper.find(".yd-input-stub");
    expect(input.exists()).toBe(true);
    await input.setValue("Alice");
    await nextTick();
    expect(wrapper.emitted("filter-change")![0][0]).toEqual({ field: "name", value: "Alice" });
  });

  test("collapse toggle button toggles filters visibility and emits update:filtersCollapsed", async () => {
    const wrapper = mountCrud({
      filters: [{ field: "name", type: "input", label: "Name" }],
    });
    await nextTick();
    expect(wrapper.find(".yd-crud-page__filters").exists()).toBe(true);
    const toggleBtn = wrapper.find('[aria-label="Hide filters"]');
    await toggleBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:filtersCollapsed")![0]).toEqual([true]);
    expect(wrapper.find(".yd-crud-page__filters").exists()).toBe(false);
  });

  test("action with show function controls visibility", async () => {
    const wrapper = mountCrud({
      actions: [
        { text: "Visible", show: () => true },
        { text: "Hidden", show: () => false },
        { text: "Static", show: true },
        { text: "StaticHidden", show: false },
      ],
    });
    await nextTick();
    const texts = wrapper.findAll(".yd-btn-stub").map((b) => b.text());
    expect(texts).toContain("Visible");
    expect(texts).toContain("Static");
    expect(texts).not.toContain("Hidden");
    expect(texts).not.toContain("StaticHidden");
  });

  test("action with disabled function/boolean controls disabled state", async () => {
    const wrapper = mountCrud({
      actions: [
        { text: "DisabledFn", disabled: () => true },
        { text: "EnabledFn", disabled: () => false },
        { text: "DisabledBool", disabled: true },
        { text: "EnabledBool", disabled: false },
      ],
    });
    await nextTick();
    const buttons = wrapper.findAll(".yd-btn-stub");
    const byText = (t: string) => buttons.find((b) => b.text() === t)!;
    expect(byText("DisabledFn").attributes("disabled")).toBeDefined();
    expect(byText("EnabledFn").attributes("disabled")).toBeUndefined();
    expect(byText("DisabledBool").attributes("disabled")).toBeDefined();
    expect(byText("EnabledBool").attributes("disabled")).toBeUndefined();
  });

  test("filter with string width applies minWidth/width style", async () => {
    const wrapper = mountCrud({
      filters: [{ field: "name", type: "input", label: "Name", width: "320px" }],
    });
    await nextTick();
    const control = wrapper.find(".yd-crud-page__filter-control");
    expect(control.exists()).toBe(true);
    expect(control.attributes("style")).toContain("320px");
  });

  test("filter with numeric width applies px style", async () => {
    const wrapper = mountCrud({
      filters: [{ field: "name", type: "input", label: "Name", width: 150 }],
    });
    await nextTick();
    const control = wrapper.find(".yd-crud-page__filter-control");
    expect(control.attributes("style")).toContain("150px");
  });
});
