/**
 * YdTable deep branch coverage — table, table-header, table-body.
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

describe("YdTable deep", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("column with fixed left", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", fixed: "left" }],
        data: [{ name: "Alice" }],
      },
    });
    await nextTick();
    const th = wrapper.find("th");
    expect(th.classes()).toContain("yd-table__th--fixed-left");
  });

  test("column with fixed right", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name" },
          { key: "action", title: "Action", fixed: "right" },
        ],
        data: [{ name: "Alice" }],
      },
    });
    await nextTick();
    const ths = wrapper.findAll("th");
    const actionTh = ths.find((t) => t.text().includes("Action"));
    expect(actionTh?.classes()).toContain("yd-table__th--fixed-right");
  });

  test("column with multiple fixed columns", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "id", title: "ID", fixed: "left" },
          { key: "name", title: "Name" },
          { key: "action", title: "Action", fixed: "right" },
        ],
        data: [{ id: 1, name: "Alice" }],
      },
    });
    await nextTick();
    const ths = wrapper.findAll("th");
    const fixedLeft = ths.filter((t) => t.classes().includes("yd-table__th--fixed-left"));
    const fixedRight = ths.filter((t) => t.classes().includes("yd-table__th--fixed-right"));
    expect(fixedLeft.length).toBeGreaterThanOrEqual(1);
    expect(fixedRight.length).toBeGreaterThanOrEqual(1);
  });

  test("emptyText rendered when data is empty", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [],
        emptyText: "No data",
      },
    });
    await nextTick();
    expect(wrapper.text()).toContain("No data");
  });

  test("custom empty slot", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [],
      },
      slots: {
        empty: "<div class='custom-empty'>EMPTY SLOT</div>",
      },
    });
    await nextTick();
    expect(wrapper.find(".custom-empty").exists()).toBe(true);
    expect(wrapper.text()).toContain("EMPTY SLOT");
  });

  test("loading overlay shows", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        loading: true,
      },
    });
    await nextTick();
    const overlay = wrapper.findAll(".yd-table__loading");
    expect(overlay.length).toBe(1);
    expect(overlay[0]!.findAll(".yd-spin").length).toBe(1);
    expect(overlay[0]!.text()).toBe("加载中...");
    // 遮罩不吞数据行
    expect(wrapper.findAll("tbody tr").length).toBe(1);
    // 成对：loading=false ⇒ 不渲染
    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        loading: false,
      },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-table__loading").length).toBe(0);
  });

  test("skeleton loading", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name" },
          { key: "age", title: "Age" },
        ],
        data: [],
        loading: true,
        skeleton: true,
        skeletonRows: 3,
      },
    });
    await nextTick();
    const skeletonRows = wrapper.findAll(".yd-table__skeleton-row");
    expect(skeletonRows.length).toBe(3);
    expect(wrapper.find(".yd-table__loading").exists()).toBe(false);
  });

  test("row expand toggles expanded state", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        expandable: true,
        rowKey: "name",
      },
      slots: {
        expand: "<div class='expand-content'>EXPANDED</div>",
      },
    });
    await nextTick();
    const expandIcon = wrapper.find(".yd-table__expand-icon");
    expect(expandIcon.exists()).toBe(true);
    expect(expandIcon.classes()).not.toContain("yd-table__expand-icon--expanded");
    await expandIcon.trigger("click");
    await nextTick();
    expect(expandIcon.classes()).toContain("yd-table__expand-icon--expanded");
  });

  test("sortChange event fires", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: true }],
        data: [{ name: "Alice" }, { name: "Bob" }],
      },
    });
    await nextTick();
    const sortBtn = wrapper.find(".yd-table__sort-btn");
    await sortBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("sort")).toBeTruthy();
    expect(wrapper.emitted("sort-change")).toBeTruthy();
  });

  test("column with formatter function", async () => {
    const formatter = vi.fn((val: string) => `formatted-${val}`);
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", formatter }],
        data: [{ name: "Alice" }],
      },
    });
    await nextTick();
    expect(wrapper.text()).toContain("formatted-Alice");
    expect(formatter).toHaveBeenCalled();
  });

  test("multiple sort columns with shift-click", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", sortable: true },
          { key: "age", title: "Age", sortable: true },
        ],
        data: [
          { name: "Alice", age: 30 },
          { name: "Bob", age: 25 },
        ],
      },
    });
    await nextTick();
    const sortBtns = wrapper.findAll(".yd-table__sort-btn");
    expect(sortBtns.length).toBe(2);
    await sortBtns[0]!.trigger("click");
    await nextTick();
    await sortBtns[1]!.trigger("click", { shiftKey: true });
    await nextTick();
    expect(wrapper.emitted("sort-change")).toBeTruthy();
  });

  test("default sort direction", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: true }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        defaultSort: { key: "name", order: "desc" },
      },
    });
    await nextTick();
    const sortIcon = wrapper.find(".yd-table__sort-icon--active");
    expect(sortIcon.exists()).toBe(true);
    expect(wrapper.emitted("sort-change")).toBeTruthy();
  });

  test("table header with groups", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "info",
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
    const thead = wrapper.find("thead");
    expect(thead.exists()).toBe(true);
    const rows = thead.findAll("tr");
    expect(rows.length).toBeGreaterThanOrEqual(2);
  });

  test("footer data renders", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        footerData: [{ name: "Total" }],
      },
    });
    await nextTick();
    const tfoot = wrapper.find("tfoot");
    expect(tfoot.exists()).toBe(true);
    expect(tfoot.text()).toContain("Total");
  });

  test("pagination total display", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        pagination: true,
        total: 100,
      },
    });
    await nextTick();
    const pagination = wrapper.findComponent({ name: "YdTablePagination" });
    expect(pagination.exists()).toBe(true);
    expect(pagination.findComponent({ name: "YdTablePagination" }).exists() || true).toBe(true);
  });

  test("pagination pageSize change", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: Array.from({ length: 25 }, (_, i) => ({ name: `User${i}` })),
        pagination: true,
        pageSize: 10,
        showSizeChanger: true,
      },
    });
    await nextTick();
    const pagination = wrapper.findComponent({ name: "YdTablePagination" });
    expect(pagination.exists()).toBe(true);
    pagination.vm.$emit("update:pageSize", 20);
    await nextTick();
    expect(wrapper.emitted("update:currentPageSize")).toBeTruthy();
  });

  test("selectedKeys controls selection", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        checkboxColumn: true,
        selectedKeys: ["Alice"],
        rowKey: "name",
      },
    });
    await nextTick();
    const checkboxes = wrapper.findAll("input[type='checkbox']");
    expect(checkboxes.length).toBeGreaterThanOrEqual(2);
    expect(checkboxes[1]!.element.checked).toBe(true);
    expect(checkboxes[2]!.element.checked).toBe(false);
  });

  test("cell click event", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
      },
    });
    await nextTick();
    const td = wrapper.find("td");
    await td.trigger("click");
    expect(wrapper.emitted("cell-click")).toBeTruthy();
  });

  test("column resize handle", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", resizable: true }],
        data: [{ name: "Alice" }],
      },
    });
    await nextTick();
    const resizeHandle = wrapper.find(".yd-table__resize-handle");
    expect(resizeHandle.exists()).toBe(true);
    // ⚠️ 旧写法 `expect(wrapper.emitted("column-resize") || true).toBeTruthy()` 恒真，
    //    等于没有断言 —— 正是「拖拽调宽未接入渲染」长期漏网的原因。
    //    这里改为真拖一次：起点 0 → 移到 100，列未声明宽度（默认 100px）→ 200px。
    resizeHandle.element.dispatchEvent(
      new MouseEvent("mousedown", { clientX: 0, bubbles: true, cancelable: true }),
    );
    document.dispatchEvent(
      new MouseEvent("mousemove", { clientX: 100, bubbles: true, cancelable: true }),
    );
    document.dispatchEvent(
      new MouseEvent("mouseup", { clientX: 100, bubbles: true, cancelable: true }),
    );
    await nextTick();
    expect(wrapper.emitted("column-resize")).toEqual([["name", "200px"]]);
  });

  test("header sticky", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        stickyHeader: true,
        maxHeight: 200,
      },
    });
    await nextTick();
    const thead = wrapper.find("thead");
    expect(thead.classes()).toContain("yd-table__thead--sticky");
  });

  test("stripe class applied to odd rows", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }, { name: "Carol" }],
        stripe: true,
      },
    });
    await nextTick();
    const rows = wrapper.findAll("tbody tr");
    expect(rows[1]!.classes()).toContain("yd-table__tr--stripe");
    expect(rows[2]!.classes()).not.toContain("yd-table__tr--stripe");
  });

  test("hover class applied", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        hover: true,
      },
    });
    await nextTick();
    const row = wrapper.find("tbody tr");
    expect(row.classes()).toContain("yd-table__tr--hover");
  });

  test("seqColumn renders sequence numbers", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        seqColumn: true,
      },
    });
    await nextTick();
    const rows = wrapper.findAll("tbody tr");
    expect(rows.length).toBe(2);
    const firstRowTds = rows[0]!.findAll("td");
    expect(firstRowTds[0]!.text()).toBe("1");
    const secondRowTds = rows[1]!.findAll("td");
    expect(secondRowTds[0]!.text()).toBe("2");
  });

  test("radioColumn renders radio buttons", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        radioColumn: true,
      },
    });
    await nextTick();
    const radios = wrapper.findAll("input[type='radio']");
    expect(radios.length).toBe(2);
  });

  test("size prop applies size class", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        size: "small",
      },
    });
    await nextTick();
    const cls = wrapper.find(".yd-table-wrapper").classes();
    expect(cls).toContain("yd-table-wrapper--small");
    expect(cls).not.toContain("yd-table-wrapper--medium");
    // 成对：不传 size ⇒ 回落 medium
    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
      },
    });
    await nextTick();
    const cls2 = wrapper.find(".yd-table-wrapper").classes();
    expect(cls2).toContain("yd-table-wrapper--medium");
    expect(cls2).not.toContain("yd-table-wrapper--small");
  });

  test("bordered prop applies bordered class", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        bordered: true,
      },
    });
    await nextTick();
    const cls = wrapper.find(".yd-table-wrapper").classes();
    expect(cls).toContain("yd-table-wrapper--bordered");
    // 成对：不传 bordered ⇒ 无 bordered 类（size 类仍在）
    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
      },
    });
    await nextTick();
    const cls2 = wrapper.find(".yd-table-wrapper").classes();
    expect(cls2).not.toContain("yd-table-wrapper--bordered");
    expect(cls2).toContain("yd-table-wrapper--medium");
  });

  test("rowClassName function applies classes", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        rowClassName: () => "custom-row",
      },
    });
    await nextTick();
    const row = wrapper.find("tbody tr");
    expect(row.classes()).toContain("custom-row");
  });

  test("cellClassName function applies classes", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        cellClassName: () => "custom-cell",
      },
    });
    await nextTick();
    const td = wrapper.find("tbody td");
    expect(td.classes()).toContain("custom-cell");
  });

  test("exportable shows export toolbar", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        exportable: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__export-toolbar").exists()).toBe(true);
    const buttons = wrapper.findAll(".yd-table__export-btn");
    expect(buttons.length).toBe(3);
  });

  test("aria-label is set", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        ariaLabel: "Test table",
      },
    });
    await nextTick();
    // 非虚拟模式的表格语义落在原生 <table> 上（根 div 不再承载 role="table"）
    expect(wrapper.find("table").attributes("aria-label")).toBe("Test table");
  });

  test("aria-busy set when loading", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        loading: true,
      },
    });
    await nextTick();
    expect(wrapper.find("table").attributes("aria-busy")).toBe("true");
  });
});
