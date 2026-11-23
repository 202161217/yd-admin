/**
 * `YdTable` 实例 API 与渲染契约 —— **真断言版**。
 *
 * ⚠️ 本文件 2026-10-15 做过一次「假绿治理」（审计计划 B4-5 后半）：
 *   治理前 **11 条用例体内一条 `expect` 都没有**（只能靠 mount 抛错才算失败），
 *   另有 `expect(true).toBe(true)` / `expect(typeof x).toBe("boolean")` 这类**恒真断言**，
 *   以及一条名实不符的用例（名为 `showHeader=false`，实际传 `stickyHeader:false` 且断言 thead **存在**
 *   —— 组件**根本没有** `showHeader` prop）。
 *
 *   现在每条用例都断言「因该行为而改变、且不因其它机制而改变」的量：
 *   - 类名断言一律 **先基线后效应**（先证明不开时没有该类，再证明开启时有）；
 *   - 事件断言断言**次数 / 载荷**，不断言「曾经发过」；
 *   - style 断言按属性名取值（`el.style.maxHeight`），**不** 用 `toContain("max-height: 200px")`
 *     （字符串包含会因空格/顺序/多值而假绿）。
 *
 * ⚠️ 凡涉及行身份的用例（选择 / 单选 / 编辑 / 校验 / 插入）**必须显式传 `rowKey`**：
 *   默认 `rowKey` 是 `__key`，而它**从不写进行数据**（见 `table.vue` 的 dev 警告），
 *   不传真实唯一字段时这些状态全部挂不上。
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const columns = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
  { key: "city", title: "City" },
];
const data = [
  { name: "Alice", age: 25, city: "Beijing" },
  { name: "Bob", age: 30, city: "Shanghai" },
  { name: "Charlie", age: 35, city: "Shenzhen" },
];

/** 内部滚动容器（`table.vue` 上 `ref="scrollContainer"` 的那个 `.yd-table__wrapper`）。 */
function scrollEl(wrapper: ReturnType<typeof mount>): HTMLElement {
  return wrapper.find(".yd-table__wrapper").element as HTMLElement;
}

describe("YdTable max coverage", () => {
  let wrapper: ReturnType<typeof mount>;
  // ⚠️ 必须清 localStorage：`useTableCustom` 的 `resolvedConfig.storageKey` **默认 `"default"`**
  //    ⇒ `toggleColumn` / `showAllColumns` 会真的写 `yd-table-custom-default`，
  //    而下次挂载 `initVisibility` 会把它**读回来**。不隔离就会跨用例串状态
  //    （实测：前一条用例把 `name` 设为 false，后一条用例的列数就少一列）。
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
    localStorage.clear();
  });

  test("exportToCSV exports data", async () => {
    const createObjectURL = vi.fn(() => "blob:url");
    const revokeObjectURL = vi.fn();
    const origCreate = URL.createObjectURL.bind(URL);
    const origRevoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    try {
      wrapper = mount(YdTable, {
        props: { columns, data, exportable: true },
      });
      await nextTick();
      wrapper.vm.exportToCSV();
      await nextTick();
      // 恰好一次：多导一次会让浏览器多下一个文件，而这在旧断言（toHaveBeenCalled）下完全看不出来。
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      const blob = createObjectURL.mock.calls[0]![0] as Blob;
      const text = await blob.text();
      expect(text).toContain("Name");
      expect(text).toContain("Alice");
      expect(text).toContain("Charlie");
    } finally {
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    }
  });

  test("exportToJSON exports data", async () => {
    const createObjectURL = vi.fn(() => "blob:url");
    const revokeObjectURL = vi.fn();
    const origCreate = URL.createObjectURL.bind(URL);
    const origRevoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    try {
      wrapper = mount(YdTable, {
        props: { columns, data, exportable: true },
      });
      await nextTick();
      wrapper.vm.exportToJSON();
      await nextTick();
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      const blob = createObjectURL.mock.calls[0]![0] as Blob;
      const text = await blob.text();
      expect(text).toContain("Alice");
      expect(text).toContain("Shenzhen");
    } finally {
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    }
  });

  test("clearSelection clears", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data, checkboxColumn: true, rowKey: "name" },
    });
    await nextTick();
    wrapper.vm.setSelection(["Alice", "Bob"]);
    await nextTick();
    expect(wrapper.vm.getSelectedRows().map((r) => r.name)).toEqual(["Alice", "Bob"]);

    const before = wrapper.emitted("selection-change")?.length ?? 0;
    wrapper.vm.clearSelection();
    await nextTick();
    expect(wrapper.vm.getSelectedRows()).toEqual([]);
    // 断言**次数增量**而不是「曾经发过」：clearSelection 必须自己发一次。
    expect((wrapper.emitted("selection-change")?.length ?? 0) - before).toBe(1);
  });

  test("toggleColumn visibility", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data },
    });
    await nextTick();
    expect(wrapper.vm.isColumnVisible("name")).toBe(true);
    // 基线：未隐藏时表头三列
    expect(wrapper.findAll("thead th").map((t) => t.text())).toEqual(["Name", "Age", "City"]);

    wrapper.vm.toggleColumn("name");
    await nextTick();
    expect(wrapper.vm.isColumnVisible("name")).toBe(false);
    // ⚠️ 状态位必须**同时**作用于表头与表体（D-1：曾只作用于表体 ⇒ 表头 3 个 th vs 表体 2 个 td）
    expect(wrapper.findAll("thead th").map((t) => t.text())).toEqual(["Age", "City"]);
    expect(wrapper.findAll("tbody tr").at(0)!.findAll("td")).toHaveLength(2);

    // 再切回来：证明是**翻转**而不是「只会变 false」，且表头同步恢复。
    wrapper.vm.toggleColumn("name");
    await nextTick();
    expect(wrapper.vm.isColumnVisible("name")).toBe(true);
    expect(wrapper.findAll("thead th").map((t) => t.text())).toEqual(["Name", "Age", "City"]);
    expect(wrapper.findAll("tbody tr").at(0)!.findAll("td")).toHaveLength(3);
  });

  test("scrollToRow scrolls", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data, height: 200, virtualScroll: true, rowHeight: 48 },
    });
    await nextTick();
    const el = scrollEl(wrapper);
    // jsdom 无布局：`scrollTop` 默认是**只读 0** 的假属性，必须先自证成可写存储，
    // 否则「滚动生效」与「什么都没做」在断言上无法区分。
    Object.defineProperty(el, "scrollTop", { value: 0, writable: true, configurable: true });

    wrapper.vm.scrollToRow(2);
    expect(el.scrollTop).toBe(2 * 48);

    // 越界索引必须**不改**滚动位置（防御性早退）。
    wrapper.vm.scrollToRow(999);
    expect(el.scrollTop).toBe(2 * 48);
  });

  test("startRowEdit enters edit mode", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", editor: "input" }],
        data,
        rowKey: "name",
        editConfig: { mode: "row" },
      },
    });
    await nextTick();
    // 基线：没有在编辑。
    expect(wrapper.vm.getEditRecords().editingRow).toBeNull();
    expect(wrapper.vm.getEditRecords().editingCell).toBeNull();

    wrapper.vm.startRowEdit(0);
    await nextTick();
    // ⚠️ `startRowEdit` 设的是 **`editingRow`**（整行编辑），不是 `editingCell`。
    expect(wrapper.vm.getEditRecords().editingRow).toEqual({ rowIndex: 0 });
    expect(wrapper.vm.getEditRecords().editingCell).toBeNull();
    // 状态位之外，编辑器必须**真的渲染出来**（闸门是 `column.editor`，不是 `editable`）。
    expect(wrapper.find(".yd-table__editor-input").exists()).toBe(true);
    expect(wrapper.emitted("edit-start")?.length).toBe(1);
  });

  test("stopRowEdit exits edit mode", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", editor: "input" }],
        data,
        rowKey: "name",
        editConfig: { mode: "row" },
      },
    });
    await nextTick();
    wrapper.vm.startRowEdit(0);
    await nextTick();
    expect(wrapper.find(".yd-table__editor-input").exists()).toBe(true);

    wrapper.vm.cancelRowEdit();
    await nextTick();
    expect(wrapper.vm.getEditRecords().editingRow).toBeNull();
    expect(wrapper.find(".yd-table__editor-input").exists()).toBe(false);
  });

  // ⚠️ 组件**没有** `highlightRow` / `clearHighlight` API（`defineExpose` 里没有）。
  //    旧用例名为 highlightRow，体内却只 mount 一次 —— 名字承诺的行为根本不存在。
  //    行高亮的**真实**机制是 `hover` prop → `.yd-table__tr--hover`，故按真实契约重写。
  test("hover 高亮类：基线（不开）与效应（开启）", () => {
    wrapper = mount(YdTable, {
      props: { columns, data, hover: false },
    });
    expect(wrapper.findAll(".yd-table__tr--hover").length).toBe(0);

    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: { columns, data, hover: true },
    });
    expect(wrapper.findAll(".yd-table__tr--hover").length).toBe(data.length);
  });

  test("markInserted marks rows", async () => {
    wrapper = mount(YdTable, { props: { columns, data, rowKey: "name" } });
    await nextTick();
    expect(wrapper.find(".yd-table__td--inserted").exists()).toBe(false);

    wrapper.vm.markInserted(data[0]!);
    await nextTick();
    const inserted = wrapper.findAll(".yd-table__td--inserted");
    // 整行（每列一个单元格）都被标记，而不只是「某处有个 class」。
    expect(inserted.length).toBe(columns.length);
    expect(inserted[0]!.text()).toContain("Alice");
  });

  test("markModified marks cells", async () => {
    wrapper = mount(YdTable, {
      props: {
        // ⚠️ 打开编辑器的闸门是 `column.editor`（`editable` 不够）—— 见 `use-table-row-handlers`
        //    的 `editConfig.trigger === "click" && column.editor`。
        // ⚠️ 本用例编辑**非** `rowKey` 列（`age`）：编辑 `rowKey` 列会让行键在编辑后变化，
        //    那是独立缺陷 D-2，已由 `tests/table-edit-modified-rowkey.test.ts` 单独覆盖。
        columns: [
          { key: "name", title: "Name" },
          { key: "age", title: "Age", editor: "input" },
        ],
        data,
        rowKey: "name",
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__td--modified").exists()).toBe(false);

    const td = wrapper.findAll("tbody tr td")[1]!;
    await td.trigger("click");
    await nextTick();
    const input = wrapper.find(".yd-table__editor-input");
    expect(input.exists()).toBe(true);
    await input.setValue("99");
    await input.trigger("blur");
    await nextTick();

    const modified = wrapper.find(".yd-table__td--modified");
    expect(modified.exists()).toBe(true);
    expect(modified.text()).toContain("99");
  });

  test("size large renders", () => {
    wrapper = mount(YdTable, {
      props: { columns, data },
    });
    // 基线：不传 size 时两个尺寸类都不该在。
    expect(wrapper.find(".yd-table-wrapper--large").exists()).toBe(false);
    expect(wrapper.find(".yd-table-wrapper--small").exists()).toBe(false);

    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: { columns, data, size: "large" },
    });
    expect(wrapper.find(".yd-table-wrapper--large").exists()).toBe(true);
    expect(wrapper.find(".yd-table-wrapper--small").exists()).toBe(false);
  });

  test("size small renders", () => {
    wrapper = mount(YdTable, {
      props: { columns, data, size: "small" },
    });
    expect(wrapper.find(".yd-table-wrapper--small").exists()).toBe(true);
    expect(wrapper.find(".yd-table-wrapper--large").exists()).toBe(false);
  });

  test("bordered renders border", () => {
    wrapper = mount(YdTable, {
      props: { columns, data },
    });
    expect(wrapper.find(".yd-table-wrapper--bordered").exists()).toBe(false);

    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: { columns, data, bordered: true },
    });
    expect(wrapper.find(".yd-table-wrapper--bordered").exists()).toBe(true);
  });

  test("stripe renders striped", () => {
    wrapper = mount(YdTable, {
      props: { columns, data },
    });
    expect(wrapper.findAll(".yd-table__tr--stripe").length).toBe(0);

    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: { columns, data, stripe: true },
    });
    // 奇数行（下标 1）才带斑马纹：3 行 → 1 行。
    expect(wrapper.findAll(".yd-table__tr--stripe").length).toBe(1);
  });

  test("hover highlights row", () => {
    wrapper = mount(YdTable, {
      props: { columns, data, hover: true },
    });
    // 与「hover 高亮类」互为对照：这里断言**行数**，不只是存在。
    expect(wrapper.findAll(".yd-table__tr--hover").length).toBe(data.length);
  });

  test("seqColumn with custom offset", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data },
    });
    await nextTick();
    const withoutSeq = wrapper.findAll("tbody tr").at(0)!.findAll("td").length;

    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: { columns, data, seqColumn: true },
    });
    await nextTick();
    const rows = wrapper.findAll("tbody tr");
    // 序号列多出 1 个单元格，且内容就是 1-based 行号。
    expect(rows.at(0)!.findAll("td").length).toBe(withoutSeq + 1);
    expect(rows.at(0)!.findAll("td")[0]!.text()).toBe("1");
    expect(rows.at(2)!.findAll("td")[0]!.text()).toBe("3");
  });

  test("maxHeight constrains", () => {
    wrapper = mount(YdTable, {
      props: { columns, data },
    });
    // 基线：不传 maxHeight → 容器没有 max-height。
    expect(scrollEl(wrapper).style.maxHeight).toBe("");

    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: { columns, data, maxHeight: 200 },
    });
    // 按**属性名**取值比对，不做 style 字符串包含（含空格/顺序/多值都会假绿）。
    expect(scrollEl(wrapper).style.maxHeight).toBe("200px");
  });

  test("emptyText custom string", () => {
    wrapper = mount(YdTable, {
      props: { columns, data: [], emptyText: "Nothing here" },
    });
    expect(wrapper.find(".yd-table__empty").text()).toContain("Nothing here");
  });

  // ⚠️ 组件**没有** `showHeader` prop（旧用例名如此，实际传的是 `stickyHeader: false`
  //    并断言 thead **存在** —— 名实完全不符）。按真实 prop 重写。
  test("stickyHeader 控制 thead 的 sticky 类", () => {
    wrapper = mount(YdTable, {
      props: { columns, data },
    });
    // 默认 false：表头在，但不是 sticky。
    expect(wrapper.find("thead").exists()).toBe(true);
    expect(wrapper.find("thead").classes()).not.toContain("yd-table__thead--sticky");

    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: { columns, data, stickyHeader: true },
    });
    expect(wrapper.find("thead").classes()).toContain("yd-table__thead--sticky");
  });

  test("rowClick emits with row", async () => {
    wrapper = mount(YdTable, { props: { columns, data } });
    await nextTick();
    const tr = wrapper.findAll("tbody tr")[0]!;
    await tr.trigger("click");
    await nextTick();
    const emitted = wrapper.emitted("row-click");
    expect(emitted?.length).toBe(1);
    // 载荷必须是**被点的那一行**，而不是「发过就算」。
    expect(emitted![0]![0]).toMatchObject({ name: "Alice" });
  });

  test("cellDblClick emits", async () => {
    wrapper = mount(YdTable, { props: { columns, data } });
    await nextTick();
    const td = wrapper.findAll("tbody tr td")[0]!;
    await td.trigger("dblclick");
    await nextTick();
    const emitted = wrapper.emitted("cell-dblclick");
    expect(emitted?.length).toBe(1);
    expect(emitted![0]![0]).toMatchObject({ name: "Alice" });
  });

  test("column order by drag", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", draggable: true },
          { key: "age", title: "Age" },
          { key: "city", title: "City" },
        ],
        data,
      },
    });
    await nextTick();
    // 列顺序 = 表头文本顺序。
    expect(wrapper.findAll("thead th").map((th) => th.text())).toEqual(["Name", "Age", "City"]);
    // 可拖拽性是**列级**的：只有 name 列带 draggable。
    // （`draggable: false` 时 Vue 直接**不写**该属性，所以是 undefined 而不是 "false"。）
    const ths = wrapper.findAll("thead th");
    expect(ths[0]!.attributes("draggable")).toBe("true");
    expect(ths[1]!.attributes("draggable")).toBeUndefined();
  });

  test("remote data loading state", () => {
    wrapper = mount(YdTable, {
      props: { columns, data: [], remote: true, loading: true },
    });
    expect(wrapper.find(".yd-table__loading").exists()).toBe(true);
    // loading 期间不该同时出现空态（两者叠加会让用户看到「加载中 + 无数据」）。
    expect(wrapper.find(".yd-table__empty").exists()).toBe(false);
  });

  test("empty slot renders custom", () => {
    wrapper = mount(YdTable, {
      props: { columns, data: [] },
      slots: {
        empty: '<div class="custom-empty">No records</div>',
      },
    });
    const custom = wrapper.find(".custom-empty");
    expect(custom.exists()).toBe(true);
    expect(custom.text()).toBe("No records");
  });

  test("pagination emits update:currentPage", async () => {
    const bigData = Array.from({ length: 30 }, (_, i) => ({
      name: `User ${i}`,
      age: 20 + i,
      city: "City",
    }));
    wrapper = mount(YdTable, {
      props: { columns, data: bigData, pagination: true, pageSize: 10 },
    });
    await nextTick();
    expect(wrapper.findAll("tbody tr").length).toBe(10);

    const btns = wrapper.findAll(".yd-table__page-btn");
    // 结构：prev + 页码… + next ⇒ 最后一个就是「下一页」。
    await btns.at(btns.length - 1)!.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:currentPage")?.at(-1)).toEqual([2]);
  });

  test("clearSort resets sort state", async () => {
    const sortCols = [{ key: "name", title: "Name", sortable: true }];
    wrapper = mount(YdTable, {
      props: { columns: sortCols, data },
    });
    await nextTick();
    // 基线：可排序但未排序 → aria-sort="none"（而不是没有该属性）。
    expect(wrapper.find("thead th").attributes("aria-sort")).toBe("none");

    wrapper.vm.sortBy("name", "asc");
    await nextTick();
    expect(wrapper.find("thead th").attributes("aria-sort")).toBe("ascending");

    wrapper.vm.clearSort();
    await nextTick();
    expect(wrapper.find("thead th").attributes("aria-sort")).toBe("none");
    expect(wrapper.emitted("sort-change")?.at(-1)).toEqual([[]]);
  });

  test("showAllColumns resets hidden columns", async () => {
    wrapper = mount(YdTable, { props: { columns, data } });
    await nextTick();
    wrapper.vm.toggleColumn("name");
    wrapper.vm.toggleColumn("age");
    await nextTick();
    expect(wrapper.vm.isColumnVisible("name")).toBe(false);
    expect(wrapper.vm.isColumnVisible("age")).toBe(false);

    wrapper.vm.showAllColumns();
    await nextTick();
    // 断言**所有**列都回来了，而不只是刚看过的那一列。
    expect(columns.map((c) => wrapper.vm.isColumnVisible(c.key))).toEqual([true, true, true]);
  });

  test("radioColumn renders radio inputs", () => {
    wrapper = mount(YdTable, {
      props: { columns, data, radioColumn: true },
    });
    // 每行一个 radio。
    expect(wrapper.findAll('input[type="radio"]').length).toBe(data.length);
  });

  test("clearRadio clears radio selection", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data, radioColumn: true, rowKey: "name" },
    });
    await nextTick();
    wrapper.vm.setRadioValue("Bob");
    await nextTick();
    expect(wrapper.findAll('input[type="radio"]').map((i) => i.element.checked)).toEqual([
      false,
      true,
      false,
    ]);

    wrapper.vm.clearRadio();
    await nextTick();
    expect(wrapper.findAll('input[type="radio"]').some((i) => i.element.checked)).toBe(false);
  });

  test("resetColumns resets column state", async () => {
    wrapper = mount(YdTable, { props: { columns, data } });
    await nextTick();
    wrapper.vm.toggleColumn("name");
    await nextTick();
    expect(wrapper.vm.isColumnVisible("name")).toBe(false);

    wrapper.vm.resetColumns();
    await nextTick();
    expect(wrapper.vm.isColumnVisible("name")).toBe(true);
  });

  test("clearModifiedCells clears edit markers", async () => {
    wrapper = mount(YdTable, {
      props: {
        // 同 `markModified`：编辑器闸门是 `column.editor`，且不编辑 `rowKey` 列。
        columns: [
          { key: "name", title: "Name" },
          { key: "age", title: "Age", editor: "input" },
        ],
        data,
        rowKey: "name",
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();
    const td = wrapper.findAll("tbody tr td")[1]!;
    await td.trigger("click");
    await nextTick();
    const input = wrapper.find(".yd-table__editor-input");
    await input.setValue("99");
    await input.trigger("blur");
    await nextTick();
    // 先造出标记，否则「清空」是空对空（改前改后都绿）。
    expect(wrapper.find(".yd-table__td--modified").exists()).toBe(true);

    wrapper.vm.clearModifiedCells();
    await nextTick();
    expect(wrapper.find(".yd-table__td--modified").exists()).toBe(false);
    expect(wrapper.vm.getModifiedRecords()).toEqual([]);
  });

  test("clearErrors clears validation errors", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", editor: "input" }],
        data,
        rowKey: "name",
        editConfig: { trigger: "click" },
        // "Alice" 不以 Z 开头 → 必然不通过，用于造出真实错误。
        editRules: { name: [{ pattern: /^Z/, message: "must start with Z" }] },
      },
    });
    await nextTick();
    wrapper.vm.validateAll();
    await nextTick();
    expect(wrapper.vm.hasCellError(0, "name")).toBe(true);
    expect(wrapper.find(".yd-table__td--error").exists()).toBe(true);

    wrapper.vm.clearErrors();
    await nextTick();
    expect(wrapper.vm.hasCellError(0, "name")).toBe(false);
    expect(wrapper.find(".yd-table__td--error").exists()).toBe(false);
  });

  test("getEditRecords returns edit state", async () => {
    wrapper = mount(YdTable, { props: { columns, data, rowKey: "name" } });
    await nextTick();
    // 不只断言「有这个键」，而是断言初始值就是「没有在编辑、没有改动」。
    expect(wrapper.vm.getEditRecords()).toEqual({
      editingCell: null,
      editingRow: null,
      modified: [],
      inserted: [],
    });
  });

  test("ariaLabel and aria-busy on loading", () => {
    wrapper = mount(YdTable, {
      props: { columns, data: [], loading: true, ariaLabel: "My table" },
    });
    // 语义挂在原生 <table> 上（根容器不含行，不承载 role=table）
    const table = wrapper.find("table");
    expect(table.attributes("aria-label")).toBe("My table");
    expect(table.attributes("aria-busy")).toBe("true");
  });

  test("expandAll and collapseAll tree table", async () => {
    const treeData = [
      {
        name: "Parent",
        age: 1,
        city: "P",
        children: [{ name: "Child", age: 2, city: "C" }],
      },
    ];
    wrapper = mount(YdTable, {
      props: {
        columns,
        data: treeData,
        rowKey: "name",
        // ⚠️ 字段名是 `childrenField` / `rowField`（不是 `childrenKey` / `rowKey`）。
        treeConfig: { childrenField: "children", rowField: "name" },
      },
    });
    await nextTick();
    expect(wrapper.vm.getTreeExpandedKeys()).toEqual([]);

    wrapper.vm.expandAll();
    await nextTick();
    expect(wrapper.vm.getTreeExpandedKeys()).toEqual(["Parent"]);

    wrapper.vm.collapseAll();
    await nextTick();
    expect(wrapper.vm.getTreeExpandedKeys()).toEqual([]);
  });

  test("getSelectedRows returns selection", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data, checkboxColumn: true, rowKey: "name" },
    });
    await nextTick();
    // 初始为空（基线），再选两行并断言**是哪两行**。
    expect(wrapper.vm.getSelectedRows()).toEqual([]);
    wrapper.vm.setSelection(["Alice", "Charlie"]);
    await nextTick();
    expect(wrapper.vm.getSelectedRows().map((r) => r.name)).toEqual(["Alice", "Charlie"]);
  });

  test("getEditRecords with editing cell", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", editor: "input" }],
        data,
        rowKey: "name",
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();
    const td = wrapper.findAll("tbody tr td")[0]!;
    await td.trigger("click");
    await nextTick();
    // 点第 0 行第 0 列 → 编辑态必须**正是**这一格。
    expect(wrapper.vm.getEditRecords().editingCell).toEqual({
      rowIndex: 0,
      columnKey: "name",
    });
  });

  test("virtualScroll mode renders", () => {
    const bigData = Array.from({ length: 100 }, (_, i) => ({
      name: `User ${i}`,
      age: 20 + i,
      city: "City",
    }));
    wrapper = mount(YdTable, {
      props: { columns, data: bigData, virtualScroll: true, rowHeight: 48, height: 300 },
    });
    expect(wrapper.find(".yd-table__virtual-container").exists()).toBe(true);
    // 虚拟化必须**真的只渲染可视区**：DOM 行数远小于数据量。
    const rendered = wrapper.findAll(".yd-table__tr").length;
    expect(rendered).toBeGreaterThan(0);
    expect(rendered).toBeLessThan(bigData.length);
  });

  test("emptyText with loading does not show empty", () => {
    wrapper = mount(YdTable, {
      props: { columns, data: [], loading: true, emptyText: "No data" },
    });
    expect(wrapper.find(".yd-table__empty").exists()).toBe(false);

    wrapper.unmount();
    // 对照：不 loading 时空态必须出现（否则上一条断言是空对空）。
    wrapper = mount(YdTable, {
      props: { columns, data: [], emptyText: "No data" },
    });
    expect(wrapper.find(".yd-table__empty").text()).toContain("No data");
  });
});
