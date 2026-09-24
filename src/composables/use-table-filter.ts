/**
 * useTableFilter — Table column filter state management composable
 *
 * Manages per-column filter state (text, number, select, date),
 * provides helper methods for toggling dropdowns and computing
 * unique filter values from the data source.
 */

import { computed, ref } from "vue";
import type { ComputedRef, Ref } from "vue";
import type { FilterState } from "../components/data-display/table/types";
import type { TableRow } from "../types";

export type { FilterState } from "../components/data-display/table/types";

export interface UseTableFilterColumn {
  key: string;
  filterable?: boolean;
  filterType?: "text" | "number" | "select" | "date";
  filterOptions?: Array<{ label: string; value: string | number }>;
}

interface UseTableFilterOptions {
  columns: ComputedRef<UseTableFilterColumn[]>;
  dataSource: ComputedRef<TableRow[]>;
  remote: ComputedRef<boolean>;
  /** Getter function to avoid TDZ - currentPage is declared after useTableFilter call */
  getCurrentPage: () => Ref<number>;
  e: (className: string) => string;
}

export interface UseTableFilterReturn {
  filterStates: Ref<Record<string, FilterState>>;
  activeFilterColumn: Ref<string | null>;
  filterDropdownRef: Ref<HTMLElement | null>;
  toggleFilterDropdown: (key: string) => void;
  getFilterState: (key: string) => FilterState | undefined;
  isColumnFiltered: (key: string) => boolean;
  getUniqueValues: (key: string) => unknown[];
  applyFilter: (key: string, filter: Partial<FilterState>) => void;
  clearFilter: (key?: string) => void;
  clearAllFilters: () => void;
  toggleSelectValue: (key: string, value: unknown) => void;
  selectAllValues: (key: string) => void;
  clearSelectValues: (key: string) => void;
  activeFilterCount: ComputedRef<number>;
  getActiveFilterCount: () => number;
}

export function useTableFilter(
  options: UseTableFilterOptions,
  emit: (e: "filter-change", filterStates: Record<string, FilterState>) => void,
): UseTableFilterReturn {
  /** All active filter states keyed by column key */
  const filterStates = ref<Record<string, FilterState>>({});

  /** Column key currently showing its filter dropdown */
  const activeFilterColumn = ref<string | null>(null);

  /** Template ref for the active filter dropdown element */
  const filterDropdownRef = ref<HTMLElement | null>(null);

  // ==================== Dropdown Toggle ====================

  function toggleFilterDropdown(key: string) {
    activeFilterColumn.value = activeFilterColumn.value === key ? null : key;
  }

  // ==================== Read Helpers ====================

  function getFilterState(key: string): FilterState | undefined {
    return filterStates.value[key];
  }

  function isColumnFiltered(key: string): boolean {
    const state = filterStates.value[key];
    if (!state) return false;
    if (state.type === "select") return (state.selectedValues?.length ?? 0) > 0;
    if (state.type === "number")
      return state.min !== undefined || state.max !== undefined || !!state.value;
    return !!state.value;
  }

  const uniqueValuesCache = computed(() => {
    const map = new Map<string, unknown[]>();
    const seenMap = new Map<string, Set<unknown>>();
    for (const row of options.dataSource.value) {
      for (const key of Object.keys(row)) {
        if (!map.has(key)) {
          map.set(key, []);
          seenMap.set(key, new Set());
        }
        const val = row[key];
        const seen = seenMap.get(key)!;
        if (!seen.has(val)) {
          seen.add(val);
          map.get(key)!.push(val);
        }
      }
    }
    return map;
  });

  function getUniqueValues(key: string): unknown[] {
    return uniqueValuesCache.value.get(key) || [];
  }

  // ==================== Filter Mutation ====================

  function applyFilter(key: string, filter: Partial<FilterState>) {
    filterStates.value = {
      ...filterStates.value,
      [key]: {
        ...filterStates.value[key],
        ...filter,
        key,
      } as FilterState,
    };
    if (!options.remote.value) {
      options.getCurrentPage().value = 1;
    }
    emit("filter-change", filterStates.value);
  }

  function clearFilter(key?: string) {
    if (key) {
      const { [key]: _removed, ...rest } = filterStates.value;
      filterStates.value = rest;
    } else {
      filterStates.value = {};
    }
    emit("filter-change", filterStates.value);
  }

  function clearAllFilters() {
    filterStates.value = {};
    if (!options.remote.value) {
      options.getCurrentPage().value = 1;
    }
    emit("filter-change", filterStates.value);
  }

  function toggleSelectValue(key: string, value: unknown) {
    const current = (filterStates.value[key]?.selectedValues || []) as (string | number)[];
    const val = value as string | number;
    const idx = current.indexOf(val);
    const newValues = idx >= 0 ? current.filter((v) => v !== val) : [...current, val];
    applyFilter(key, { type: "select", selectedValues: newValues });
  }

  function selectAllValues(key: string) {
    const allValues = getUniqueValues(key) as (string | number)[];
    applyFilter(key, { type: "select", selectedValues: allValues });
  }

  function clearSelectValues(key: string) {
    applyFilter(key, { type: "select", selectedValues: [] });
  }

  /** Cached count of active filters — avoids O(n) scan on every call */
  const activeFilterCount = computed(() => {
    let count = 0;
    for (const key of Object.keys(filterStates.value)) {
      if (isColumnFiltered(key)) count++;
    }
    return count;
  });

  /** Backward-compatible function wrapper for external API (defineExpose) */
  function getActiveFilterCount(): number {
    return activeFilterCount.value;
  }

  // ==================== Return ====================

  return {
    filterStates,
    activeFilterColumn,
    filterDropdownRef,
    toggleFilterDropdown,
    getFilterState,
    isColumnFiltered,
    getUniqueValues,
    applyFilter,
    clearFilter,
    clearAllFilters,
    toggleSelectValue,
    selectAllValues,
    clearSelectValues,
    activeFilterCount,
    getActiveFilterCount,
  };
}
