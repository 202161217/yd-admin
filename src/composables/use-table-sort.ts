import { computed, ref } from "vue";
import type { ComputedRef, Ref } from "vue";
import type { SortState, Column, SortMethod } from "../components/data-display/table/types";
import type { TableRow } from "../types";

export interface TableSortEmit {
  (e: "sort", key: string, order: "asc" | "desc" | null): void;
  (e: "sort-change", sortStates: SortState[]): void;
}

export interface UseTableSortReturn {
  sortStates: Ref<SortState[]>;
  sortedKeys: ComputedRef<string[]>;
  sortOrders: ComputedRef<Record<string, string>>;
  sortPriorities: ComputedRef<Record<string, number>>;
  sortedData: ComputedRef<TableRow[]>;
  handleSort: (key: string, event?: MouseEvent) => void;
  sortBy: (key: string, order: "asc" | "desc") => void;
  clearSort: () => void;
  isColumnSorted: (key: string) => boolean;
  getSortOrder: (key: string) => "asc" | "desc" | null;
}

export function useTableSort(
  getDataSource: () => TableRow[],
  isRemote: () => boolean,
  emit: TableSortEmit,
  getColumns?: () => Column[],
): UseTableSortReturn {
  const sortStates = ref<SortState[]>([]);

  const sortedKeys = computed(() => sortStates.value.map((s) => s.key));

  const sortOrders = computed(() => {
    const map: Record<string, string> = {};
    for (const s of sortStates.value) map[s.key] = s.order || "asc";
    return map;
  });

  const sortPriorities = computed(() => {
    const map: Record<string, number> = {};
    for (const s of sortStates.value) map[s.key] = s.priority;
    return map;
  });

  // Find the sortMethod for a column key
  function getSortMethodForKey(key: string): SortMethod | undefined {
    if (!getColumns) return undefined;
    const columns = getColumns();
    // Search in flat + children
    function find(cols: Column[]): SortMethod | undefined {
      for (const col of cols) {
        if (col.key === key && col.sortMethod) return col.sortMethod;
        if (col.children?.length) {
          const found = find(col.children);
          if (found) return found;
        }
      }
      return undefined;
    }
    return find(columns);
  }

  // Default comparison with locale-aware string handling
  function defaultCompare(a: TableRow, b: TableRow, key: string): number {
    const valA = a[key];
    const valB = b[key];
    if (valA == null && valB == null) return 0;
    if (valA == null) return -1;
    if (valB == null) return 1;
    if (typeof valA === "string" && typeof valB === "string") {
      return valA.localeCompare(valB, undefined, { sensitivity: "base", numeric: true });
    }
    if (valA < valB) return -1;
    if (valA > valB) return 1;
    return 0;
  }

  // Cache for sorted data to avoid unnecessary array copies
  let _cachedDataSource: TableRow[] | null = null;
  let _cachedSortStates: SortState[] | null = null;
  let _cachedSortedData: TableRow[] | null = null;

  const sortedData = computed(() => {
    const dataSource = getDataSource();
    const currentSortStates = sortStates.value;

    // Fast path: check if both data source and sort states are unchanged
    if (
      dataSource === _cachedDataSource &&
      currentSortStates === _cachedSortStates &&
      _cachedSortedData !== null
    ) {
      return _cachedSortedData;
    }

    if (isRemote()) {
      _cachedDataSource = dataSource;
      _cachedSortStates = currentSortStates;
      _cachedSortedData = [...dataSource];
      return _cachedSortedData;
    }

    if (currentSortStates.length === 0) {
      _cachedDataSource = dataSource;
      _cachedSortStates = currentSortStates;
      _cachedSortedData = [...dataSource];
      return _cachedSortedData;
    }

    const data = [...dataSource];
    data.sort((a, b) => {
      for (const state of currentSortStates) {
        if (!state.key || state.order === null) continue;

        // Use custom sortMethod if provided on the column
        const customSort = getSortMethodForKey(state.key);
        let result: number;
        if (customSort) {
          result = customSort(a, b);
        } else {
          result = defaultCompare(a, b, state.key);
        }

        if (result !== 0) return state.order === "asc" ? result : -result;
      }
      return 0;
    });

    _cachedDataSource = dataSource;
    _cachedSortStates = currentSortStates;
    _cachedSortedData = data;
    return data;
  });

  function handleSort(key: string, event?: MouseEvent) {
    const isMultiSort = event?.shiftKey;

    if (isMultiSort) {
      const existingIndex = sortStates.value.findIndex((s) => s.key === key);
      if (existingIndex >= 0) {
        const existing = sortStates.value[existingIndex]!;
        if (existing.order === null) {
          sortStates.value = sortStates.value.map((s, i) =>
            i === existingIndex ? { ...s, order: "asc" as const } : s,
          );
        } else if (existing.order === "asc") {
          sortStates.value = sortStates.value.map((s, i) =>
            i === existingIndex ? { ...s, order: "desc" as const } : s,
          );
        } else {
          sortStates.value = sortStates.value.filter((_, i) => i !== existingIndex);
        }
      } else {
        sortStates.value = [
          ...sortStates.value,
          { key, order: "asc" as const, priority: sortStates.value.length + 1 },
        ];
      }
    } else {
      const existingIndex = sortStates.value.findIndex((s) => s.key === key);
      if (existingIndex >= 0) {
        const existing = sortStates.value[existingIndex]!;
        if (existing.order === "asc") {
          sortStates.value = sortStates.value.map((s, i) =>
            i === existingIndex ? { ...s, order: "desc" as const } : s,
          );
        } else {
          sortStates.value = sortStates.value.filter((_, i) => i !== existingIndex);
        }
      } else {
        sortStates.value = [{ key, order: "asc", priority: 1 }];
      }
    }

    sortStates.value = sortStates.value.map((s, i) => ({ ...s, priority: i + 1 }));

    const currentOrder = sortStates.value.find((s) => s.key === key)?.order ?? null;
    emit("sort", key, currentOrder);
    emit("sort-change", sortStates.value);
  }

  function sortBy(key: string, order: "asc" | "desc") {
    sortStates.value = [{ key, order, priority: 1 }];
    emit("sort", key, order);
    emit("sort-change", sortStates.value);
  }

  function clearSort() {
    sortStates.value = [];
    emit("sort-change", []);
  }

  function isColumnSorted(key: string): boolean {
    return sortStates.value.some((s) => s.key === key && s.order !== null);
  }

  function getSortOrder(key: string): "asc" | "desc" | null {
    const state = sortStates.value.find((s) => s.key === key);
    return state?.order || null;
  }

  return {
    sortStates,
    sortedKeys,
    sortOrders,
    sortPriorities,
    sortedData,
    handleSort,
    sortBy,
    clearSort,
    isColumnSorted,
    getSortOrder,
  };
}
