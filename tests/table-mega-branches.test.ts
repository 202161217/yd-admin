import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const cols2 = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
];
const data2 = [
  { name: "Alice", age: 25 },
  { name: "Bob", age: 30 },
];
const data3 = [
  { name: "Alice", age: 25, city: "Beijing" },
  { name: "Bob", age: 30, city: "Shanghai" },
  { name: "Charlie", age: 35, city: "Shenzhen" },
];

describe("YdTable mega branch coverage", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("1. virtualScroll with visibleRows", async () => {
    const rows = Array.from({ length: 50 }, (_, i) => ({ id: i, name: `R${i}` }));
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: rows,
        virtualScroll: true,
        rowHeight: 32,
        height: 320,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__virtual-container").exists()).toBe(true);
    // 曾经的假绿：`visibleRows` / `totalHeight` / `startIndex` 都是 YdTableBody 的 prop，
    // 传给 YdTable 只 fallthrough 成根元素 attr（对渲染零影响），断言却只查容器存在。
    // 现在：断言虚拟行真的渲染出来，且行内容来自 props.data 而不是那几个假 prop。
    // 数据行（`.yd-table__tr`）而非虚拟表头行（`.yd-table__virtual-header`）
    const virtualRows = wrapper.findAll(".yd-table__tr");
    expect(virtualRows.length).toBeGreaterThan(0);
    expect(virtualRows.length).toBeLessThan(rows.length); // 虚拟化：远小于 50
    expect(virtualRows[0]!.text()).toContain("R0");
  });

  test("2. virtualScroll + expandable with expandedRows", async () => {
    const rows = Array.from({ length: 20 }, (_, i) => ({ id: i, name: `R${i}` }));
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: rows,
        virtualScroll: true,
        expandable: true,
        rowKey: "id",
        rowHeight: 32,
        height: 300,
      },
      slots: {
        expand: "<div class='exp-body'>EXPANDED</div>",
      },
    });
    await nextTick();
    // 曾经的假绿：`expandedRows: new Set([0, 2])` 不是 YdTable 的 prop（fallthrough 成 attr）
    // → 没有一行真的展开，而断言只数「展开图标 ≥1 个」（expandable 下图标本来就有）。
    // 现在：点开第一行，断言展开行容器 + 插槽内容 + 文本。
    const icon = wrapper.find(".yd-table__expand-icon");
    expect(icon.exists()).toBe(true);
    await icon.trigger("click");
    await nextTick();
    const expandIcons = wrapper.findAll(".yd-table__expand-icon");
    expect(expandIcons.length).toBeGreaterThanOrEqual(1);
    expect(wrapper.find(".yd-table__expand-row").exists()).toBe(true);
    expect(wrapper.find(".exp-body").exists()).toBe(true);
    expect(wrapper.text()).toContain("EXPANDED");
  });

  test("3. cell editing with editor select type", async () => {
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
    const sel = wrapper.find("select.yd-table__editor-select");
    expect(sel.exists()).toBe(true);
    const options = sel.findAll("option");
    expect(options.length).toBe(2);
    expect(options[0].text()).toBe("Active");
  });

  test("4. cell editing with editor date type", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "birthday", title: "Birthday", editor: "date" }],
        data: [{ birthday: "2024-01-15" }],
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("click");
    await nextTick();
    const dateInput = wrapper.find("input[type='date']");
    expect(dateInput.exists()).toBe(true);
    expect(dateInput.element.value).toBe("2024-01-15");
  });

  test("5. cell editing with editor textarea type", async () => {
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
    const ta = wrapper.find("textarea.yd-table__editor-textarea");
    expect(ta.exists()).toBe(true);
    expect(ta.element.value).toBe("Hello");
  });

  test("6. handleEditorBlur with select editor defers save", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "status",
            title: "Status",
            editor: "select",
            editorOptions: {
              options: [
                { value: "a", label: "A" },
                { value: "b", label: "B" },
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
    const sel = wrapper.find("select.yd-table__editor-select");
    expect(sel.exists()).toBe(true);
    const target = sel.element;
    target.value = "b";
    await sel.trigger("change");
    await nextTick();
    expect(wrapper.emitted("edit")).toBeTruthy();
  });

  test("7. editingRow mode — startRowEdit activates editors", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", editor: "input" },
          { key: "age", title: "Age", editor: "number" },
        ],
        data: data2,
        editConfig: { mode: "row" },
      },
    });
    await nextTick();
    wrapper.vm.startRowEdit(0);
    await nextTick();
    const inputs = wrapper.findAll("tbody td input");
    expect(inputs.length).toBeGreaterThanOrEqual(2);
    wrapper.vm.cancelRowEdit();
    await nextTick();
  });

  test("8. rowDrag enabled renders drag handles", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: cols2,
        data: data2,
        rowDrag: { enabled: true },
      },
    });
    await nextTick();
    const handles = wrapper.findAll(".yd-table__td--drag-handle");
    expect(handles.length).toBeGreaterThanOrEqual(2);
    const firstRow = wrapper.find("tbody tr");
    expect(firstRow.attributes("draggable")).toBe("true");
  });

  test("9. spanMethod returns rowspan=2", async () => {
    const spy = vi.fn(({ rowIndex }) => {
      if (rowIndex === 0) return { rowspan: 2, colspan: 1 };
      if (rowIndex === 1) return { rowspan: 0, colspan: 0 };
      return { rowspan: 1, colspan: 1 };
    });
    wrapper = mount(YdTable, {
      props: {
        columns: cols2,
        data: data2,
        spanMethod: spy,
      },
    });
    await nextTick();
    const tds = wrapper.findAll("tbody tr:first-child td");
    const mergedTd = tds.find((td) => td.attributes("rowspan") === "2");
    expect(mergedTd).toBeDefined();
    expect(spy).toHaveBeenCalled();
  });

  test("10. spanMethod returns colspan=2", async () => {
    const spy = vi.fn(({ rowIndex, columnIndex }) => {
      if (rowIndex === 0 && columnIndex === 0) return { rowspan: 1, colspan: 2 };
      if (rowIndex === 0 && columnIndex === 1) return { rowspan: 0, colspan: 0 };
      return { rowspan: 1, colspan: 1 };
    });
    wrapper = mount(YdTable, {
      props: {
        columns: cols2,
        data: [{ name: "Alice", age: 25 }],
        spanMethod: spy,
      },
    });
    await nextTick();
    const tds = wrapper.findAll("tbody tr td");
    const merged = tds.find((td) => td.attributes("colspan") === "2");
    expect(merged).toBeDefined();
  });

  test("11. isCellHidden — merged cells not rendered", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: cols2,
        data: [{ name: "Alice", age: 25 }],
        spanMethod: () => ({ rowspan: 1, colspan: 2 }),
      },
    });
    await nextTick();
    const tds = wrapper.findAll("tbody tr td");
    expect(tds.length).toBe(1);
    expect(tds[0].attributes("colspan")).toBe("2");
  });

  test("12. cellClassName as function returning object", async () => {
    const spy = vi.fn(() => ({ "my-cell": true, other: false }));
    wrapper = mount(YdTable, {
      props: {
        columns: cols2,
        data: data2,
        cellClassName: spy,
      },
    });
    await nextTick();
    expect(spy).toHaveBeenCalled();
    const td = wrapper.find("tbody tr td");
    expect(td.classes()).toContain("my-cell");
    expect(td.classes()).not.toContain("other");
  });

  test("13. rowClassName as function returning array", async () => {
    const spy = vi.fn(() => ["row-a", { "row-b": true, "row-c": false }]);
    wrapper = mount(YdTable, {
      props: {
        columns: cols2,
        data: data2,
        rowClassName: spy,
      },
    });
    await nextTick();
    expect(spy).toHaveBeenCalled();
    const tr = wrapper.find("tbody tr");
    expect(tr.classes()).toContain("row-a");
    expect(tr.classes()).toContain("row-b");
    expect(tr.classes()).not.toContain("row-c");
  });

  test("14. showOverflowTooltip as per-column boolean", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", showOverflowTooltip: true },
          { key: "age", title: "Age", showOverflowTooltip: false },
        ],
        data: data2,
      },
    });
    await nextTick();
    const tds = wrapper.findAll("tbody tr:first-child td");
    expect(tds[0].classes()).toContain("yd-table__td--ellipsis");
    expect(tds[1].classes()).not.toContain("yd-table__td--ellipsis");
  });

  test("15. rowStyle as function applies inline styles", async () => {
    const rowStyle = vi.fn((_row: unknown, index: number) => ({
      backgroundColor: index === 0 ? "red" : "blue",
    }));
    wrapper = mount(YdTable, {
      props: {
        columns: cols2,
        data: data2,
        rowStyle,
      },
    });
    await nextTick();
    expect(rowStyle).toHaveBeenCalled();
    const tr = wrapper.find("tbody tr");
    expect(tr.attributes("style")).toContain("red");
  });

  test("16. column align center", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", align: "center" }],
        data: data2,
      },
    });
    await nextTick();
    const th = wrapper.find("th");
    expect(th.classes()).toContain("yd-table__th--center");
    const td = wrapper.find("tbody tr td");
    expect(td.classes()).toContain("yd-table__td--center");
  });

  test("17. column align right", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "age", title: "Age", align: "right" }],
        data: data2,
      },
    });
    await nextTick();
    const th = wrapper.find("th");
    expect(th.classes()).toContain("yd-table__th--right");
    const td = wrapper.find("tbody tr td");
    expect(td.classes()).toContain("yd-table__td--right");
  });

  test("18. showOverflowTooltip as function", async () => {
    const tooltipFn = vi.fn(() => true);
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", showOverflowTooltip: tooltipFn }],
        data: data2,
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    expect(td.classes()).toContain("yd-table__td--ellipsis");
  });

  test("19. customHeaderCell on column", async () => {
    const headerClassName = vi.fn(() => "custom-header");
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: data2,
        headerClassName,
      },
    });
    await nextTick();
    expect(headerClassName).toHaveBeenCalled();
    const th = wrapper.findAll("th").find((t) => t.text().includes("Name"));
    expect(th?.classes()).toContain("custom-header");
  });

  test("20. headerCheckbox select-all", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: cols2,
        data: data2,
        checkboxColumn: true,
      },
    });
    await nextTick();
    const selectAll = wrapper.find(".yd-table__select-all-checkbox");
    expect(selectAll.exists()).toBe(true);
    await selectAll.trigger("change");
    await nextTick();
    expect(wrapper.emitted("select-all")).toBeTruthy();
    expect(wrapper.emitted("selection-change")).toBeTruthy();
    const rowCbs = wrapper.findAll('tbody input[type="checkbox"]');
    rowCbs.forEach((cb) => {
      expect((cb.element as HTMLInputElement).checked).toBe(true);
    });
  });

  test("21. headerCheckbox deselect all", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: cols2,
        data: data2,
        checkboxColumn: true,
        rowKey: "name",
      },
    });
    await nextTick();
    const rowCbs = wrapper.findAll('tbody input[type="checkbox"]');
    await rowCbs[0].trigger("change");
    await rowCbs[1].trigger("change");
    await nextTick();
    const selectAll = wrapper.find(".yd-table__select-all-checkbox") as unknown as HTMLInputElement;
    expect(selectAll.element.checked).toBe(true);
    await selectAll.trigger("change");
    await nextTick();
    const rowCbsAfter = wrapper.findAll('tbody input[type="checkbox"]');
    rowCbsAfter.forEach((cb) => {
      expect(cb.element.checked).toBe(false);
    });
  });

  test("22. filter active states", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", filterable: true }],
        data: data2,
      },
    });
    await nextTick();
    const filterBtn = wrapper.find(".yd-table__filter-btn");
    const filterIcon = filterBtn.find(".yd-table__filter-icon");
    // 初始：无生效筛选 ⇒ 按钮/图标均无 --active 态、aria-expanded=false
    expect(filterBtn.classes()).not.toContain("yd-table__filter-btn--active");
    expect(filterIcon.classes()).not.toContain("yd-table__filter-icon--active");
    expect(filterBtn.attributes("aria-expanded")).toBe("false");
    expect(wrapper.find(".yd-table__filter-dropdown").exists()).toBe(false);
    // 展开下拉本身不构成 active（只是 aria-expanded 翻 true）
    await filterBtn.trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-table__filter-dropdown").exists()).toBe(true);
    expect(filterBtn.attributes("aria-expanded")).toBe("true");
    expect(filterBtn.classes()).not.toContain("yd-table__filter-btn--active");
    // 输入条件 + 确定 ⇒ active 类同时落在按钮与图标上，且数据真的被过滤
    await wrapper.find("input.yd-table__filter-input").setValue("Alice");
    await wrapper.find(".yd-table__filter-apply-btn").trigger("click");
    await nextTick();
    expect(filterBtn.classes()).toContain("yd-table__filter-btn--active");
    expect(filterIcon.classes()).toContain("yd-table__filter-icon--active");
    expect(wrapper.findAll("tbody .yd-table__tr").length).toBe(1);
    expect(wrapper.findAll("tbody .yd-table__tr")[0]!.text()).toContain("Alice");
    // apply 后面板收起、aria-expanded 回落，但 active 态保持（不随面板关闭而丢）
    expect(wrapper.find(".yd-table__filter-dropdown").exists()).toBe(false);
    expect(filterBtn.attributes("aria-expanded")).toBe("false");
    expect(filterBtn.classes()).toContain("yd-table__filter-btn--active");
    // 清除 ⇒ active 态卸载、数据恢复
    await filterBtn.trigger("click");
    await nextTick();
    await wrapper.find(".yd-table__filter-clear-btn").trigger("click");
    await nextTick();
    expect(filterBtn.classes()).not.toContain("yd-table__filter-btn--active");
    expect(filterIcon.classes()).not.toContain("yd-table__filter-icon--active");
    expect(wrapper.findAll("tbody .yd-table__tr").length).toBe(2);
  });

  test("23. sort icon click cycle asc→desc→none", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: true }],
        data: data2,
      },
    });
    await nextTick();
    const sortBtn = wrapper.find(".yd-table__sort-btn");
    await sortBtn.trigger("click");
    await nextTick();
    let activeIcon = wrapper.find(".yd-table__sort-icon--active");
    expect(activeIcon.exists()).toBe(true);
    expect(activeIcon.attributes("name") || activeIcon.html()).toContain("sort");

    await sortBtn.trigger("click");
    await nextTick();
    const events2 = wrapper.emitted("sort-change")!;
    expect(events2.length).toBe(2);

    await sortBtn.trigger("click");
    await nextTick();
    expect(events2.length).toBe(3);
    const clearedSort = events2[2]![0];
    expect(clearedSort).toEqual([]);
  });

  test("24. expandIcon click expands row", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: cols2,
        data: data2,
        expandable: true,
        rowKey: "name",
      },
      slots: {
        expand: "<div class='exp-slot'>EXPANDED</div>",
      },
    });
    await nextTick();
    const icons = wrapper.findAll(".yd-table__expand-icon");
    expect(icons.length).toBe(2);
    expect(icons[0].classes()).not.toContain("yd-table__expand-icon--expanded");
    await icons[0].trigger("click");
    await nextTick();
    expect(icons[0].classes()).toContain("yd-table__expand-icon--expanded");
    expect(wrapper.emitted("expand")).toBeTruthy();
  });

  test("25. column with fixed left+right mixed", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "id", title: "ID", fixed: "left", width: 60 },
          { key: "name", title: "Name" },
          { key: "age", title: "Age" },
          { key: "action", title: "Action", fixed: "right", width: 80 },
        ],
        data: data3,
      },
    });
    await nextTick();
    const ths = wrapper.findAll("th");
    const leftFixed = ths.filter((t) => t.classes().includes("yd-table__th--fixed-left"));
    const rightFixed = ths.filter((t) => t.classes().includes("yd-table__th--fixed-right"));
    expect(leftFixed.length).toBe(1);
    expect(rightFixed.length).toBe(1);
    const leftTd = wrapper
      .findAll("tbody tr:first-child td")
      .filter((t) => t.classes().includes("yd-table__td--fixed-left"));
    expect(leftTd.length).toBe(1);
    const rightTd = wrapper
      .findAll("tbody tr:first-child td")
      .filter((t) => t.classes().includes("yd-table__td--fixed-right"));
    expect(rightTd.length).toBe(1);
  });

  test("26. pagination update:pageSize", async () => {
    const bigData = Array.from({ length: 30 }, (_, i) => ({ name: `U${i}`, age: i }));
    wrapper = mount(YdTable, {
      props: {
        columns: cols2,
        data: bigData,
        pagination: true,
        pageSize: 10,
        showSizeChanger: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__pagination").exists()).toBe(true);
    const pagination = wrapper.findComponent({ name: "YdTablePagination" });
    expect(pagination.exists()).toBe(true);
    pagination.vm.$emit("update:pageSize", 20);
    await nextTick();
    expect(wrapper.emitted("update:currentPageSize")).toBeTruthy();
  });

  test("27. footerData renders summary footer", async () => {
    const footerData = [{ name: "Total", age: 55 }];
    wrapper = mount(YdTable, {
      props: {
        columns: cols2,
        data: data2,
        footerData,
      },
    });
    await nextTick();
    const tfoot = wrapper.find("tfoot");
    expect(tfoot.exists()).toBe(true);
    expect(tfoot.text()).toContain("Total");
    expect(tfoot.text()).toContain("55");
  });

  test("28. summaryMethod custom footer via slot", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: cols2,
        data: data2,
        footerData: [{ name: "Sum", age: 55 }],
      },
      slots: {
        footer: "<div class='custom-footer'>CUSTOM SUMMARY</div>",
      },
    });
    await nextTick();
    expect(wrapper.find(".custom-footer").exists()).toBe(true);
    expect(wrapper.text()).toContain("CUSTOM SUMMARY");
  });

  test("29. cell click emits with cell info", async () => {
    wrapper = mount(YdTable, {
      props: { columns: cols2, data: data2 },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("click");
    const events = wrapper.emitted("cell-click");
    expect(events).toBeTruthy();
    expect(events!.length).toBeGreaterThanOrEqual(1);
    const [row, col, index] = events![0] as [unknown, unknown, number];
    expect(row).toEqual(expect.objectContaining({ name: "Alice" }));
    expect(col).toEqual(expect.objectContaining({ key: "name" }));
    expect(typeof index).toBe("number");
  });

  test("30. row dblclick emits", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: cols2,
        data: data2,
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("dblclick");
    const events = wrapper.emitted("cell-dblclick");
    expect(events).toBeTruthy();
    expect(events!.length).toBeGreaterThanOrEqual(1);
    const [row, col, index] = events![0] as [unknown, unknown, number];
    expect(row).toEqual(expect.objectContaining({ name: "Alice" }));
    expect(col).toEqual(expect.objectContaining({ key: "name" }));
    expect(typeof index).toBe("number");
  });
});
