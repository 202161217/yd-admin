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
  // P1: Track expanded count to avoid O(n) scan in isAllExpanded
  const expandedCount = ref(0);

  const isAllExpanded = computed(() => {
    if (!options.expandable || options.getDisplayData().length === 0) return false;
    return expandedCount.value === options.getDisplayData().length;
  });

  // P3: In-place Set modification instead of creating new Set copies
  function toggleExpand(index: number) {
    const row = options.getDisplayData()[index];
    if (!row) return;
    const key = options.getRowKey(row);
    if (expandedRows.value.has(key)) {
      expandedRows.value.delete(key);
      expandedCount.value--;
    } else {
      expandedRows.value.add(key);
      expandedCount.value++;
    }
    triggerRef(expandedRows);
    emit("expand", row, index);
  }

  function toggleExpandAll() {
    if (isAllExpanded.value) {
      expandedRows.value.clear();
      expandedCount.value = 0;
      triggerRef(expandedRows);
    } else {
      const data = options.getDisplayData();
      expandedRows.value = new Set(data.map((row) => options.getRowKey(row)));
      expandedCount.value = data.length;
    }
  }

  return {
    expandedRows,
    isAllExpanded,
    toggleExpand,
    toggleExpandAll,
  };
}
