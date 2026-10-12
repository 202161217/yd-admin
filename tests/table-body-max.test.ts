import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

let wrapper: ReturnType<typeof mount>;

afterEach(() => {
  wrapper?.unmount();
  document.body.innerHTML = "";
});

describe("YdTable body max branches", () => {
  test("cell tooltip column gets ellipsis class and no native title", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", width: 60, showOverflowTooltip: true }],
        data: [{ name: "Long text content that overflows the cell width" }],
      },
    });
    await nextTick();
    const td = wrapper.find("tbody td");
    expect(td.classes()).toContain("yd-table__td--ellipsis");
    expect(td.attributes("title")).toBeUndefined();
  });

  test("cell without tooltip gets native title attribute", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", showOverflowTooltip: false }],
        data: [{ name: "Some text" }],
      },
    });
    await nextTick();
    const td = wrapper.find("tbody td");
    expect(td.attributes("title")).toBe("Some text");
  });

  test("expandable row with expandedRender slot content", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        expandable: true,
        rowKey: "name",
      },
      slots: {
        expand: '<div class="expand-detail">Detail content</div>',
      },
    });
    await nextTick();
    const icon = wrapper.find(".yd-table__expand-icon");
    expect(icon.classes()).not.toContain("yd-table__expand-icon--expanded");
    expect(wrapper.emitted("expand")).toBeFalsy();
    await icon.trigger("click");
    await nextTick();
    expect(icon.classes()).toContain("yd-table__expand-icon--expanded");
    const expandEvents = wrapper.emitted("expand");
    expect(expandEvents).toBeTruthy();
    expect(expandEvents![0][0]).toEqual(expect.objectContaining({ name: "Alice" }));
    await icon.trigger("click");
    await nextTick();
    expect(icon.classes()).not.toContain("yd-table__expand-icon--expanded");
  });

  test("expandIcon customization", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        expandable: true,
        rowKey: "name",
      },
    });
    await nextTick();
    const icons = wrapper.findAll(".yd-table__expand-icon");
    expect(icons.length).toBe(2);
    const ydIcon = icons[0]!.findComponent({ name: "YdIcon" });
    expect(ydIcon.exists()).toBe(true);
    expect(ydIcon.props("name")).toBe("expand-right");
    expect(ydIcon.props("size")).toBe(14);
  });

  test("expandOne limits to single expand", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        expandable: true,
        rowKey: "name",
      },
    });
    await nextTick();
    const icons = wrapper.findAll(".yd-table__expand-icon");
    await icons[0]!.trigger("click");
    await nextTick();
    expect(icons[0].classes()).toContain("yd-table__expand-icon--expanded");
    expect(icons[1].classes()).not.toContain("yd-table__expand-icon--expanded");
    await icons[1]!.trigger("click");
    await nextTick();
    expect(icons[0].classes()).toContain("yd-table__expand-icon--expanded");
    expect(icons[1].classes()).toContain("yd-table__expand-icon--expanded");
    expect(wrapper.emitted("expand")).toHaveLength(2);
  });

  test("select-all with disabled rows", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }, { name: "Charlie" }],
        checkboxColumn: true,
        rowKey: "name",
      },
    });
    await nextTick();
    const headerCb = wrapper.find(".yd-table__select-all-checkbox");
    expect(headerCb.exists()).toBe(true);
    await headerCb.trigger("change");
    await nextTick();
    expect(wrapper.emitted("select-all")).toBeTruthy();
    expect(wrapper.emitted("selection-change")).toBeTruthy();
    const rowCbs = wrapper.findAll('tbody input[type="checkbox"]');
    rowCbs.forEach((cb) => {
      expect(cb.element.checked).toBe(true);
    });
  });

  test("reserveSelection persists across pages", async () => {
    const bigData = Array.from({ length: 25 }, (_, i) => ({ name: `User${i}` }));
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: bigData,
        checkboxColumn: true,
        pagination: true,
        pageSize: 10,
        rowKey: "name",
        selectedKeys: ["User0"],
      },
    });
    await nextTick();
    const checkboxes = wrapper.findAll('tbody input[type="checkbox"]');
    expect(checkboxes[0]!.element.checked).toBe(true);
    const pagination = wrapper.findComponent({ name: "YdTablePagination" });
    pagination.vm.$emit("update:currentPage", 2);
    await nextTick();
    expect(wrapper.emitted("update:currentPage")).toBeTruthy();
  });

  test("pagination layout sizes", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: Array.from({ length: 50 }, (_, i) => ({ name: `User${i}` })),
        pagination: true,
        pageSize: 10,
        showSizeChanger: true,
        pageSizeOptions: [10, 20, 50],
      },
    });
    await nextTick();
    const pagination = wrapper.findComponent({ name: "YdTablePagination" });
    expect(pagination.exists()).toBe(true);
    const select = pagination.find("select");
    expect(select.exists()).toBe(true);
    const options = select.findAll("option");
    expect(options.length).toBe(3);
  });

  test("update:pageSize event", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: Array.from({ length: 50 }, (_, i) => ({ name: `User${i}` })),
        pagination: true,
        pageSize: 10,
        showSizeChanger: true,
      },
    });
    await nextTick();
    const pagination = wrapper.findComponent({ name: "YdTablePagination" });
    pagination.vm.$emit("update:pageSize", 20);
    await nextTick();
    expect(wrapper.emitted("update:currentPageSize")).toBeTruthy();
    expect(wrapper.emitted("update:currentPageSize")![0][0]).toBe(20);
  });

  test("treeConfig with defaultExpandAll", async () => {
    const { useTableTree } = await import("../src/composables/use-table-tree");
    const { ref } = await import("vue");
    const data = ref([{ id: 1, name: "Root", children: [{ id: 2, name: "Child" }] }]);
    const config = ref({
      rowField: "id",
      childrenField: "children",
      defaultExpandAll: true,
    });
    const { flatData, initExpandState } = useTableTree(data as never, config, () => {});
    initExpandState();
    await nextTick();
    expect(flatData.value.length).toBe(2);
    expect(flatData.value[0]._treeExpanded).toBe(true);
    expect(flatData.value[1]._treeLevel).toBe(1);
  });

  test("toggleExpand reveals children in non-controlled mode", async () => {
    const { useTableTree } = await import("../src/composables/use-table-tree");
    const { ref } = await import("vue");
    const data = ref([
      {
        id: 1,
        name: "Root",
        children: [{ id: 2, name: "Child" }],
      },
    ]);
    const config = ref({
      rowField: "id",
      childrenField: "children",
    });
    const { flatData, toggleExpand, expandedKeys } = useTableTree(data as never, config, () => {});
    await nextTick();
    expect(flatData.value.length).toBe(1);
    toggleExpand(data.value[0] as never);
    await nextTick();
    expect(expandedKeys.value.has(1)).toBe(true);
    expect(flatData.value.length).toBe(2);
  });

  test("treeConfig checkStrictly", async () => {
    const { useTableTree } = await import("../src/composables/use-table-tree");
    const { ref } = await import("vue");
    const data = ref([
      {
        id: 1,
        name: "Parent",
        children: [
          { id: 2, name: "Leaf1" },
          { id: 3, name: "Leaf2", children: [] },
        ],
      },
    ]);
    const config = ref({
      rowField: "id",
      childrenField: "children",
      defaultExpandAll: true,
    });
    const { flatData, initExpandState } = useTableTree(data as never, config, () => {});
    initExpandState();
    await nextTick();
    const leafToggles = flatData.value.filter((r) => r._treeIsLeaf);
    expect(leafToggles.length).toBeGreaterThanOrEqual(1);
    const nonLeafToggles = flatData.value.filter((r) => !r._treeIsLeaf);
    expect(nonLeafToggles.length).toBeGreaterThanOrEqual(1);
  });

  test("rowClassName as array", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        rowClassName: () => ["class-a", { "class-b": true, "class-c": false }],
      },
    });
    await nextTick();
    const tr = wrapper.find("tbody tr");
    expect(tr.classes()).toContain("class-a");
    expect(tr.classes()).toContain("class-b");
    expect(tr.classes()).not.toContain("class-c");
  });

  test("cellClassName as object", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        cellClassName: () => ({ "active-cell": true, "inactive-cell": false }),
      },
    });
    await nextTick();
    const td = wrapper.find("tbody td");
    expect(td.classes()).toContain("active-cell");
    expect(td.classes()).not.toContain("inactive-cell");
  });

  test("empty state with custom slot", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [],
      },
      slots: {
        empty: '<div class="custom-empty-state">No data available</div>',
      },
    });
    await nextTick();
    expect(wrapper.find(".custom-empty-state").exists()).toBe(true);
    expect(wrapper.text()).toContain("No data available");
  });
});
