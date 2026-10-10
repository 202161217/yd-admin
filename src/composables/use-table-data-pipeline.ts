/**
 * useTableDataPipeline — Data computation pipeline for YdTable
 *
 * Chains sort → filter → pagination (or tree flat → display),
 * producing `filteredData`, `total`, `totalPages`, and `displayData`.
 */

import { computed, ref } from "vue";
import type { ComputedRef, Ref } from "vue";
import type { FilterState } from "../components/data-display/table/types";
import type { TableRow } from "../types";

// ============================================================
// Types
// ============================================================

interface UseTableDataPipelineOptions {
  /** Shared internal mutable data ref (owned by the caller) */
  internalData: Ref<TableRow[]>;
  /** Remote mode flag */
  remote: ComputedRef<boolean>;
  /** Pagination enabled flag */
  pagination: ComputedRef<boolean>;
  /** Page size prop value */
  pageSize: number;
  /** Tree config (truthy = tree mode, no pagination) */
  treeConfig: ComputedRef<unknown>;
  /** Flattened tree data (from useTableTree) */
  treeFlatData: ComputedRef<TableRow[]>;
  /** Sorted data from sort composable */
  sortedData: ComputedRef<TableRow[]>;
  /** Filter states from filter composable */
  filterStates: ComputedRef<Record<string, FilterState>>;
  /** Remote total prop */
  remoteTotal: number;
  /** External currentPage ref (optional - if provided, enables external control) */
  externalCurrentPage?: Ref<number>;
  /** External pageSize ref (optional - if provided, enables external control) */
  externalPageSize?: Ref<number>;
}

export interface UseTableDataPipelineReturn {
  /** Filtered data (after sort, before pagination) */
  filteredData: ComputedRef<TableRow[]>;
  /** Total row count (filtered or remote) */
  total: ComputedRef<number>;
  /** Total pages */
  totalPages: ComputedRef<number>;
  /** Final display data (after pagination) */
  displayData: ComputedRef<TableRow[]>;
  /** Current page (1-indexed) */
  currentPage: Ref<number>;
  /** Local page size (may change via size changer) */
  localPageSize: Ref<number>;
  /** Pagination handler */
  handlePageChange: (page: number) => void;
  /** Page size change handler */
  handlePageSizeChange: (size: number) => void;
}

// ============================================================
// Composable
// ============================================================

export function useTableDataPipeline(
  options: UseTableDataPipelineOptions,
  emitUpdate: (e: "update:currentPage", page: number) => void,
  emitPageSizeUpdate: (e: "update:currentPageSize", size: number) => void,
): UseTableDataPipelineReturn {
  // Use external refs if provided, otherwise create internal refs
  const currentPage = options.externalCurrentPage ?? ref(1);
  const localPageSize = options.externalPageSize ?? ref(options.pageSize);

  // ==================== Filtered Data ====================

  // Cache for filter results to avoid unnecessary recomputation
  let _lastFilterKey = "";
  let _lastSortedData: TableRow[] | null = null;
  let _cachedFilteredData: TableRow[] | null = null;

  const filteredData = computed(() => {
    if (options.remote.value) return options.sortedData.value;

    const activeFilters = Object.values(options.filterStates.value).filter((f) => {
      if (f.type === "select") return f.selectedValues && f.selectedValues.length > 0;
      if (f.type === "number") {
        if (f.min !== undefined || f.max !== undefined) return true;
        return f.value !== undefined && f.value !== "";
      }
      if (f.type === "text") return f.value !== undefined && f.value !== "";
      if (f.type === "date") return f.value !== undefined && f.value !== "";
      return false;
    });

    if (activeFilters.length === 0) {
      const newData = options.sortedData.value;
      _lastFilterKey = "";
      _lastSortedData = newData;
      if (_cachedFilteredData !== newData) {
        _cachedFilteredData = newData;
      }
      return newData;
    }

    // Create stable cache key from active filter values
    const filterKey = activeFilters
      .map((f) => {
        if (f.type === "select") return `${f.key}:${f.selectedValues?.join(",")}`;
        if (f.type === "number") return `${f.key}:${f.min}-${f.max}:${f.value}`;
        return `${f.key}:${f.value}:${f.operator || "contains"}`;
      })
      .join("|");

    const currentSortedData = options.sortedData.value;

    // Fast path: check if filter key and sorted data are unchanged
    if (
      filterKey === _lastFilterKey &&
      currentSortedData === _lastSortedData &&
      _cachedFilteredData !== null
    ) {
      return _cachedFilteredData;
    }

    // Split active filters: `select` is an exact value-set match and can be sped
    // up with an inverted index; the rest (number/text/date) still need a scan.
    const selectFilters = activeFilters.filter(
      (f) => f.type === "select" && f.selectedValues && f.selectedValues.length > 0,
    );
    const hasNonSelect = activeFilters.some((f) => f.type !== "select");
    const rowCount = currentSortedData.length;

    // ---------------------------------------------------------
    // Inverted index (select only): 列 -> 值 -> 命中「行下标」集合
    //
    // 索引把 currentSortedData 的「行下标」映射到该行在对应列上的单元格值。
    // 因为下标是相对 currentSortedData 的位置，一旦 data / 输入源变化导致
    // sortedData 产生全新数组引用，本 computed 会重跑，因此这里总会重建索引；
    // 而当 fast-path 缓存命中（引用未变）时直接返回缓存结果，不会用到过期索引。
    // 索引键用 Map 的 SameValueZero 比较，与原先 Set.has 的成员比较语义完全一致。
    // ---------------------------------------------------------
    const selectIndex = new Map<string, Map<string | number, Set<number>>>();
    if (selectFilters.length > 0) {
      for (const f of selectFilters) {
        if (!selectIndex.has(f.key)) selectIndex.set(f.key, new Map());
      }
      for (let pos = 0; pos < rowCount; pos++) {
        const row = currentSortedData[pos];
        if (row === undefined) continue;
        for (const f of selectFilters) {
          const valueMap = selectIndex.get(f.key)!;
          let positions = valueMap.get(row[f.key] as string | number);
          if (!positions) {
            positions = new Set<number>();
            valueMap.set(row[f.key] as string | number, positions);
          }
          positions.add(pos);
        }
      }
    }

    // Each select filter → the set of row positions matching ANY selected value
    // (union across values), i.e. the same OR-within-a-filter semantics as before.
    const selectPositionSets: Set<number>[] = [];
    for (const f of selectFilters) {
      const valueMap = selectIndex.get(f.key)!;
      const positions = new Set<number>();
      for (const v of f.selectedValues!) {
        const hits = valueMap.get(v);
        if (hits) for (const p of hits) positions.add(p);
      }
      selectPositionSets.push(positions);
    }

    // Replicates the original per-filter semantics for the non-select types
    // (text substring / number range / date substring) exactly.
    const matchesNonSelect = (row: TableRow, filter: FilterState): boolean => {
      const cellValue = row[filter.key];
      let strValue = "";
      if (cellValue != null) {
        strValue =
          typeof cellValue === "object"
            ? JSON.stringify(cellValue)
            : // oxlint-disable-next-line typescript/no-base-to-string -- objects are handled above; oxlint cannot narrow `unknown` through the typeof guard
              String(cellValue);
      }
      const numValue = cellValue != null ? Number(cellValue) : NaN;

      if (filter.type === "number") {
        if (filter.min !== undefined && (isNaN(numValue) || numValue < filter.min)) return false;
        if (filter.max !== undefined && (isNaN(numValue) || numValue > filter.max)) return false;
        if (
          filter.value !== undefined &&
          filter.value !== "" &&
          filter.min === undefined &&
          filter.max === undefined
        ) {
          const filterNum = Number(filter.value);
          if (isNaN(numValue) || numValue !== filterNum) return false;
        }
        return true;
      }
      if (filter.type === "text") {
        const filterStr = String(filter.value).toLowerCase();
        const operator = filter.operator || "contains";
        switch (operator) {
          case "contains":
            return strValue.toLowerCase().includes(filterStr);
          case "equals":
            return strValue.toLowerCase() === filterStr;
          case "startsWith":
            return strValue.toLowerCase().startsWith(filterStr);
          case "endsWith":
            return strValue.toLowerCase().endsWith(filterStr);
          default:
            return true;
        }
      }
      if (filter.type === "date") {
        const filterDate = String(filter.value);
        if (filterDate && !strValue.includes(filterDate)) return false;
        return true;
      }
      return true;
    };

    const intersectSets = (a: Set<number>, b: Set<number>): Set<number> => {
      const out = new Set<number>();
      const [small, big] = a.size <= b.size ? [a, b] : [b, a];
      for (const v of small) if (big.has(v)) out.add(v);
      return out;
    };

    const nonSelectFilters = activeFilters.filter((f) => f.type !== "select");

    let result: TableRow[];

    if (selectFilters.length === 0) {
      // No select filters → fall back to the original scan over every row.
      result = currentSortedData.filter((row) =>
        nonSelectFilters.every((f) => matchesNonSelect(row, f)),
      );
    } else {
      // Combined candidate = rows passing ALL select filters (AND across filters,
      // union within each filter). Order preserved by scanning positions ascending.
      let candidate: Set<number> = selectPositionSets[0]!;
      for (let i = 1; i < selectPositionSets.length; i++) {
        candidate = intersectSets(candidate, selectPositionSets[i]!);
      }

      if (!hasNonSelect) {
        // All active filters are select → pure set membership, no per-row scan.
        result = [];
        for (let pos = 0; pos < rowCount; pos++) {
          const row = currentSortedData[pos];
          if (row !== undefined && candidate.has(pos)) result.push(row);
        }
      } else {
        // Mixed → intersect select candidates with per-row non-select checks.
        result = [];
        for (let pos = 0; pos < rowCount; pos++) {
          if (!candidate.has(pos)) continue;
          const row = currentSortedData[pos];
          if (row === undefined) continue;
          if (nonSelectFilters.every((f) => matchesNonSelect(row, f))) result.push(row);
        }
      }
    }

    _lastFilterKey = filterKey;
    _lastSortedData = currentSortedData;
    _cachedFilteredData = result;
    return result;
  });

  // ==================== Total / Pagination ====================

  const total = computed(() => {
    if (options.remote.value) return options.remoteTotal;
    return filteredData.value.length;
  });

  const totalPages = computed(() => Math.ceil(total.value / localPageSize.value));

  const displayData = computed(() => {
    if (options.treeConfig.value) return options.treeFlatData.value;
    if (options.remote.value) return filteredData.value;
    if (!options.pagination.value) return filteredData.value;
    const start = (currentPage.value - 1) * localPageSize.value;
    return filteredData.value.slice(start, start + localPageSize.value);
  });

  // ==================== Page Handlers ====================

  function handlePageChange(page: number) {
    if (page < 1 || page > totalPages.value) return;
    currentPage.value = page;
    emitUpdate("update:currentPage", page);
  }

  function handlePageSizeChange(newPageSize: number) {
    localPageSize.value = newPageSize;
    currentPage.value = 1;
    emitPageSizeUpdate("update:currentPageSize", newPageSize);
    emitUpdate("update:currentPage", 1);
  }

  return {
    filteredData,
    total,
    totalPages,
    displayData,
    currentPage,
    localPageSize,
    handlePageChange,
    handlePageSizeChange,
  };
}
