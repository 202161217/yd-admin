/**
 * useTableFilterHandlers 测试 — 应用/清除/更新筛选、outside click 关闭与计数透传。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { computed, ref } from "vue";
import { useTableFilterHandlers } from "../src/composables/use-table-filter-handlers";
import type { FilterState } from "../src/components/data-display/table/types";

function makeState(key: string, overrides: Partial<FilterState> = {}): FilterState {
  return { key, type: "text", ...overrides };
}

function setup() {
  const filterStates = ref<Record<string, FilterState>>({
    name: makeState("name", { operator: "contains", value: "a" }),
    age: makeState("age", { type: "number", min: 1, max: 9 }),
  });
  const activeFilterColumn = ref<string | null>("name");
  const activeFilterCount = computed(() => Object.keys(filterStates.value).length);
  const applyFilter = vi.fn();
  const clearFilter = vi.fn();
  const clearAllFilters = vi.fn();
  const e = (c: string) => `yd-table__${c}`;
  const api = useTableFilterHandlers({
    filterStates,
    activeFilterColumn,
    activeFilterCount,
    applyFilter,
    clearFilter,
    clearAllFilters,
    e,
  });
  return { api, filterStates, activeFilterColumn, applyFilter, clearFilter, clearAllFilters, e };
}

function makeClickIn(container: HTMLElement): MouseEvent {
  const target = document.createElement("span");
  container.appendChild(target);
  const e = new MouseEvent("click");
  target.dispatchEvent(e);
  return e;
}

describe("useTableFilterHandlers", () => {
  test("exposes the pre-computed activeFilterCount", () => {
    const { api } = setup();
    expect(api.activeFilterCount.value).toBe(2);
  });

  test("handleClearAllFilters delegates", () => {
    const { api, clearAllFilters } = setup();
    api.handleClearAllFilters();
    expect(clearAllFilters).toHaveBeenCalledTimes(1);
  });

  test("handleApplyFilter applies the active column state and closes", () => {
    const { api, applyFilter, activeFilterColumn } = setup();
    api.handleApplyFilter();
    expect(applyFilter).toHaveBeenCalledWith(
      "name",
      makeState("name", { operator: "contains", value: "a" }),
    );
    expect(activeFilterColumn.value).toBeNull();
  });

  test("handleApplyFilter no-ops without an active column", () => {
    const { api, applyFilter, activeFilterColumn } = setup();
    activeFilterColumn.value = null;
    api.handleApplyFilter();
    expect(applyFilter).not.toHaveBeenCalled();
  });

  test("handleClearFilter clears the key and closes", () => {
    const { api, clearFilter, activeFilterColumn } = setup();
    api.handleClearFilter("age");
    expect(clearFilter).toHaveBeenCalledWith("age");
    expect(activeFilterColumn.value).toBeNull();
  });

  test("handleUpdateFilterOperator spreads existing state with new operator", () => {
    const { api, applyFilter, filterStates } = setup();
    api.handleUpdateFilterOperator("name", "equals");
    expect(applyFilter).toHaveBeenCalledWith(
      "name",
      makeState("name", { operator: "equals", value: "a" }),
    );
    expect(filterStates.value.name.operator).toBe("contains");
  });

  test("handleUpdateFilterValue normalizes to { key, type, value }", () => {
    const { api, applyFilter, filterStates } = setup();
    api.handleUpdateFilterValue("name", "hello");
    expect(applyFilter).toHaveBeenCalledWith("name", { key: "name", type: "text", value: "hello" });
    expect(filterStates.value.name.operator).toBe("contains");
  });

  test("handleUpdateFilterMin sets numeric min preserving other fields", () => {
    const { api, applyFilter, filterStates } = setup();
    api.handleUpdateFilterMin("age", "5");
    expect(applyFilter).toHaveBeenCalledWith(
      "age",
      makeState("age", { type: "number", min: 5, max: 9 }),
    );
    expect(filterStates.value.age.min).toBe(1);
  });

  test("handleUpdateFilterMax clears min to undefined when value is empty", () => {
    const { api, applyFilter } = setup();
    api.handleUpdateFilterMax("age", "");
    expect(applyFilter).toHaveBeenCalledWith(
      "age",
      makeState("age", { type: "number", min: 1, max: undefined }),
    );
  });

  test("handleUpdateFilterDateStart sets start and keeps the existing end", () => {
    const { api, applyFilter, filterStates } = setup();
    filterStates.value.date = makeState("date", {
      type: "date",
      dateRange: { end: "2026-03-31" },
    });
    api.handleUpdateFilterDateStart("date", "2026-01-01");
    const payload = applyFilter.mock.calls[0]![1] as FilterState;
    expect(payload.type).toBe("date");
    expect(payload.dateRange).toEqual({ start: "2026-01-01", end: "2026-03-31" });
  });

  test("handleUpdateFilterDateEnd sets end and keeps the existing start", () => {
    const { api, applyFilter, filterStates } = setup();
    filterStates.value.date = makeState("date", {
      type: "date",
      dateRange: { start: "2026-01-01" },
    });
    api.handleUpdateFilterDateEnd("date", "2026-03-31");
    const payload = applyFilter.mock.calls[0]![1] as FilterState;
    expect(payload.dateRange).toEqual({ start: "2026-01-01", end: "2026-03-31" });
  });

  test("清空两端后 dateRange 整体消失（不在载荷里留空壳）", () => {
    const { api, applyFilter, filterStates } = setup();
    filterStates.value.date = makeState("date", {
      type: "date",
      dateRange: { start: "2026-01-01" },
    });
    api.handleUpdateFilterDateStart("date", "");
    const payload = applyFilter.mock.calls[0]![1] as FilterState;
    expect(payload.dateRange).toBeUndefined();
    expect(payload.type).toBe("date");
  });

  test("无既有状态时日期 handler 也能工作", () => {
    const { api, applyFilter } = setup();
    api.handleUpdateFilterDateEnd("created", "2026-12-31");
    const payload = applyFilter.mock.calls[0]![1] as FilterState;
    expect(payload.dateRange).toEqual({ start: undefined, end: "2026-12-31" });
  });

  test("filter outside click closes when target is outside dropdown and button", () => {
    const { api, activeFilterColumn } = setup();
    const e = makeClickIn(document.body);
    api.handleFilterOutsideClick(e);
    expect(activeFilterColumn.value).toBeNull();
  });

  test("filter outside click keeps open when target is inside the dropdown", () => {
    const { api, activeFilterColumn, e } = setup();
    const panel = document.createElement("div");
    panel.className = e("filter-dropdown");
    const ev = makeClickIn(panel);
    api.handleFilterOutsideClick(ev);
    expect(activeFilterColumn.value).toBe("name");
  });

  test("filter outside click keeps open when target is the filter button", () => {
    const { api, activeFilterColumn, e } = setup();
    const btn = document.createElement("div");
    btn.className = e("filter-btn");
    const ev = makeClickIn(btn);
    api.handleFilterOutsideClick(ev);
    expect(activeFilterColumn.value).toBe("name");
  });

  test("filter outside click no-ops when no column is active", () => {
    const { api, activeFilterColumn } = setup();
    activeFilterColumn.value = null;
    const ev = new MouseEvent("click");
    document.dispatchEvent(ev);
    api.handleFilterOutsideClick(ev);
    expect(activeFilterColumn.value).toBeNull();
  });
});
