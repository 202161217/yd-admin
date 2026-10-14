/**
 * useTableFilter composable 测试
 */
import { expect, test, describe, vi } from "vite-plus/test";
import { computed, ref } from "vue";
import { useTableFilter } from "../src/composables/use-table-filter";

describe("useTableFilter", () => {
  const columns = [
    { key: "name", title: "Name", filterable: true, filterType: "text" as const },
    { key: "age", title: "Age", filterable: true, filterType: "number" as const },
    {
      key: "status",
      title: "Status",
      filterable: true,
      filterType: "select" as const,
      filterOptions: [
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
      ],
    },
  ];

  const dataSource = [
    { name: "Alice", age: 25, status: "active" },
    { name: "Bob", age: 30, status: "inactive" },
    { name: "Charlie", age: 35, status: "active" },
  ];

  function setup(overrides?: { remote?: boolean }) {
    const emitFn = vi.fn();
    const emit = (e: string, ...args: unknown[]) => emitFn(e, ...args);
    const remote = ref(overrides?.remote ?? false);
    const currentPage = ref(1);

    const filter = useTableFilter(
      {
        columns: computed(() => columns),
        dataSource: computed(() => dataSource),
        remote,
        getCurrentPage: () => currentPage,
        e: (className: string) => `yd-table__${className}`,
      },
      emit as any,
    );

    return { filter, emitFn, remote, currentPage };
  }

  test("filterStates is empty initially", () => {
    const { filter } = setup();
    expect(Object.keys(filter.filterStates.value)).toHaveLength(0);
  });

  test("toggleFilterDropdown opens dropdown", () => {
    const { filter } = setup();
    filter.toggleFilterDropdown("name");
    expect(filter.activeFilterColumn.value).toBe("name");
  });

  test("toggleFilterDropdown closes when toggling same key", () => {
    const { filter } = setup();
    filter.toggleFilterDropdown("name");
    filter.toggleFilterDropdown("name");
    expect(filter.activeFilterColumn.value).toBeNull();
  });

  test("toggleFilterDropdown switches to different column", () => {
    const { filter } = setup();
    filter.toggleFilterDropdown("name");
    filter.toggleFilterDropdown("age");
    expect(filter.activeFilterColumn.value).toBe("age");
  });

  test("applyFilter sets filter state and emits", () => {
    const { filter, emitFn } = setup();
    filter.applyFilter("name", { type: "text", value: "Alice" });
    expect(filter.getFilterState("name")?.value).toBe("Alice");
    expect(emitFn).toHaveBeenCalledWith("filter-change", expect.any(Object));
  });

  test("clearFilter removes specific column filter", () => {
    const { filter } = setup();
    filter.applyFilter("name", { type: "text", value: "test" });
    filter.applyFilter("age", { type: "number", min: 20 });
    filter.clearFilter("name");
    expect(filter.getFilterState("name")).toBeUndefined();
    expect(filter.getFilterState("age")).toBeDefined();
  });

  test("clearFilter removes all filters when no key given", () => {
    const { filter } = setup();
    filter.applyFilter("name", { type: "text", value: "test" });
    filter.applyFilter("age", { type: "number", min: 20 });
    filter.clearFilter();
    expect(Object.keys(filter.filterStates.value)).toHaveLength(0);
  });

  test("clearAllFilters resets everything", () => {
    const { filter } = setup();
    filter.applyFilter("name", { type: "text", value: "test" });
    filter.applyFilter("age", { type: "number", min: 20 });
    filter.clearAllFilters();
    expect(Object.keys(filter.filterStates.value)).toHaveLength(0);
  });

  test("clearAllFilters resets page to 1 in local mode", () => {
    const { filter, currentPage } = setup();
    currentPage.value = 5;
    filter.applyFilter("name", { type: "text", value: "test" });
    filter.clearAllFilters();
    expect(currentPage.value).toBe(1);
  });

  test("isColumnFiltered returns false when no filter", () => {
    const { filter } = setup();
    expect(filter.isColumnFiltered("name")).toBe(false);
  });

  test("isColumnFiltered returns true for text filter with value", () => {
    const { filter } = setup();
    filter.applyFilter("name", { type: "text", value: "Alice" });
    expect(filter.isColumnFiltered("name")).toBe(true);
  });

  test("isColumnFiltered returns true for select filter with values", () => {
    const { filter } = setup();
    filter.toggleSelectValue("status", "active");
    expect(filter.isColumnFiltered("status")).toBe(true);
  });

  test("isColumnFiltered returns false for select filter with empty values", () => {
    const { filter } = setup();
    filter.applyFilter("status", { type: "select", selectedValues: [] });
    expect(filter.isColumnFiltered("status")).toBe(false);
  });

  test("isColumnFiltered returns true for number filter with min", () => {
    const { filter } = setup();
    filter.applyFilter("age", { type: "number", min: 20 });
    expect(filter.isColumnFiltered("age")).toBe(true);
  });

  test("isColumnFiltered returns true for number filter with max", () => {
    const { filter } = setup();
    filter.applyFilter("age", { type: "number", max: 40 });
    expect(filter.isColumnFiltered("age")).toBe(true);
  });

  test("isColumnFiltered returns true for date filter with dateRange", () => {
    const { filter } = setup();
    filter.applyFilter("created", { type: "date", dateRange: { start: "2026-01-01" } });
    expect(filter.isColumnFiltered("created")).toBe(true);
  });

  test("isColumnFiltered returns false for date filter with empty dateRange", () => {
    const { filter } = setup();
    filter.applyFilter("created", { type: "date", dateRange: { start: "", end: "" } });
    expect(filter.isColumnFiltered("created")).toBe(false);
  });

  test("isColumnFiltered ignores `value` for date filters", () => {
    // 日期匹配只认 `dateRange`（见 table-date-value.ts）；`value` 不再参与日期筛选
    const { filter } = setup();
    filter.applyFilter("created", { type: "date", value: "2026-01-01" });
    expect(filter.isColumnFiltered("created")).toBe(false);
  });

  test("getUniqueValues returns distinct values", () => {
    const { filter } = setup();
    const values = filter.getUniqueValues("status");
    expect(values).toEqual(["active", "inactive"]);
  });

  test("getUniqueValues returns distinct numeric values", () => {
    const { filter } = setup();
    const values = filter.getUniqueValues("age");
    expect(values).toEqual([25, 30, 35]);
  });

  test("toggleSelectValue adds value", () => {
    const { filter } = setup();
    filter.toggleSelectValue("status", "active");
    const state = filter.getFilterState("status");
    expect(state?.selectedValues).toContain("active");
  });

  test("toggleSelectValue removes value on second call", () => {
    const { filter } = setup();
    filter.toggleSelectValue("status", "active");
    filter.toggleSelectValue("status", "active");
    const state = filter.getFilterState("status");
    expect(state?.selectedValues).not.toContain("active");
  });

  test("selectAllValues selects all unique values", () => {
    const { filter } = setup();
    filter.selectAllValues("status");
    const state = filter.getFilterState("status");
    expect(state?.selectedValues).toEqual(["active", "inactive"]);
  });

  test("clearSelectValues empties selection", () => {
    const { filter } = setup();
    filter.toggleSelectValue("status", "active");
    filter.clearSelectValues("status");
    const state = filter.getFilterState("status");
    expect(state?.selectedValues).toEqual([]);
  });

  test("getActiveFilterCount returns 0 when no filters active", () => {
    const { filter } = setup();
    expect(filter.getActiveFilterCount()).toBe(0);
  });

  test("getActiveFilterCount returns correct count", () => {
    const { filter } = setup();
    filter.applyFilter("name", { type: "text", value: "Alice" });
    filter.toggleSelectValue("status", "active");
    expect(filter.getActiveFilterCount()).toBe(2);
  });

  test("applyFilter resets page to 1 in local mode", () => {
    const { filter, currentPage } = setup();
    currentPage.value = 3;
    filter.applyFilter("name", { type: "text", value: "test" });
    expect(currentPage.value).toBe(1);
  });

  test("applyFilter does not reset page in remote mode", () => {
    const { filter, currentPage } = setup({ remote: true });
    currentPage.value = 3;
    filter.applyFilter("name", { type: "text", value: "test" });
    expect(currentPage.value).toBe(3);
  });
});

// ── 唯一值枚举范围（性能优化：只扫可筛选列）─────────────────────────────
// 背景：原先 `uniqueValuesCache` 逐行 `Object.keys(row)` 枚举全部字段，
// 宽表下即使只有一个 select 筛选列也要扫全表所有字段。
// 现收敛为「只枚举 filterable 列」，并保留「无 filterable 列时退化」的既有语义。
describe("useTableFilter — 唯一值枚举范围", () => {
  const data = [
    { name: "Alice", age: 25, internalNote: "note-x" },
    { name: "Bob", age: 30, internalNote: "note-x" },
  ];

  function setup(columns: Array<Record<string, unknown>>) {
    const emit = vi.fn();
    return useTableFilter(
      {
        columns: computed(() => columns) as any,
        dataSource: computed(() => data) as any,
        remote: computed(() => false) as any,
        getCurrentPage: () => ref(1),
        e: (c: string) => c,
      },
      emit as any,
    );
  }

  test("存在可筛选列时，只枚举可筛选列（非筛选列返回空）", () => {
    const filter = setup([{ key: "name", filterable: true, filterType: "text" }]);
    expect(filter.getUniqueValues("name")).toEqual(["Alice", "Bob"]);
    // internalNote 不是可筛选列 → 不再被枚举（筛选下拉也从不会为它取值）
    expect(filter.getUniqueValues("internalNote")).toEqual([]);
  });

  test("未声明任何可筛选列时退化为全字段枚举（保持既有语义）", () => {
    const filter = setup([]);
    expect(filter.getUniqueValues("internalNote")).toEqual(["note-x"]);
    expect(filter.getUniqueValues("name")).toEqual(["Alice", "Bob"]);
  });

  test("行上不存在的键不参与枚举", () => {
    const filter = setup([{ key: "missing", filterable: true, filterType: "text" }]);
    expect(filter.getUniqueValues("missing")).toEqual([]);
  });

  test("selectAllValues 在可筛选列上仍取到全部去重值", () => {
    const filter = setup([{ key: "internalNote", filterable: true, filterType: "select" }]);
    filter.selectAllValues("internalNote");
    expect(filter.getFilterState("internalNote")?.selectedValues).toEqual(["note-x"]);
  });
});

// ── B3-7：数值 0 是合法筛选值（徽标少算）/ clearFilter 未复位页码 ──────────
// 背景：`isColumnFiltered` 的数字分支用 `!!state.value`，把 `0` 当成「没填」，
// 与数据管线的激活闸门（`f.value !== undefined && f.value !== ""`）口径不一致
// —— 徽标与「已启用 N 个筛选条件」少算，而筛选其实在生效。
describe("useTableFilter — 数值 0 与页码复位（B3-7）", () => {
  const columns = [
    { key: "name", title: "Name", filterable: true, filterType: "text" as const },
    { key: "age", title: "Age", filterable: true, filterType: "number" as const },
  ];
  const dataSource = [
    { name: "Alice", age: 0 },
    { name: "Bob", age: 30 },
  ];

  function setup(overrides?: { remote?: boolean }) {
    const emitFn = vi.fn();
    const emit = (e: string, ...args: unknown[]) => emitFn(e, ...args);
    const remote = ref(overrides?.remote ?? false);
    const currentPage = ref(1);
    const filter = useTableFilter(
      {
        columns: computed(() => columns),
        dataSource: computed(() => dataSource),
        remote,
        getCurrentPage: () => currentPage,
        e: (className: string) => `yd-table__${className}`,
      },
      emit as any,
    );
    return { filter, emitFn, remote, currentPage };
  }

  test("number filter value 0 counts as active (badge)", () => {
    const { filter } = setup();
    filter.applyFilter("age", { type: "number", value: 0 as unknown as string });
    expect(filter.isColumnFiltered("age")).toBe(true);
    expect(filter.activeFilterCount.value).toBe(1);
    expect(filter.getActiveFilterCount()).toBe(1);
  });

  test("number filter empty value does not count as active", () => {
    const { filter } = setup();
    filter.applyFilter("age", { type: "number", value: "" });
    expect(filter.isColumnFiltered("age")).toBe(false);
  });

  test("number filter without any constraint does not count as active", () => {
    const { filter } = setup();
    filter.applyFilter("age", { type: "number" });
    expect(filter.isColumnFiltered("age")).toBe(false);
  });

  test("text filter empty value does not count as active", () => {
    const { filter } = setup();
    filter.applyFilter("name", { type: "text", value: "" });
    expect(filter.isColumnFiltered("name")).toBe(false);
  });

  test("clearFilter resets page to 1 in local mode", () => {
    const { filter, currentPage } = setup();
    filter.applyFilter("name", { type: "text", value: "Alice" });
    currentPage.value = 4;
    filter.clearFilter("name");
    expect(currentPage.value).toBe(1);
  });

  test("clearFilter without key resets page to 1 in local mode", () => {
    const { filter, currentPage } = setup();
    filter.applyFilter("name", { type: "text", value: "Alice" });
    currentPage.value = 4;
    filter.clearFilter();
    expect(currentPage.value).toBe(1);
  });

  test("clearFilter does not reset page in remote mode", () => {
    const { filter, currentPage } = setup({ remote: true });
    filter.applyFilter("name", { type: "text", value: "Alice" });
    currentPage.value = 4;
    filter.clearFilter("name");
    expect(currentPage.value).toBe(4);
  });
});
