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
    const ell = wrapper.findAll(".yd-table__td--ellipsis");
    expect(ell.length).toBe(1);
    expect(ell[0]!.attributes("data-col-key")).toBe("name");
    // showOverflowTooltip 为 true 时原生 title 被**刻意置空**（改走 cell-enter 自定义浮层，
    // 而 jsdom 无布局 ⇒ scrollWidth/clientWidth 恒 0 ⇒ 浮层不可观察，只能钉 class + title 缺失）
    expect(ell[0]!.attributes("title")).toBeUndefined();
    // 成对：不传 showOverflowTooltip ⇒ 无 ellipsis 类 + 原生 title 回落为单元格文本
    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", width: 50 }],
        data: [{ name: "Long text that overflows the narrow cell" }],
      },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-table__td--ellipsis").length).toBe(0);
    expect(wrapper.find("td").attributes("title")).toBe("Long text that overflows the narrow cell");
  });

  test("expand row toggle", async () => {
    wrapper = mount(YdTable, {
      props: { columns: cols, data: rows, expandable: true, rowKey: "name" },
    });
    await nextTick();
    const icons = wrapper.findAll(".yd-table__expand-icon");
    expect(icons.length).toBe(2);
    expect(wrapper.findAll(".yd-table__expand-icon--expanded").length).toBe(0);
    await icons[0]!.trigger("click");
    await nextTick();
    expect(wrapper.findAll(".yd-table__expand-icon--expanded").length).toBe(1);
    expect(wrapper.findAll(".yd-table__expand-row").length).toBe(1);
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

  test("pagination next/prev round-trip emits update:currentPage", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: Array.from({ length: 25 }, (_, i) => ({ name: `User${i}` })),
        pagination: true,
        pageSize: 10,
      },
    });
    await nextTick();
    // ⚠️ 原用例双假：① 选择器 `[aria-label="Next page"]` 恒不命中（按钮 aria-label 走 i18n
    // ⇒ 中文「下一页」），整段断言被 if 守卫跳过；② `onPageChange` prop 在源码中不存在、
    // 从未被调用。真实契约 = `update:currentPage` 事件。
    const nextBtn = wrapper.find('button[aria-label="下一页"]');
    expect(nextBtn.exists()).toBe(true);
    await nextBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:currentPage")).toEqual([[2]]);
    await nextBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:currentPage")).toEqual([[2], [3]]);
    // 往返：上一页回到第 2 页，且当前页高亮恰 1 个
    const prevBtn = wrapper.find('button[aria-label="上一页"]');
    expect(prevBtn.exists()).toBe(true);
    await prevBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:currentPage")).toEqual([[2], [3], [2]]);
    const activeBtns = wrapper
      .findAll("button")
      .filter((b) => b.classes().join(" ").includes("active"));
    expect(activeBtns.length).toBe(1);
    expect(activeBtns[0]!.text()).toBe("2");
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
    const cf = wrapper.findAll(".custom-footer");
    expect(cf.length).toBe(1);
    expect(cf[0]!.text()).toBe("Custom Footer");
    // .custom-footer 是 td 本身 ⇒ 父 TR、祖父 TFOOT；等价断言：tfoot 内包含它
    expect(cf[0]!.element.parentElement?.tagName).toBe("TR");
    const tfoot = wrapper.find("tfoot");
    expect(tfoot.exists()).toBe(true);
    expect(tfoot.find(".custom-footer").exists()).toBe(true);
    // 成对：footer 插槽只挂在 footerData 存在时 —— 不传 footerData 则 tfoot 整体不渲染
    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: { columns: cols, data: rows },
      slots: {
        footer: '<tr><td colspan="2" class="custom-footer">Custom Footer</td></tr>',
      },
    });
    await nextTick();
    expect(wrapper.findAll(".custom-footer").length).toBe(0);
    expect(wrapper.findAll("tfoot").length).toBe(0);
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
    const sb = wrapper.findAll(".yd-layout-sidebar");
    expect(sb.length).toBe(1);
    expect(sb[0]!.classes()).toContain("yd-layout-sidebar--light");
    expect(wrapper.classes()).toContain("yd-layout--light");
    // 成对：hasSider false ⇒ 侧栏不渲染
    wrapper.unmount();
    wrapper = mount(YdLayout, {
      props: { hasSider: false, hasHeader: false },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-layout-sidebar").length).toBe(0);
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
    // ⚠️ 原用例用 `if (header.exists())` 包裹断言 ⇒ header 不存在时整段静默跳过（恒绿）。
    // 这里改为无条件断言存在性，再逐项读值。
    const header = wrapper.find(".yd-layout-header");
    expect(header.exists()).toBe(true);
    const style = header.attributes("style") || "";
    expect(style).toContain("position: absolute");
    expect(style).toContain("top: 0px");
    expect(style).toContain("z-index: 50");
    // 成对：不传 headerFixed ⇒ 无绝对定位（style 只剩两个 CSS 变量）
    wrapper.unmount();
    wrapper = mount(YdLayout, {
      props: { hasSider: false },
    });
    await nextTick();
    const h2 = wrapper.find(".yd-layout-header");
    expect(h2.exists()).toBe(true);
    expect(h2.attributes("style") || "").not.toContain("position: absolute");
  });

  test("layout dark theme", async () => {
    wrapper = mount(YdLayout, {
      props: { theme: "dark", hasSider: true, hasHeader: false },
    });
    await nextTick();
    expect(wrapper.attributes("data-theme")).toBe("dark");
    expect(wrapper.classes()).toContain("yd-layout--dark");
    const sb = wrapper.find(".yd-layout-sidebar");
    expect(sb.exists()).toBe(true);
    expect(sb.classes()).toContain("yd-layout-sidebar--dark");
    // 成对：默认 light ⇒ data-theme=light 且无 --dark 类
    wrapper.unmount();
    wrapper = mount(YdLayout, {
      props: { hasSider: true, hasHeader: false },
    });
    await nextTick();
    expect(wrapper.attributes("data-theme")).toBe("light");
    expect(wrapper.classes()).not.toContain("yd-layout--dark");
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
