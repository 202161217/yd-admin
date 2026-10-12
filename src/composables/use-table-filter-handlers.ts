/**
 * useTableFilterHandlers — Filter event handler wrappers for YdTable
 *
 * Wraps useTableFilter's raw methods into template-friendly event handlers
 * and manages the click-outside close behavior.
 */

import type { ComputedRef, Ref } from "vue";
import type { FilterState } from "../components/data-display/table/types";

// ============================================================
// Types
// ============================================================

interface UseTableFilterHandlersOptions {
  /** Filter states ref from useTableFilter */
  filterStates: Ref<Record<string, FilterState>>;
  /** Active filter column ref */
  activeFilterColumn: Ref<string | null>;
  /** Pre-computed active filter count from useTableFilter */
  activeFilterCount: ComputedRef<number>;
  /** Apply filter method from useTableFilter */
  applyFilter: (key: string, state: FilterState) => void;
  /** Clear filter method from useTableFilter */
  clearFilter: (key: string) => void;
  /** Clear all filters method from useTableFilter */
  clearAllFilters: () => void;
  /** Reset-to-default method from useTableFilter */
  resetFilter: (key?: string) => void;
  /** Namespace function for CSS classes */
  e: (className: string) => string;
}

interface UseTableFilterHandlersReturn {
  /** Active filter count (number of active filters) */
  activeFilterCount: ComputedRef<number>;
  /** Clear all filters */
  handleClearAllFilters: () => void;
  /** Apply current filter and close dropdown */
  handleApplyFilter: () => void;
  /** Clear a specific filter and close dropdown */
  handleClearFilter: (key: string) => void;
  /** Reset a specific filter to its column default and close dropdown */
  handleResetFilter: (key: string) => void;
  /** Update filter operator */
  handleUpdateFilterOperator: (key: string, operator: string) => void;
  /** Update filter value */
  handleUpdateFilterValue: (key: string, value: string) => void;
  /** Update filter min (number type) */
  handleUpdateFilterMin: (key: string, value: string) => void;
  /** Update filter max (number type) */
  handleUpdateFilterMax: (key: string, value: string) => void;
  /** Update filter date range start (date type) */
  handleUpdateFilterDateStart: (key: string, value: string) => void;
  /** Update filter date range end (date type) */
  handleUpdateFilterDateEnd: (key: string, value: string) => void;
  /** Click-outside handler for closing filter dropdown */
  handleFilterOutsideClick: (event: MouseEvent) => void;
}

/**
 * 组装日期区间。两端都为空时返回 `undefined` ——
 * 避免在 `filter-change` 载荷里留下 `{ start: undefined, end: undefined }` 空壳，
 * 否则下游（远程 `loadData`）看到「有 dateRange」却两端皆空。
 */
function buildDateRange(
  start: string | undefined,
  end: string | undefined,
): FilterState["dateRange"] {
  return start || end ? { start, end } : undefined;
}

// ============================================================
// Composable
// ============================================================

export function useTableFilterHandlers(
  options: UseTableFilterHandlersOptions,
): UseTableFilterHandlersReturn {
  // Use pre-computed count from useTableFilter — no duplicate iteration
  const { activeFilterCount } = options;

  function handleClearAllFilters() {
    options.clearAllFilters();
  }

  function handleApplyFilter() {
    if (!options.activeFilterColumn.value) return;
    const key = options.activeFilterColumn.value;
    const state = options.filterStates.value[key];
    if (state) options.applyFilter(key, state);
    options.activeFilterColumn.value = null;
  }

  function handleClearFilter(key: string) {
    options.clearFilter(key);
    options.activeFilterColumn.value = null;
  }

  function handleResetFilter(key: string) {
    options.resetFilter(key);
    options.activeFilterColumn.value = null;
  }

  function handleUpdateFilterOperator(key: string, operator: string) {
    const state = options.filterStates.value[key];
    if (state)
      options.applyFilter(key, { ...state, operator: operator as FilterState["operator"] });
  }

  function handleUpdateFilterValue(key: string, value: string) {
    const state = options.filterStates.value[key];
    const type = state?.type || "text";
    options.applyFilter(key, { key, type, value });
  }

  function handleUpdateFilterMin(key: string, value: string) {
    const state = options.filterStates.value[key];
    const { type: _type, key: _key, ...rest } = state ?? {};
    options.applyFilter(key, {
      ...rest,
      key,
      type: "number",
      min: value ? Number(value) : undefined,
    });
  }

  function handleUpdateFilterMax(key: string, value: string) {
    const state = options.filterStates.value[key];
    const { type: _type, key: _key, ...rest } = state ?? {};
    options.applyFilter(key, {
      ...rest,
      key,
      type: "number",
      max: value ? Number(value) : undefined,
    });
  }

  function handleUpdateFilterDateStart(key: string, value: string) {
    const prev = options.filterStates.value[key]?.dateRange;
    options.applyFilter(key, {
      key,
      type: "date",
      dateRange: buildDateRange(value || undefined, prev?.end),
    });
  }

  function handleUpdateFilterDateEnd(key: string, value: string) {
    const prev = options.filterStates.value[key]?.dateRange;
    options.applyFilter(key, {
      key,
      type: "date",
      dateRange: buildDateRange(prev?.start, value || undefined),
    });
  }

  function handleFilterOutsideClick(event: MouseEvent) {
    if (!options.activeFilterColumn.value) return;
    const target = event.target as HTMLElement;
    if (
      !target.closest(`.${options.e("filter-dropdown")}`) &&
      !target.closest(`.${options.e("filter-btn")}`)
    ) {
      options.activeFilterColumn.value = null;
    }
  }

  return {
    activeFilterCount,
    handleClearAllFilters,
    handleApplyFilter,
    handleClearFilter,
    handleResetFilter,
    handleUpdateFilterOperator,
    handleUpdateFilterValue,
    handleUpdateFilterMin,
    handleUpdateFilterMax,
    handleUpdateFilterDateStart,
    handleUpdateFilterDateEnd,
    handleFilterOutsideClick,
  };
}
