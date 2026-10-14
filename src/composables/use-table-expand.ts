/**
 * useTableExpand — Row expand/collapse state management for YdTable
 *
 * Tracks which rows are expanded and provides toggle helpers.
 */

import { computed, ref, triggerRef } from "vue";
import type { ComputedRef, Ref } from "vue";
import type { TableRow } from "../types";

// ============================================================
// Types
// ============================================================

interface UseTableExpandOptions {
  /** Getter for current display data */
  getDisplayData: () => TableRow[];
  /** Getter for current leaf columns */
  getRowKey: (row: TableRow) => string | number;
  /** Whether expandable is enabled */
  expandable: boolean;
}

interface UseTableExpandReturn {
  /** Set of expanded row keys */
  expandedRows: Ref<Set<string | number>>;
  /** Whether all rows are expanded */
  isAllExpanded: ComputedRef<boolean>;
  /** Toggle a single row's expand state */
  toggleExpand: (index: number) => void;
  /** Toggle expand/collapse all rows */
  toggleExpandAll: () => void;
}

// ============================================================
// Composable
// ============================================================

export function useTableExpand(
  options: UseTableExpandOptions,
  emit: (e: "expand", row: TableRow, index: number) => void,
): UseTableExpandReturn {
  const expandedRows = ref<Set<string | number>>(new Set());

  /**
   * 是否「当前可见行全部展开」。
   *
   * ⚠️ 必须按**集合判等**：曾经的实现用计数器与 `displayData.length` 比较，
   *    筛选 / 翻页后可见行变少（或换成另一批行），计数就不再对应可见集合 →
   *    `isAllExpanded` 恒 false，「全部展开」开关点一次只折叠、再点永远展开不了。
   *    只扫可见行，O(n) 可接受；`expandedRows` 的 in-place 修改已配 `triggerRef`。
   */
  const isAllExpanded = computed(() => {
    if (!options.expandable) return false;
    const data = options.getDisplayData();
    if (data.length === 0) return false;
    return data.every((row) => expandedRows.value.has(options.getRowKey(row)));
  });

  function toggleExpand(index: number) {
    const row = options.getDisplayData()[index];
    if (!row) return;
    const key = options.getRowKey(row);
    if (expandedRows.value.has(key)) {
      expandedRows.value.delete(key);
    } else {
      expandedRows.value.add(key);
    }
    triggerRef(expandedRows);
    emit("expand", row, index);
  }

  function toggleExpandAll() {
    if (isAllExpanded.value) {
      expandedRows.value.clear();
      triggerRef(expandedRows);
    } else {
      const data = options.getDisplayData();
      expandedRows.value = new Set(data.map((row) => options.getRowKey(row)));
    }
  }

  return {
    expandedRows,
    isAllExpanded,
    toggleExpand,
    toggleExpandAll,
  };
}
