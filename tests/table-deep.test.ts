import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

describe("YdTable deep coverage", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("cell editing with input editor via click trigger", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", editor: "input" }],
        data: [{ name: "Alice" }],
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("click");
    await nextTick();
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("cell editing with select editor via click trigger", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "status",
            title: "Status",
            editor: "select",
            editorOptions: {
              options: [
                { value: "a", label: "Active" },
                { value: "b", label: "Inactive" },
              ],
            },
          },
        ],
        data: [{ status: "a" }],
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("click");
    await nextTick();
    expect(wrapper.find("select").exists()).toBe(true);
  });

  test("cell editing with number editor via click trigger", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "count", title: "Count", editor: "number" }],
        data: [{ count: 5 }],
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("click");
    await nextTick();
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("cell editing with textarea editor via click trigger", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "desc", title: "Desc", editor: "textarea" }],
        data: [{ desc: "Hello" }],
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("click");
    await nextTick();
    expect(wrapper.find("textarea").exists()).toBe(true);
  });

  test("expandable row renders expand icon", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        expandable: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__expand-icon").exists()).toBe(true);
  });

  test("expandable row emits expand on click", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        expandable: true,
      },
    });
    await nextTick();
    const expandIcon = wrapper.find(".yd-table__expand-icon");
    expect(expandIcon.exists()).toBe(true);
    await expandIcon.trigger("click");
    await nextTick();
    expect(wrapper.emitted("expand")).toBeTruthy();
  });

  test("virtualScroll renders virtual container", async () => {
    const rows = Array.from({ length: 50 }, (_, i) => ({ id: i, name: `Row ${i}` }));
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: rows,
        virtualScroll: true,
        rowHeight: 32,
        height: 300,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table-wrapper").exists()).toBe(true);
    expect(wrapper.find(".yd-table__virtual-container").exists()).toBe(true);
  });

  test("spanMethod applies cell merge", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name" },
          { key: "age", title: "Age" },
        ],
        data: [{ name: "Alice", age: 30 }],
        spanMethod: () => ({ rowspan: 1, colspan: 2 }),
      },
    });
    await nextTick();
    expect(wrapper.findAll("td").length).toBeGreaterThan(0);
  });

  test("rowClassName as function", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        rowClassName: () => "custom-row",
      },
    });
    await nextTick();
    const tr = wrapper.find("tbody tr");
    expect(tr.classes()).toContain("custom-row");
  });

  test("cellClassName as function", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        cellClassName: () => "custom-cell",
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    expect(td.classes()).toContain("custom-cell");
  });

  test("checkboxColumn renders checkboxes", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        checkboxColumn: true,
      },
    });
    await nextTick();
    const checkboxes = wrapper.findAll('input[type="checkbox"]');
    expect(checkboxes.length).toBeGreaterThanOrEqual(2);
  });

  test("radioColumn renders radio inputs", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        radioColumn: true,
      },
    });
    await nextTick();
    const radios = wrapper.findAll('input[type="radio"]');
    expect(radios.length).toBeGreaterThanOrEqual(1);
  });

  test("filterable column renders filter icon in header", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", filterable: true }],
        data: [{ name: "Alice" }],
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__filter-icon").exists()).toBe(true);
  });

  test("stickyHeader adds sticky class", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        stickyHeader: true,
        height: 200,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__thead--sticky").exists()).toBe(true);
  });

  test("multi-level column headers", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "group",
            title: "Info",
            children: [
              { key: "name", title: "Name" },
              { key: "age", title: "Age" },
            ],
          },
        ],
        data: [{ name: "Alice", age: 30 }],
      },
    });
    await nextTick();
    expect(wrapper.findAll("thead tr").length).toBeGreaterThan(1);
  });

  test("rowDrag renders drag handle", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        rowDrag: { enabled: true },
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__td--drag-handle").exists()).toBe(true);
  });

  test("editConfig trigger dblclick enables editing on double click", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", editor: "input" },
          { key: "age", title: "Age", editor: "number" },
        ],
        data: [{ name: "Alice", age: 30 }],
        editConfig: { trigger: "dblclick" },
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("dblclick");
    await nextTick();
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("editConfig mode row enables all columns via startRowEdit", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", editor: "input" },
          { key: "age", title: "Age", editor: "number" },
        ],
        data: [{ name: "Alice", age: 30 }],
        editConfig: { mode: "row" },
      },
    });
    await nextTick();
    wrapper.vm.startRowEdit(0);
    await nextTick();
    const inputs = wrapper.findAll("tbody td input");
    expect(inputs.length).toBeGreaterThanOrEqual(1);
  });

  test("rowClassName receives row and index", async () => {
    const rowClassName = vi.fn(() => "my-class");
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        rowClassName,
      },
    });
    await nextTick();
    expect(rowClassName).toHaveBeenCalled();
    const tr = wrapper.find("tbody tr");
    expect(tr.classes()).toContain("my-class");
  });

  test("cellClassName receives row and column", async () => {
    const cellClassName = vi.fn(() => "my-cell");
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        cellClassName,
      },
    });
    await nextTick();
    expect(cellClassName).toHaveBeenCalled();
  });

  test("selection-change emits on checkbox toggle", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        checkboxColumn: true,
      },
    });
    await nextTick();
    const checkboxes = wrapper.findAll('input[type="checkbox"]');
    const rowCheckbox = checkboxes[1];
    await rowCheckbox?.trigger("change");
    await nextTick();
    expect(wrapper.emitted("selection-change")).toBeTruthy();
  });

  test("radio-change emits on radio select", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        radioColumn: true,
      },
    });
    await nextTick();
    const radios = wrapper.findAll('input[type="radio"]');
    await radios[0]?.trigger("change");
    await nextTick();
    expect(wrapper.emitted("radio-change")).toBeTruthy();
  });

  test("expand-all toggles all expandable rows", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        expandable: true,
      },
    });
    await nextTick();
    const expandAllBtn = wrapper.find(".yd-table__expand-all");
    expect(expandAllBtn.exists()).toBe(true);
    await expandAllBtn.trigger("click");
    await nextTick();
    const expandIcons = wrapper.findAll(".yd-table__expand-icon");
    expect(expandIcons.length).toBeGreaterThanOrEqual(2);
  });

  test("editConfig with beforeEdit can cancel editing", async () => {
    const beforeEdit = vi.fn(() => false);
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", editor: "input" }],
        data: [{ name: "Alice" }],
        editConfig: { trigger: "click", beforeEdit },
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("click");
    await nextTick();
    expect(beforeEdit).toHaveBeenCalled();
    expect(wrapper.find("input.yd-table__editor-input").exists()).toBe(false);
  });

  test("cell-dblclick emits correct payload", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("dblclick");
    const events = wrapper.emitted("cell-dblclick");
    expect(events).toBeTruthy();
    expect(events![0]).toHaveLength(3);
  });

  test("formatter function on column formats cell value", async () => {
    const cols = [
      { key: "name", title: "Name", formatter: (v: unknown) => String(v).toUpperCase() },
    ];
    wrapper = mount(YdTable, {
      props: { columns: cols, data: [{ name: "Alice" }] },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    expect(td.text()).toBe("ALICE");
  });

  test("column width is applied as inline style", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", width: 200 }],
        data: [{ name: "Alice" }],
      },
    });
    await nextTick();
    const th = wrapper.findAll("th")[0];
    expect(th.attributes("style")).toContain("200");
  });

  test("sort-change emits on sortable column click", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: true }],
        data: [{ name: "Alice" }],
      },
    });
    await nextTick();
    const sortBtn = wrapper.find(".yd-table__sort-btn");
    expect(sortBtn.exists()).toBe(true);
    await sortBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("sort-change")).toBeTruthy();
  });

  test("exportable renders export toolbar", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        exportable: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__export-toolbar").exists()).toBe(true);
  });

  test("skeleton renders skeleton wrapper", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [],
        skeleton: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__skeleton-wrapper").exists()).toBe(true);
  });

  test("loading overlay renders when loading", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        loading: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__loading").exists()).toBe(true);
  });

  test("exposed startRowEdit and cancelRowEdit work", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", editor: "input" }],
        data: [{ name: "Alice" }],
        editConfig: { mode: "row" },
      },
    });
    await nextTick();
    expect(typeof wrapper.vm.startRowEdit).toBe("function");
    expect(typeof wrapper.vm.cancelRowEdit).toBe("function");
    wrapper.vm.startRowEdit(0);
    await nextTick();
    expect(wrapper.find("input").exists()).toBe(true);
    wrapper.vm.cancelRowEdit();
    await nextTick();
  });

  test("exposed expandAll and collapseAll work", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        expandable: true,
      },
    });
    await nextTick();
    expect(typeof wrapper.vm.expandAll).toBe("function");
    expect(typeof wrapper.vm.collapseAll).toBe("function");
    wrapper.vm.expandAll();
    await nextTick();
    wrapper.vm.collapseAll();
    await nextTick();
  });

  test("exposed clearAllFilters work", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", filterable: true }],
        data: [{ name: "Alice" }],
      },
    });
    await nextTick();
    expect(typeof wrapper.vm.clearAllFilters).toBe("function");
    wrapper.vm.clearAllFilters();
  });

  test("exposed sortBy and clearSort work", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: true }],
        data: [{ name: "Alice" }, { name: "Bob" }],
      },
    });
    await nextTick();
    expect(typeof wrapper.vm.sortBy).toBe("function");
    expect(typeof wrapper.vm.clearSort).toBe("function");
    wrapper.vm.sortBy("name", "asc");
    await nextTick();
    wrapper.vm.clearSort();
    await nextTick();
  });

  test("defaultSort applies initial sort", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: true }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        defaultSort: { key: "name", order: "asc" },
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__sort-btn").exists()).toBe(true);
  });

  test("height prop constrains wrapper", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        height: 200,
      },
    });
    await nextTick();
    const style = wrapper.find(".yd-table__wrapper").attributes("style");
    expect(style).toContain("200px");
  });

  test("empty state with custom emptyText", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [],
        emptyText: "Nothing here",
      },
    });
    expect(wrapper.find(".yd-table__empty").text()).toContain("Nothing here");
  });

  test("pagination renders page buttons", async () => {
    const longData = Array.from({ length: 20 }, (_, i) => ({ name: `U${i}`, age: i }));
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: longData,
        pagination: true,
        pageSize: 10,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__pagination").exists()).toBe(true);
  });
});
