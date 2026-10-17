/**
 * A12 筛选重置 / 恢复
 *
 * 对齐 vxe-table 4.22.3 的 `filterResetMethod` / `filterRecoverMethod` 能力：
 * 「重置」把某列筛选恢复到**列声明的默认值**（`Column.filterDefault`，而非清空），
 * 「恢复」撤销上一次重置（回到重置前的状态）。
 *
 * 与 vxe 的差异：vxe 把 reset/recover 做成**渲染器钩子**，绑定在
 * `filters: [{ label, value, checked, resetValue }]` 这套「选项列表」模型上；
 * YdTable 的筛选模型是「每列一份 `FilterState`」，没有选项列表，
 * 因此改为**原生 API**（`resetFilter` / `recoverFilter`）+ 列级 `filterDefault`。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { computed, nextTick, ref } from "vue";
import { useTableFilter } from "../src/composables/use-table-filter";
import TableFilterDropdown from "../src/components/data-display/table/table-filter-dropdown.vue";
import YdTable from "../src/components/data-display/table/table.vue";

// ── composable 级 ─────────────────────────────────────────────────────────

const COLUMNS = [
  { key: "name", title: "Name", filterable: true, filterType: "text" as const },
  {
    key: "status",
    title: "Status",
    filterable: true,
    filterType: "select" as const,
    filterOptions: [
      { label: "Active", value: "active" },
      { label: "Inactive", value: "inactive" },
    ],
    filterDefault: { type: "select" as const, selectedValues: ["active"] },
  },
  {
    key: "age",
    title: "Age",
    filterable: true,
    filterType: "number" as const,
    filterDefault: { type: "number" as const, min: 18 },
  },
  {
    key: "note",
    title: "Note",
    filterable: true,
    filterType: "text" as const,
    // 故意不写 `type`：重置时应回落到列声明的 `filterType`
    filterDefault: { value: "hi" },
  },
];

const DATA_SOURCE = [
  { name: "Alice", status: "active", age: 25, note: "hi" },
  { name: "Bob", status: "inactive", age: 30, note: "hi" },
  { name: "Charlie", status: "active", age: 35, note: "bye" },
];

function makeSetup(overrides?: { remote?: boolean }) {
  const emitFn = vi.fn();
  const emit = (e: string, ...args: unknown[]) => emitFn(e, ...args);
  const currentPage = ref(1);
  const remote = ref(overrides?.remote ?? false);

  const filter = useTableFilter(
    {
      columns: computed(() => COLUMNS),
      dataSource: computed(() => DATA_SOURCE),
      remote: computed(() => remote.value),
      getCurrentPage: () => currentPage,
      e: (className: string) => `yd-table__${className}`,
    },
    emit as never,
  );

  return { filter, emitFn, currentPage, remote };
}

describe("useTableFilter — resetFilter", () => {
  test("声明了 filterDefault 的列 → 重置到默认值（不是清空）", () => {
    const { filter } = makeSetup();
    filter.resetFilter("status");
    expect(filter.getFilterState("status")).toEqual({
      key: "status",
      type: "select",
      selectedValues: ["active"],
    });
    // 重置到默认值后该列仍处于「已筛选」状态（默认值本身就是一个约束）
    expect(filter.isColumnFiltered("status")).toBe(true);
  });

  test("未声明 filterDefault 的列 → 重置等价于清空", () => {
    const { filter } = makeSetup();
    filter.applyFilter("name", { type: "text", value: "Ali" });
    filter.resetFilter("name");
    expect(filter.getFilterState("name")).toBeUndefined();
  });

  test("省略 key → 全部重置：有默认值的回默认、无默认值的清空", () => {
    const { filter } = makeSetup();
    filter.applyFilter("name", { type: "text", value: "Ali" });
    filter.applyFilter("status", { type: "select", selectedValues: ["inactive"] });
    filter.resetFilter();
    expect(filter.getFilterState("name")).toBeUndefined();
    expect(filter.getFilterState("status")?.selectedValues).toEqual(["active"]);
    expect(filter.getFilterState("age")?.min).toBe(18);
  });

  test("filterDefault 缺 type 时回落到列的 filterType", () => {
    const { filter } = makeSetup();
    filter.resetFilter("note");
    expect(filter.getFilterState("note")).toEqual({ key: "note", type: "text", value: "hi" });
  });

  test("重置会发出 filter-change", () => {
    const { filter, emitFn } = makeSetup();
    filter.resetFilter("status");
    expect(emitFn).toHaveBeenCalledTimes(1);
    const [name, payload] = emitFn.mock.calls[0] as [string, Record<string, unknown>];
    expect(name).toBe("filter-change");
    expect(payload).toHaveProperty("status");
  });

  test("本地模式重置后回到第 1 页", () => {
    const { filter, currentPage } = makeSetup();
    currentPage.value = 4;
    filter.resetFilter("status");
    expect(currentPage.value).toBe(1);
  });

  test("远程模式重置不动页码（由服务端决定）", () => {
    const { filter, currentPage } = makeSetup({ remote: true });
    currentPage.value = 4;
    filter.resetFilter("status");
    // 先证「重置确实生效」，否则「页码没变」在实现整个空转时也会绿
    expect(filter.getFilterState("status")?.selectedValues).toEqual(["active"]);
    expect(currentPage.value).toBe(4);
  });

  test("filterDefault 的嵌套结构是深拷贝：原地改状态不污染列声明", () => {
    const { filter } = makeSetup();
    filter.resetFilter("status");
    // 直接改「重置后状态」里的嵌套数组 —— 若实现只做浅拷贝，这里会改到列声明本身
    filter.getFilterState("status")!.selectedValues!.push("inactive");
    expect(filter.getFilterState("status")?.selectedValues).toEqual(["active", "inactive"]);

    filter.resetFilter("status");
    // 第二次重置仍应拿到**原始**默认值
    expect(filter.getFilterState("status")?.selectedValues).toEqual(["active"]);
  });
});

describe("useTableFilter — recoverFilter", () => {
  test("撤销上一次重置，回到重置前的状态", () => {
    const { filter } = makeSetup();
    filter.applyFilter("status", { type: "select", selectedValues: ["inactive"] });
    filter.resetFilter("status");
    expect(filter.getFilterState("status")?.selectedValues).toEqual(["active"]);

    filter.recoverFilter();
    expect(filter.getFilterState("status")?.selectedValues).toEqual(["inactive"]);
  });

  test("没有可恢复的快照时是空操作（不改状态、不发事件）", () => {
    const { filter, emitFn } = makeSetup();
    filter.applyFilter("status", { type: "select", selectedValues: ["inactive"] });
    emitFn.mockClear();

    filter.recoverFilter();

    expect(filter.getFilterState("status")?.selectedValues).toEqual(["inactive"]);
    expect(emitFn).not.toHaveBeenCalled();
  });

  test("其它筛选变更会让快照失效（避免「恢复」覆盖用户刚做的操作）", () => {
    const { filter } = makeSetup();
    filter.applyFilter("status", { type: "select", selectedValues: ["inactive"] });
    filter.resetFilter("status"); // 快照 = inactive
    filter.applyFilter("age", { type: "number", min: 20 }); // 状态已往前走 → 快照失效

    filter.recoverFilter();

    expect(filter.getFilterState("status")?.selectedValues).toEqual(["active"]);
  });

  test("按 key 恢复只动该列，且快照保留（其它列仍可继续恢复）", () => {
    const { filter } = makeSetup();
    filter.applyFilter("status", { type: "select", selectedValues: ["inactive"] });
    filter.applyFilter("name", { type: "text", value: "Ali" });
    filter.resetFilter();

    expect(filter.getFilterState("name")).toBeUndefined();
    expect(filter.getFilterState("status")?.selectedValues).toEqual(["active"]);

    filter.recoverFilter("name");
    expect(filter.getFilterState("name")?.value).toBe("Ali");
    // 只恢复了 name，status 仍是重置后的默认值
    expect(filter.getFilterState("status")?.selectedValues).toEqual(["active"]);

    filter.recoverFilter("status");
    expect(filter.getFilterState("status")?.selectedValues).toEqual(["inactive"]);
  });

  test("整体恢复是一次性的：快照被消费，再次恢复为空操作", () => {
    const { filter } = makeSetup();
    filter.applyFilter("status", { type: "select", selectedValues: ["inactive"] });
    filter.resetFilter();

    filter.recoverFilter();
    expect(filter.getFilterState("status")?.selectedValues).toEqual(["inactive"]);

    filter.resetFilter("status");
    expect(filter.getFilterState("status")?.selectedValues).toEqual(["active"]);
    filter.recoverFilter();
    expect(filter.getFilterState("status")?.selectedValues).toEqual(["inactive"]);
  });
});

// ── 面板按钮 ─────────────────────────────────────────────────────────────

describe("TableFilterDropdown — 「重置」按钮", () => {
  test("列声明了 filterDefault → 渲染「重置」并 emit reset", async () => {
    const wrapper = mount(TableFilterDropdown, {
      props: {
        column: {
          key: "status",
          title: "Status",
          filterType: "select",
          filterDefault: { selectedValues: ["active"] },
        },
        options: [{ label: "Active", value: "active" }],
      },
    });
    await nextTick();

    const btn = wrapper.find(".yd-table__filter-reset-btn");
    expect(btn.exists()).toBe(true);
    await btn.trigger("click");
    expect(wrapper.emitted("reset")).toBeTruthy();
    wrapper.unmount();
  });

  test("列未声明 filterDefault → 不渲染「重置」（否则与「清除」完全重复）", async () => {
    const wrapper = mount(TableFilterDropdown, {
      props: { column: { key: "name", title: "Name" } },
    });
    await nextTick();

    expect(wrapper.find(".yd-table__filter-reset-btn").exists()).toBe(false);
    // footer 只剩「清除 / 确定」两个按钮，精确计数防住未来多渲染第三者
    const footerBtns = wrapper.findAll(".yd-table__filter-dropdown-footer button");
    expect(footerBtns.length).toBe(2);
    expect(wrapper.findAll(".yd-table__filter-clear-btn").length).toBe(1);
    expect(wrapper.findAll(".yd-table__filter-apply-btn").length).toBe(1);
    // 既有的「清除」按钮不受影响，且点击真的接通 clear（不止存在）
    await wrapper.find(".yd-table__filter-clear-btn").trigger("click");
    expect(wrapper.emitted("clear")).toBeTruthy();
    // 「确定」同样保持接通
    await wrapper.find(".yd-table__filter-apply-btn").trigger("click");
    expect(wrapper.emitted("apply")).toBeTruthy();
    wrapper.unmount();
  });
});

// ── 端到端：面板「重置」→ 表格按默认值过滤 ────────────────────────────────

describe("YdTable — 重置筛选端到端", () => {
  const columns = [
    { key: "name", title: "Name" },
    {
      key: "status",
      title: "Status",
      filterable: true,
      filterType: "select",
      filterOptions: [
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
      ],
      filterDefault: { type: "select", selectedValues: ["active"] },
    },
  ];
  const data = [
    { name: "Alice", status: "active" },
    { name: "Bob", status: "inactive" },
  ];

  test("点击面板「重置」→ 该列回到默认值并真正过滤数据", async () => {
    const wrapper = mount(YdTable, {
      props: { columns, data } as never,
      attachTo: document.body,
    });
    await nextTick();

    // 初始未筛选
    expect(wrapper.vm.filters.getStates()).toEqual({});
    expect(wrapper.vm.rows.getDisplay()).toHaveLength(2);

    // 打开筛选面板
    await wrapper.find(".yd-table__filter-btn").trigger("click");
    await nextTick();

    const resetBtn = wrapper.find(".yd-table__filter-reset-btn");
    expect(resetBtn.exists()).toBe(true);
    await resetBtn.trigger("click");
    await nextTick();

    expect(wrapper.vm.filters.getStates().status).toEqual({
      key: "status",
      type: "select",
      selectedValues: ["active"],
    });
    expect(wrapper.vm.rows.getDisplay()).toHaveLength(1);

    // 「恢复」撤销重置 → 回到未筛选
    wrapper.vm.recoverFilter();
    await nextTick();
    expect(wrapper.vm.filters.getStates()).toEqual({});
    expect(wrapper.vm.rows.getDisplay()).toHaveLength(2);

    wrapper.unmount();
  });
});
