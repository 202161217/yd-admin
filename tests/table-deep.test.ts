import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, ref } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

/**
 * style 属性按 `;` 切分后按**属性名全等**取值。
 * ⚠️ 不用 `toContain("width: 200px")`：同值不同名会假命中 —— 实测
 * `.yd-table__wrapper` 的约束是 **max-height**（不是 height），用
 * `height: ` 前缀断言会写错；th 则是 width + min-width 双写。
 * （`expect(undefined).toContain(...)` 在 vitest 下**会抛错**，选择器写错
 *  不会静默通过 —— 但属性名全等仍是防同值不同名假命中的正解。）
 */
function styleMap(el: {
  attributes: (name: string) => string | undefined;
}): Record<string, string> {
  const out: Record<string, string> = {};
  const raw = el.attributes("style");
  if (!raw) return out;
  for (const part of raw.split(";")) {
    const idx = part.indexOf(":");
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }
  return out;
}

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
    await wrapper.find("tbody tr td").trigger("click");
    await nextTick();
    const input = wrapper.find("input");
    expect(input.classes()).toContain("yd-table__editor-input");
    // 编辑器带的是**当前单元格的值**，不是空壳（证明点的是这一格）
    expect((input.element as HTMLInputElement).value).toBe("Alice");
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
    const select = wrapper.find("select");
    expect(select.classes()).toContain("yd-table__editor-select");
    // 当前值 "a" 被选中；两个选项按 editorOptions 渲染
    expect((select.element as HTMLSelectElement).value).toBe("a");
    const options = wrapper.findAll("select option");
    expect(options.map((o) => `${o.attributes("value")}:${o.text()}`)).toEqual([
      "a:Active",
      "b:Inactive",
    ]);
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
    const input = wrapper.find("input");
    // number 编辑器 = type=number 的输入框（不是文本输入）
    expect(input.attributes("type")).toBe("number");
    expect((input.element as HTMLInputElement).value).toBe("5");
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
    const textarea = wrapper.find("textarea");
    expect((textarea.element as HTMLTextAreaElement).value).toBe("Hello");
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
    const icons = wrapper.findAll(".yd-table__expand-icon");
    // 一行一个图标；且**初始不是**展开态（--expanded 由点击后才加上）
    expect(icons).toHaveLength(1);
    expect(icons[0]!.classes()).not.toContain("yd-table__expand-icon--expanded");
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
    // 载荷 = [行对象, 行下标]（emit("expand", row, index)，见 use-table-expand.ts）
    const payload = wrapper.emitted("expand")![0]!;
    expect(payload).toHaveLength(2);
    expect(payload[0]).toEqual({ name: "Alice" });
    expect(payload[1]).toBe(0);
    // 再次点击收起 ⇒ 第二次 emit（toggle 而非一次性），同一行的下标仍是 0
    await expandIcon.trigger("click");
    await nextTick();
    expect(wrapper.emitted("expand")).toHaveLength(2);
    expect(wrapper.emitted("expand")![1]![1]).toBe(0);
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
    const vc = wrapper.find(".yd-table__virtual-container");
    expect(vc.exists()).toBe(true);
    // 虚拟容器的总高 = 50 行 × 32px —— 证明按 rowHeight 做了窗口化计算，
    // 而不是「挂了个 class 但内部啥也没算」
    expect(styleMap(vc).height).toBe("1600px");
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
    const tds = wrapper.findAll("td");
    // 2 列被 merge 成 **1 个 td**，且带 rowspan/colspan 属性
    expect(tds).toHaveLength(1);
    expect(tds[0]!.attributes("rowspan")).toBe("1");
    expect(tds[0]!.attributes("colspan")).toBe("2");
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
    const icon = wrapper.find(".yd-table__filter-icon");
    expect(icon.exists()).toBe(true);
    // 未筛选时**不是**激活态（--active 只在有筛选条件后出现）
    expect(icon.classes()).not.toContain("yd-table__filter-icon--active");
    // 点击后下拉真的打开（证明它是筛选入口而非装饰图标）
    await icon.trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-table__filter-dropdown").exists()).toBe(true);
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
    expect(wrapper.find("thead").classes()).toContain("yd-table__thead--sticky");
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
    // 拖拽手柄是**行内第一格**（左对齐），不是行内任意一格
    const firstTd = wrapper.find("tbody tr td");
    expect(firstTd.classes()).toContain("yd-table__td--drag-handle");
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
    // dblclick 触发后开的是**第一列**（name）的编辑器，且带当前值
    const input = wrapper.find("input");
    expect((input.element as HTMLInputElement).value).toBe("Alice");
  });

  test("editConfig mode row enables all columns via startRowEdit", async () => {
    // 实例 API 必须走**父组件模板 ref**（wrapper.vm 是假绿陷阱，见记忆）
    const Parent = {
      components: { YdTable },
      template: `<YdTable ref="t" :columns="cols" :data="rows" :edit-config="cfg" />`,
      setup() {
        const t = ref<InstanceType<typeof YdTable> | null>(null);
        return {
          t,
          cols: [
            { key: "name", title: "Name", editor: "input" },
            { key: "age", title: "Age", editor: "number" },
          ],
          rows: [{ name: "Alice", age: 30 }],
          cfg: { mode: "row" },
        };
      },
    };
    wrapper = mount(Parent);
    await nextTick();
    wrapper.vm.t.startRowEdit(0);
    await nextTick();
    const inputs = wrapper.findAll("tbody td input");
    // **两列都**进入编辑（mode=row 的语义），且各带当前值
    expect(inputs).toHaveLength(2);
    expect((inputs[0]!.element as HTMLInputElement).value).toBe("Alice");
    expect((inputs[1]!.element as HTMLInputElement).value).toBe("30");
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
    // 形参 = (行对象, 行下标) —— 探针实测
    expect(rowClassName.mock.calls[0]).toEqual([{ name: "Alice" }, 0]);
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
    // 形参 = (行对象, 列对象, 行下标) —— 探针实测
    expect(cellClassName.mock.calls[0]![0]).toEqual({ name: "Alice" });
    expect((cellClassName.mock.calls[0]![1] as { key: string }).key).toBe("name");
    expect(cellClassName.mock.calls[0]![2]).toBe(0);
    const td = wrapper.find("tbody tr td");
    expect(td.classes()).toContain("my-cell");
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
        data: [
          { id: 1, name: "Alice" },
          { id: 2, name: "Bob" },
        ],
        expandable: true,
        rowKey: "id",
      },
    });
    await nextTick();
    const expandedClasses = () =>
      wrapper
        .findAll(".yd-table__expand-icon")
        .map((i) => i.classes().includes("yd-table__expand-icon--expanded"));
    // 初始：两行都未展开
    expect(expandedClasses()).toEqual([false, false]);

    await wrapper.find(".yd-table__expand-all").trigger("click");
    await nextTick();
    // 全部展开（**每一行**都进入展开态，不是只点了某一个）
    expect(expandedClasses()).toEqual([true, true]);

    await wrapper.find(".yd-table__expand-all").trigger("click");
    await nextTick();
    // 再点一次全部收起（toggle 语义）
    expect(expandedClasses()).toEqual([false, false]);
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
    // 载荷 = [行对象, 列对象, 行下标]
    const payload = events![0]!;
    expect(payload).toHaveLength(3);
    expect(payload[0]).toEqual({ name: "Alice" });
    expect((payload[1] as { key: string }).key).toBe("name");
    expect(payload[2]).toBe(0);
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
    const th = wrapper.findAll("th")[0]!;
    // width=200 ⇒ th 的 width/min-width 都是 200px（按属性名全等，不用 toContain）
    const style = styleMap(th);
    expect(style.width).toBe("200px");
    expect(style["min-width"]).toBe("200px");
  });

  test("sort-change emits on sortable column click", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: true }],
        data: [{ name: "Bob" }, { name: "Alice" }],
      },
    });
    await nextTick();
    const sortBtn = wrapper.find(".yd-table__sort-btn");
    expect(sortBtn.exists()).toBe(true);
    await sortBtn.trigger("click");
    await nextTick();
    // 第一次点 = 升序：载荷是**排序状态数组**（emit("sort-change", SortState[])），
    // 且数据真的被排序
    expect(wrapper.emitted("sort-change")![0]![0]).toEqual([
      { key: "name", order: "asc", priority: 1 },
    ]);
    expect(wrapper.findAll("tbody tr td").map((td) => td.text())).toEqual(["Alice", "Bob"]);
    // 第二次点 = 降序（三态循环 asc→desc→none 的中间态）
    await sortBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("sort-change")![1]![0]).toEqual([
      { key: "name", order: "desc", priority: 1 },
    ]);
    expect(wrapper.findAll("tbody tr td").map((td) => td.text())).toEqual(["Bob", "Alice"]);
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
    // 工具条里**有导出按钮**（不是空壳容器）
    expect(wrapper.findAll(".yd-table__export-btn").length).toBeGreaterThanOrEqual(1);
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
    const sw = wrapper.findAll(".yd-table__skeleton-wrapper");
    expect(sw.length).toBe(1);
    // 骨架屏有真实结构：1 张骨架表 + 1 行表头骨架 + 5 行数据骨架
    expect(sw[0]!.findAll(".yd-table__skeleton-table").length).toBe(1);
    expect(sw[0]!.findAll(".yd-table__skeleton-header-row").length).toBe(1);
    expect(sw[0]!.findAll(".yd-table__skeleton-row").length).toBe(5);
    // skeleton 顶替空态文案（两者不该同时出现）
    expect(wrapper.findAll(".yd-table__empty").length).toBe(0);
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
    const overlay = wrapper.findAll(".yd-table__loading");
    expect(overlay.length).toBe(1);
    expect(overlay[0]!.findAll(".yd-spin").length).toBe(1);
    expect(overlay[0]!.text()).toBe("加载中...");
    // loading 关掉后遮罩消失（受控 prop 真的被读取）
    await wrapper.setProps({ loading: false });
    await nextTick();
    expect(wrapper.findAll(".yd-table__loading").length).toBe(0);
    // 遮罩关掉后数据行仍在
    expect(wrapper.findAll("tbody tr").length).toBe(1);
  });

  test("exposed startRowEdit and cancelRowEdit work", async () => {
    // 经父组件模板 ref 调用 —— wrapper.vm 直读 setup 状态是假绿陷阱
    const Parent = {
      components: { YdTable },
      template: `<YdTable ref="t" :columns="cols" :data="rows" :edit-config="cfg" />`,
      setup() {
        const t = ref<InstanceType<typeof YdTable> | null>(null);
        return {
          t,
          cols: [{ key: "name", title: "Name", editor: "input" }],
          rows: [{ name: "Alice" }],
          cfg: { mode: "row" },
        };
      },
    };
    wrapper = mount(Parent);
    await nextTick();
    wrapper.vm.t.startRowEdit(0);
    await nextTick();
    // 真的开编辑器且带当前值
    expect((wrapper.find("input").element as HTMLInputElement).value).toBe("Alice");
    wrapper.vm.t.cancelRowEdit();
    await nextTick();
    // 取消后编辑器关闭（行为闭环，不是只验 typeof）
    expect(wrapper.find("input").exists()).toBe(false);
  });

  test("exposed expandAll and collapseAll work", async () => {
    // ⚠️ expandAll/collapseAll 是**树展开** API（treeCtx），对 expandable 行展开无效
    const Parent = {
      components: { YdTable },
      template: `<YdTable ref="t" :columns="cols" :data="rows" :tree-config="cfg" row-key="id" />`,
      setup() {
        const t = ref<InstanceType<typeof YdTable> | null>(null);
        return {
          t,
          cols: [{ key: "name", title: "Name" }],
          rows: [
            { id: 1, name: "P1", children: [{ id: 11, name: "C1" }] },
            { id: 2, name: "P2", children: [{ id: 21, name: "C2" }] },
          ],
          cfg: { childrenField: "children", rowField: "id" },
        };
      },
    };
    wrapper = mount(Parent);
    await nextTick();
    // 初始只渲染父行
    expect(wrapper.findAll("tbody tr td").map((td) => td.text())).toEqual(["P1", "P2"]);
    wrapper.vm.t.expandAll();
    await nextTick();
    // 全部展开：子行按文档序插入
    expect(wrapper.findAll("tbody tr td").map((td) => td.text())).toEqual(["P1", "C1", "P2", "C2"]);
    wrapper.vm.t.collapseAll();
    await nextTick();
    expect(wrapper.findAll("tbody tr td").map((td) => td.text())).toEqual(["P1", "P2"]);
  });

  test("exposed clearAllFilters work", async () => {
    const Parent = {
      components: { YdTable },
      template: `<YdTable ref="t" :columns="cols" :data="rows" />`,
      setup() {
        const t = ref<InstanceType<typeof YdTable> | null>(null);
        return {
          t,
          cols: [{ key: "name", title: "Name", filterable: true }],
          rows: [{ name: "Alice" }, { name: "Bob" }],
        };
      },
    };
    wrapper = mount(Parent);
    await nextTick();
    // 先走真实 UI 施加一个筛选：图标 → 下拉 → 输入 → 确认
    await wrapper.find(".yd-table__filter-icon").trigger("click");
    await nextTick();
    await wrapper.find(".yd-table__filter-dropdown input").setValue("Ali");
    await nextTick();
    const confirmBtn = wrapper
      .findAll(".yd-table__filter-dropdown button")
      .find((b) => /确定|确认/.test(b.text()));
    expect(confirmBtn).toBeTruthy();
    await confirmBtn!.trigger("click");
    await nextTick();
    // 筛选生效：只剩 1 行、激活条件数 1、图标转激活态
    expect(wrapper.findAll("tbody tr")).toHaveLength(1);
    expect(wrapper.vm.t.getActiveFilterCount()).toBe(1);
    expect(wrapper.find(".yd-table__filter-icon").classes()).toContain(
      "yd-table__filter-icon--active",
    );
    // 经 ref 清除全部筛选：行数恢复、条件清零、图标回退
    wrapper.vm.t.clearAllFilters();
    await nextTick();
    expect(wrapper.findAll("tbody tr")).toHaveLength(2);
    expect(wrapper.vm.t.getActiveFilterCount()).toBe(0);
    expect(wrapper.find(".yd-table__filter-icon").classes()).not.toContain(
      "yd-table__filter-icon--active",
    );
  });

  test("exposed sortBy and clearSort work", async () => {
    const Parent = {
      components: { YdTable },
      template: `<YdTable ref="t" :columns="cols" :data="rows" />`,
      setup() {
        const t = ref<InstanceType<typeof YdTable> | null>(null);
        return {
          t,
          cols: [{ key: "name", title: "Name", sortable: true }],
          rows: [{ name: "Bob" }, { name: "Alice" }],
        };
      },
    };
    wrapper = mount(Parent);
    await nextTick();
    expect(wrapper.findAll("tbody tr td").map((td) => td.text())).toEqual(["Bob", "Alice"]);
    wrapper.vm.t.sortBy("name", "asc");
    await nextTick();
    // 真的被排序（不是只验 typeof）
    expect(wrapper.findAll("tbody tr td").map((td) => td.text())).toEqual(["Alice", "Bob"]);
    wrapper.vm.t.clearSort();
    await nextTick();
    // 清除排序回到原始顺序
    expect(wrapper.findAll("tbody tr td").map((td) => td.text())).toEqual(["Bob", "Alice"]);
  });

  test("defaultSort applies initial sort", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: true }],
        data: [{ name: "Bob" }, { name: "Alice" }],
        defaultSort: { key: "name", order: "asc" },
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__sort-btn").exists()).toBe(true);
    // 初始数据就被排好（asc），排序图标为激活态
    expect(wrapper.findAll("tbody tr td").map((td) => td.text())).toEqual(["Alice", "Bob"]);
    expect(wrapper.find(".yd-table__sort-icon").classes()).toContain("yd-table__sort-icon--active");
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
    // ⚠️ 实际落的是 **max-height**（不是 height）——按属性名全等取
    expect(styleMap(wrapper.find(".yd-table__wrapper"))["max-height"]).toBe("200px");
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
    // 20 行 / 每页 10 ⇒ 第 1 页展示 U0~U9，且有可点的「2」页按钮
    expect(wrapper.findAll("tbody tr td").map((td) => td.text())).toEqual(
      Array.from({ length: 10 }, (_, i) => `U${i}`),
    );
    const page2 = wrapper.findAll(".yd-table__page-btn").find((b) => b.text() === "2");
    expect(page2).toBeTruthy();
    await page2!.trigger("click");
    await nextTick();
    // 翻页后展示第二段（分页真的接线，不是静态 DOM）
    expect(wrapper.findAll("tbody tr td").map((td) => td.text())).toEqual(
      Array.from({ length: 10 }, (_, i) => `U${i + 10}`),
    );
    expect(wrapper.find(".yd-table__page-btn--active").text()).toBe("2");
  });
});
