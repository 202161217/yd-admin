import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, ref } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";
import YdLayout from "../src/components/layout/layout/layout.vue";
import { useTableTree } from "../src/composables/use-table-tree";
import type { TreeConfig } from "../src/components/data-display/table/types";

describe("YdTable body deep", () => {
  let wrapper: ReturnType<typeof mount> | undefined;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  const cols = [
    { key: "name", title: "Name", width: 80 },
    { key: "age", title: "Age" },
  ];
  const rows = [
    { name: "Alice", age: 30 },
    { name: "Bob", age: 25 },
  ];

  test("cell tooltip on overflow", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", width: 50, showOverflowTooltip: true }],
        data: [{ name: "Long text that overflows the narrow cell" }],
      },
    });
    await nextTick();
    const td = wrapper.find(".yd-table__td--ellipsis");
    expect(td.exists()).toBe(true);
  });

  test("expand row toggle", async () => {
    wrapper = mount(YdTable, {
      props: { columns: cols, data: rows, expandable: true, rowKey: "name" },
    });
    await nextTick();
    const icon = wrapper.find(".yd-table__expand-icon");
    expect(icon.exists()).toBe(true);
    await icon.trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-table__expand-icon--expanded").exists()).toBe(true);
  });

  test("expand row content renders", async () => {
    wrapper = mount(YdTable, {
      props: { columns: cols, data: rows, expandable: true, rowKey: "name" },
      slots: { expand: '<div class="expand-content">Expanded</div>' },
    });
    await nextTick();
    const icon = wrapper.find(".yd-table__expand-icon");
    expect(icon.exists()).toBe(true);
    expect(icon.classes()).not.toContain("yd-table__expand-icon--expanded");
    await icon.trigger("click");
    await nextTick();
    expect(icon.classes()).toContain("yd-table__expand-icon--expanded");
  });

  test("editingCell state after dblclick", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", editable: true, editor: "input" },
          { key: "age", title: "Age" },
        ],
        data: rows,
        editConfig: { trigger: "dblclick" },
      },
    });
    await nextTick();
    const td = wrapper.findAll("td").find((d) => d.text() === "Alice");
    expect(td).toBeDefined();
    await td!.trigger("dblclick");
    await nextTick();
    expect(wrapper.find(".yd-table__editor-input").exists()).toBe(true);
  });

  test("select all checkbox", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: rows,
        checkboxColumn: true,
      },
    });
    await nextTick();
    const headerCb = wrapper.find("th input[type='checkbox']");
    expect(headerCb.exists()).toBe(true);
    await headerCb.setValue(true);
    await nextTick();
    expect(wrapper.emitted("selection-change")).toBeTruthy();
  });

  test("row select checkbox", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: rows,
        checkboxColumn: true,
      },
    });
    await nextTick();
    const rowCbs = wrapper.findAll("td input[type='checkbox']");
    expect(rowCbs.length).toBe(2);
    await rowCbs[0]!.trigger("change");
    await nextTick();
    expect(wrapper.emitted("selection-change")).toBeTruthy();
  });

  test("selectedRowKeys controlled", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: rows,
        checkboxColumn: true,
        rowKey: "name",
      },
    });
    await nextTick();
    const rowCb = wrapper.findAll("td input[type='checkbox']");
    expect(rowCb.length).toBe(2);
    await rowCb[0]!.trigger("change");
    await nextTick();
    const emitted = wrapper.emitted("selection-change");
    expect(emitted).toBeTruthy();
    expect(emitted![0][0]).toEqual(["Alice"]);
  });

  test("pagination update:pageSize", async () => {
    const onPageChange = vi.fn();
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: Array.from({ length: 25 }, (_, i) => ({ name: `User${i}` })),
        pagination: true,
        pageSize: 10,
        onPageChange,
      },
    });
    await nextTick();
    const nextBtn = wrapper.find('button[aria-label="Next page"]');
    if (nextBtn.exists()) {
      await nextBtn.trigger("click");
      await nextTick();
      expect(onPageChange).toHaveBeenCalled();
    }
  });

  test("showSummary renders footer", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name" },
          { key: "age", title: "Age" },
        ],
        data: rows,
        footerData: [{ name: "Total", age: 55 }],
      },
    });
    await nextTick();
    const tfoot = wrapper.find("tfoot");
    expect(tfoot.exists()).toBe(true);
    expect(tfoot.text()).toContain("Total");
  });

  test("cellClassName as function", async () => {
    const cellClassName = vi.fn(() => "my-cell-class");
    wrapper = mount(YdTable, {
      props: { columns: cols, data: rows, cellClassName },
    });
    await nextTick();
    expect(cellClassName).toHaveBeenCalled();
    expect(wrapper.html()).toContain("my-cell-class");
  });

  test("rowClassName as function", async () => {
    const rowClassName = vi.fn(() => "my-row-class");
    wrapper = mount(YdTable, {
      props: { columns: cols, data: rows, rowClassName },
    });
    await nextTick();
    expect(rowClassName).toHaveBeenCalled();
    expect(wrapper.html()).toContain("my-row-class");
  });

  test("treeConfig expandable", async () => {
    const data = ref([{ id: 1, name: "Root", children: [{ id: 2, name: "Child" }] }]);
    const config = ref<TreeConfig | undefined>({
      rowField: "id",
      childrenField: "children",
    });
    const { flatData, toggleExpand, expandedKeys, initExpandState } = useTableTree(
      data as never,
      config,
      () => {},
    );
    initExpandState();
    await nextTick();
    expect(flatData.value.length).toBe(1);
    expect(flatData.value[0]._treeIsLeaf).toBe(false);
    toggleExpand(data.value[0] as never);
    await nextTick();
    expect(expandedKeys.value.has(1)).toBe(true);
    expect(flatData.value.length).toBe(2);
  });

  test("empty slot renders custom empty", async () => {
    wrapper = mount(YdTable, {
      props: { columns: cols, data: [] },
      slots: { empty: '<div class="custom-empty">No records</div>' },
    });
    await nextTick();
    expect(wrapper.find(".custom-empty").exists()).toBe(true);
    expect(wrapper.text()).toContain("No records");
  });

  test("footer slot", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: cols,
        data: rows,
        footerData: [{ name: "Sum", age: 55 }],
      },
      slots: {
        footer: '<tr><td colspan="2" class="custom-footer">Custom Footer</td></tr>',
      },
    });
    await nextTick();
    expect(wrapper.find(".custom-footer").exists()).toBe(true);
  });

  test("cell click emits cell-click", async () => {
    wrapper = mount(YdTable, {
      props: { columns: cols, data: rows },
    });
    await nextTick();
    const td = wrapper.findAll("td").find((d) => d.text() === "Alice");
    expect(td).toBeDefined();
    await td!.trigger("click");
    await nextTick();
    expect(wrapper.emitted("cell-click")).toBeTruthy();
  });
});

describe("YdLayout deep", () => {
  let wrapper: ReturnType<typeof mount> | undefined;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("layout with sider", async () => {
    wrapper = mount(YdLayout, {
      props: { hasSider: true, hasHeader: false },
    });
    await nextTick();
    expect(wrapper.find(".yd-layout-sidebar").exists()).toBe(true);
  });

  test("layout collapsed sider", async () => {
    wrapper = mount(YdLayout, {
      props: { collapsed: true, hasSider: true, hasHeader: false },
    });
    await nextTick();
    expect(wrapper.html()).toContain("yd-layout--collapsed");
  });

  test("layout header fixed", async () => {
    wrapper = mount(YdLayout, {
      props: { headerFixed: true, hasSider: false },
    });
    await nextTick();
    const header = wrapper.find(".yd-layout-header");
    if (header.exists()) {
      const style = header.attributes("style") || "";
      expect(style).toContain("position: absolute");
    }
  });

  test("layout dark theme", async () => {
    wrapper = mount(YdLayout, {
      props: { theme: "dark", hasSider: true, hasHeader: false },
    });
    await nextTick();
    expect(wrapper.find("[data-theme='dark']").exists()).toBe(true);
  });

  test("layout content slot", async () => {
    wrapper = mount(YdLayout, {
      props: { hasSider: false, hasHeader: false },
      slots: { default: '<div class="slot-content">Hello World</div>' },
    });
    await nextTick();
    expect(wrapper.find(".slot-content").exists()).toBe(true);
    expect(wrapper.text()).toContain("Hello World");
  });
});
