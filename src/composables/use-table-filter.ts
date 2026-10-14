/**
 * useTableFilter — Table column filter state management composable
 *
 * Manages per-column filter state (text, number, select, date),
 * provides helper methods for toggling dropdowns and computing
 * unique filter values from the data source.
 */

import { computed, ref } from "vue";
import type { ComputedRef, Ref } from "vue";
import type { ColumnFilterType, FilterState } from "../components/data-display/table/types";
import type { TableRow } from "../types";
import { hasDateRangeConstraint } from "./table-date-value.js";

export type { FilterState } from "../components/data-display/table/types";

export interface UseTableFilterColumn {
  key: string;
  filterable?: boolean;
  /** 与 `Column.filterType` 同源（`ColumnFilterType`） */
  filterType?: ColumnFilterType;
  filterOptions?: Array<{ label: string; value: string | number }>;
  /** 「重置」该列筛选时的目标状态（未声明则重置为清空） */
  filterDefault?: Partial<Omit<FilterState, "key">>;
}

/**
 * 深拷贝一个筛选状态。
 *
 * ⚠️ 必须深拷贝：`filterDefault` 是**列声明**上的对象，`dateRange` / `selectedValues`
 * 是嵌套结构。若直接把声明对象（或其浅拷贝）塞进 `filterStates`，面板改筛选值就会
 * **反向污染列声明** —— 之后再「重置」拿到的是被改过的「默认值」，且这种污染
 * 不报错、只在下一次重置时以错误结果显现。
 */
function cloneFilterState(
  state: Partial<Omit<FilterState, "key">> | undefined,
  key: string,
): FilterState | undefined {
  if (!state) return undefined;
  const cloned: FilterState = { key, type: state.type ?? "text" };
  if (state.operator !== undefined) cloned.operator = state.operator;
  if (state.value !== undefined) cloned.value = state.value;
  if (state.min !== undefined) cloned.min = state.min;
  if (state.max !== undefined) cloned.max = state.max;
  if (state.dateRange !== undefined) cloned.dateRange = { ...state.dateRange };
  if (state.selectedValues !== undefined) cloned.selectedValues = [...state.selectedValues];
  return cloned;
}

/** 深拷贝整份筛选状态表（用于「重置」前的快照）。 */
function cloneFilterStates(states: Record<string, FilterState>): Record<string, FilterState> {
  const out: Record<string, FilterState> = {};
  for (const [key, state] of Object.entries(states)) {
    const cloned = cloneFilterState(state, key);
    if (cloned) out[key] = cloned;
  }
  return out;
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
  /**
   * 重置筛选：把 `key` 列（省略则全部列）恢复到 `Column.filterDefault`；
   * 该列未声明 `filterDefault` 时等价于清空。
   */
  resetFilter: (key?: string) => void;
  /**
   * 恢复筛选：撤销上一次 {@link resetFilter}（回到重置前的状态）。
   * 无可用快照时为空操作。
   */
  recoverFilter: (key?: string) => void;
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

  /**
   * 「重置」前的状态快照（供 `recoverFilter` 撤销）。
   *
   * 只在 `resetFilter` 里写入；**任何其它筛选变更都会把它清空** ——
   * 状态已经往前走，此时再「恢复」到更早的重置点会覆盖用户刚做的操作。
   */
  const preResetSnapshot = ref<Record<string, FilterState> | null>(null);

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
      return (
        state.min !== undefined ||
        state.max !== undefined ||
        (state.value !== undefined && state.value !== "")
      );
    // ⚠️ 日期筛选只认 `dateRange`，且判定与「激活闸门」/匹配器**同源**
    //    （共用 `hasDateRangeConstraint`）。若这里各写一份，区间筛选会不计入
    //    「已启用 N 个筛选条件」徽标，`getActiveFilterCount()` 也会少算。
    if (state.type === "date") return hasDateRangeConstraint(state.dateRange);
    // ⚠️ text / number 的口径必须与数据管线的激活闸门**逐字一致**
    //    （`src/composables/use-table-data-pipeline.ts` 的 filteredData 过滤器）：
    //    原先的 `!!state.value` 把数字 `0` 当成「没填」，徽标与
    //    「已启用 N 个筛选条件」少算，而筛选其实在生效（数据已被过滤）。
    return state.value !== undefined && state.value !== "";
  }

  const uniqueValuesCache = computed(() => {
    const map = new Map<string, unknown[]>();
    const seenMap = new Map<string, Set<unknown>>();
    // 枚举范围收敛到「可筛选列」：筛选下拉只会为 `filterable` 列取值
    // （见 table.vue 的 `filterOptions`：仅 `col.filterable && filterType === "select"` 才调用），
    // 宽表下可避免逐行扫描全部字段。
    // 未声明任何可筛选列时（如直接单测本 composable）退化为遍历行自身的全部键，
    // 以保持既有语义 —— `getUniqueValues` 对任意行字段仍返回其去重值。
    const filterableKeys = options.columns.value
      .filter((col) => col.filterable)
      .map((col) => col.key);
    const restrictToFilterable = filterableKeys.length > 0;
    for (const row of options.dataSource.value) {
      const keys = restrictToFilterable ? filterableKeys : Object.keys(row);
      for (const key of keys) {
        // 行上不存在的键不参与枚举（与 `Object.keys(row)` 的原语义一致）
        if (!Object.prototype.hasOwnProperty.call(row, key)) continue;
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
    preResetSnapshot.value = null;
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
    preResetSnapshot.value = null;
    // 与 applyFilter / clearAllFilters / resetFilter 同口径：撤销筛选后结果集
    // 变大，非远程模式下必须回到第 1 页，否则可能停在已越界的空页上。
    if (!options.remote.value) {
      options.getCurrentPage().value = 1;
    }
    emit("filter-change", filterStates.value);
  }

  function clearAllFilters() {
    filterStates.value = {};
    preResetSnapshot.value = null;
    if (!options.remote.value) {
      options.getCurrentPage().value = 1;
    }
    emit("filter-change", filterStates.value);
  }

  // ==================== Reset / Recover ====================

  /** 取某列的「重置目标状态」；该列未声明 `filterDefault` 时返回 `undefined`（= 清空）。 */
  function buildResetState(key: string): FilterState | undefined {
    const column = options.columns.value.find((col) => col.key === key);
    if (!column?.filterDefault) return undefined;
    // `type` 缺省时回落到列声明的 `filterType`，再回落到 `text`
    return cloneFilterState({ type: column.filterType ?? "text", ...column.filterDefault }, key);
  }

  function resetFilter(key?: string) {
    preResetSnapshot.value = cloneFilterStates(filterStates.value);
    if (key) {
      const next = buildResetState(key);
      if (next) {
        filterStates.value = { ...filterStates.value, [key]: next };
      } else {
        const { [key]: _removed, ...rest } = filterStates.value;
        filterStates.value = rest;
      }
    } else {
      // 全部重置：声明了 `filterDefault` 的列回到默认值，其余列清空
      const next: Record<string, FilterState> = {};
      for (const column of options.columns.value) {
        const state = buildResetState(column.key);
        if (state) next[column.key] = state;
      }
      filterStates.value = next;
    }
    if (!options.remote.value) {
      options.getCurrentPage().value = 1;
    }
    emit("filter-change", filterStates.value);
  }

  function recoverFilter(key?: string) {
    const snapshot = preResetSnapshot.value;
    if (!snapshot) return;
    if (key) {
      // 按列恢复：快照保留，其它列仍可继续恢复
      const restored = snapshot[key];
      const { [key]: _removed, ...rest } = filterStates.value;
      filterStates.value = restored ? { ...rest, [key]: cloneFilterState(restored, key)! } : rest;
    } else {
      // 整体恢复：一次性撤销，快照被消费
      filterStates.value = cloneFilterStates(snapshot);
      preResetSnapshot.value = null;
    }
    if (!options.remote.value) {
      options.getCurrentPage().value = 1;
    }
    emit("filter-change", filterStates.value);
  }

  function toggleSelectValue(key: string, value: unknown) {
    const current = filterStates.value[key]?.selectedValues || [];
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
    resetFilter,
    recoverFilter,
    toggleSelectValue,
    selectAllValues,
    clearSelectValues,
    activeFilterCount,
    getActiveFilterCount,
  };
}
