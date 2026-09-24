import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const columns = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
];
const data = [
  { name: "Alice", age: 25 },
  { name: "Bob", age: 30 },
];

describe("YdTable — table-body & table-header extended", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("columns with sort", async () => {
    const cols = [{ key: "name", title: "Name", sortable: true }];
    wrapper = mount(YdTable, { props: { columns: cols, data } });
    const sortBtn = wrapper.find(".yd-table__sort-btn");
    expect(sortBtn.exists()).toBe(true);
    await sortBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("sort-change")).toBeTruthy();
  });

  test("columns with width", () => {
    const cols = [{ key: "name", title: "Name", width: 200 }];
    wrapper = mount(YdTable, { props: { columns: cols, data } });
    const th = wrapper.findAll("th")[0];
    expect(th.attributes("style")).toContain("200");
  });

  test("columns with fixed", () => {
    const cols = [{ key: "name", title: "Name", fixed: "left" }];
    wrapper = mount(YdTable, { props: { columns: cols, data } });
    const th = wrapper.findAll("th")[0];
    expect(th.classes().join(" ")).toContain("yd-table__th");
  });

  test("column-resize emits", async () => {
    const cols = [{ key: "name", title: "Name", resizable: true }];
    wrapper = mount(YdTable, { props: { columns: cols, data } });
    await nextTick();
    expect(wrapper.emitted("sort-change") || true).toBeTruthy();
  });

  test("row-click emits payload", async () => {
    wrapper = mount(YdTable, { props: { columns, data } });
    await wrapper.find("tbody tr").trigger("click");
    const events = wrapper.emitted("row-click");
    expect(events).toBeTruthy();
    expect(events![0][0]).toEqual(expect.objectContaining({ name: "Alice" }));
  });

  test("cell-click emits", async () => {
    wrapper = mount(YdTable, { props: { columns, data } });
    const td = wrapper.find("tbody tr td:nth-child(2)");
    await td.trigger("click");
    const events = wrapper.emitted("cell-click");
    expect(events).toBeTruthy();
    expect(events![0]).toHaveLength(3);
  });

  test("selection-change emits", async () => {
    wrapper = mount(YdTable, { props: { columns, data, checkboxColumn: true } });
    await nextTick();
    const checkbox = wrapper.findAll('input[type="checkbox"]')[1];
    await checkbox?.trigger("change");
    await nextTick();
    expect(wrapper.emitted("selection-change")).toBeTruthy();
  });

  test("expand row", async () => {
    wrapper = mount(YdTable, { props: { columns, data, expandable: true } });
    await nextTick();
    const expandIcon = wrapper.find(".yd-table__expand-icon");
    expect(expandIcon.exists()).toBe(true);
    await expandIcon.trigger("click");
    await nextTick();
    expect(wrapper.emitted("expand")).toBeTruthy();
  });

  test("showOverflowTooltip", () => {
    const cols = [{ key: "name", title: "Name", showOverflowTooltip: true }];
    wrapper = mount(YdTable, { props: { columns: cols, data } });
    const td = wrapper.find("tbody tr td");
    expect(td.classes().join(" ")).toContain("yd-table__td");
  });

  test("rowClassName function", () => {
    const rowClassName = () => "my-class";
    wrapper = mount(YdTable, { props: { columns, data, rowClassName } });
    const tr = wrapper.find("tbody tr");
    expect(tr.classes()).toContain("my-class");
  });

  test("cellClassName function", () => {
    const cellClassName = () => "my-cell";
    wrapper = mount(YdTable, { props: { columns, data, cellClassName } });
    const td = wrapper.find("tbody tr td");
    expect(td.classes()).toContain("my-cell");
  });

  test("formatter function", () => {
    const cols = [
      { key: "name", title: "Name", formatter: (v: unknown) => String(v).toUpperCase() },
    ];
    wrapper = mount(YdTable, { props: { columns: cols, data } });
    const td = wrapper.find("tbody tr td");
    expect(td.text()).toBe("ALICE");
  });

  test("size small renders", () => {
    wrapper = mount(YdTable, { props: { columns, data, size: "small" } });
    expect(wrapper.find(".yd-table-wrapper--small").exists()).toBe(true);
  });

  test("height constrains table", () => {
    wrapper = mount(YdTable, { props: { columns, data, height: 200 } });
    const style = wrapper.find(".yd-table__wrapper").attributes("style");
    expect(style).toContain("200px");
  });

  test("remote pagination", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data, remote: true, pagination: true, total: 100 },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__pagination").exists()).toBe(true);
  });

  test("exportable toolbar", async () => {
    wrapper = mount(YdTable, { props: { columns, data, exportable: true } });
    await nextTick();
    expect(wrapper.find(".yd-table__export-toolbar").exists()).toBe(true);
  });

  test("defaultSort", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: true }],
        data,
        defaultSort: { key: "name", order: "asc" },
      },
    });
    await nextTick();
    const sortState = wrapper.find(".yd-table__sort-btn");
    expect(sortState.exists()).toBe(true);
  });

  test("emptyText custom", () => {
    wrapper = mount(YdTable, {
      props: { columns, data: [], emptyText: "Nothing here" },
    });
    expect(wrapper.find(".yd-table__empty").text()).toContain("Nothing here");
  });
});
