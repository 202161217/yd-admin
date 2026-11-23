/**
 * YdCrudPage layout component tests.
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
  YdCheckbox: { template: "<input type='checkbox' />" },
};

const columns: Column[] = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
];

const data = [
  { id: "1", name: "Alice", age: 25 },
  { id: "2", name: "Bob", age: 30 },
];

function mountCrud(props: Record<string, unknown> = {}) {
  return mount(YdCrudPage, {
    props: { columns, data, ...props },
    global: { stubs },
  });
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdCrudPage", () => {
  test("renders with title slot", () => {
    const wrapper = mount(YdCrudPage, {
      props: { columns, data },
      slots: { "toolbar-left": "<span class='custom-title'>User Management</span>" },
      global: { stubs },
    });
    expect(wrapper.find(".custom-title").text()).toBe("User Management");
  });

  test("renders table area", () => {
    const wrapper = mountCrud();
    expect(wrapper.find(".yd-table-stub").exists()).toBe(true);
  });

  test("search form renders when filters provided", async () => {
    const wrapper = mount(YdCrudPage, {
      props: {
        columns,
        data,
        filters: [{ field: "name", type: "input", label: "Name" }],
      },
      global: { stubs },
    });
    await nextTick();
    expect(wrapper.find(".yd-crud-page__filters").exists()).toBe(true);
  });

  test("add button renders via actions slot", () => {
    const wrapper = mount(YdCrudPage, {
      props: { columns, data },
      slots: { "actions-right": "<button class='add-btn'>Add</button>" },
      global: { stubs },
    });
    expect(wrapper.find(".add-btn").exists()).toBe(true);
  });

  test("toolbar renders with actions", () => {
    const wrapper = mount(YdCrudPage, {
      props: {
        columns,
        data,
        actions: [{ text: "Export", variant: "primary" }],
      },
      global: { stubs },
    });
    expect(wrapper.find(".yd-crud-page__actions").exists()).toBe(true);
  });

  test("action icon reaches YdButton", () => {
    const wrapper = mount(YdCrudPage, {
      props: {
        columns,
        data,
        actions: [{ text: "Export", icon: "download" }],
      },
      global: { stubs },
    });
    const btn = wrapper.findAll("button.yd-btn-stub").find((b) => b.text() === "Export");
    expect(btn?.attributes("icon")).toBe("download");
  });

  test("action variants reach YdButton", () => {
    const wrapper = mount(YdCrudPage, {
      props: {
        columns,
        data,
        actions: [
          { text: "Export", variant: "primary" },
          { text: "Remove", variant: "error" },
          { text: "Sync", variant: "link" },
        ],
      },
      global: { stubs },
    });
    const variants = Object.fromEntries(
      wrapper
        .findAll("button.yd-btn-stub")
        .map((btn) => [btn.text(), btn.attributes("variant")] as const),
    );
    expect(variants).toMatchObject({
      Export: "primary",
      Remove: "error",
      Sync: "link",
      查询: "primary",
      重置: "outline",
    });
  });

  test("pagination renders", () => {
    const wrapper = mountCrud({ total: 50, showPagination: true });
    expect(wrapper.find(".yd-pagination-stub").exists()).toBe(true);
  });

  test("pagination hidden when showPagination is false", () => {
    const wrapper = mountCrud({ showPagination: false });
    expect(wrapper.find(".yd-pagination-stub").exists()).toBe(false);
  });

  test("loading state passes to table", async () => {
    const wrapper = mountCrud({ loading: true });
    await nextTick();
    const table = wrapper.findComponent(".yd-table-stub");
    expect(table.props("loading")).toBe(true);
  });

  test("empty state renders table with empty data", () => {
    const wrapper = mountCrud({ data: [] });
    expect(wrapper.find(".yd-table-stub").exists()).toBe(true);
  });

  test("slot for custom content replaces table", () => {
    const wrapper = mount(YdCrudPage, {
      props: { columns, data },
      slots: { table: "<div class='custom-table'>Custom</div>" },
      global: { stubs },
    });
    expect(wrapper.find(".custom-table").exists()).toBe(true);
    expect(wrapper.find(".yd-table-stub").exists()).toBe(false);
  });

  test("query and reset buttons emit events", async () => {
    const wrapper = mountCrud({ showQueryButton: true, showResetButton: true, queryDebounceMs: 0 });
    const buttons = wrapper.findAll(".yd-btn-stub");
    const queryBtn = buttons.find((b) => b.text() === "查询");
    const resetBtn = buttons.find((b) => b.text() === "重置");
    expect(queryBtn).toBeDefined();
    expect(resetBtn).toBeDefined();
    await queryBtn!.trigger("click");
    expect(wrapper.emitted("query")).toBeTruthy();
    await resetBtn!.trigger("click");
    expect(wrapper.emitted("reset")).toBeTruthy();
  });

  test("columns and data passed to table stub", async () => {
    const wrapper = mountCrud();
    await nextTick();
    const table = wrapper.findComponent(".yd-table-stub");
    expect(table.props("columns")).toEqual(columns);
    expect(table.props("data")).toEqual(data);
  });
});
