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
