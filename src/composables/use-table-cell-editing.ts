/**
 * useTableCellEditing — Cell / row editing state management for YdTable
 *
 * Tracks which cell is being edited, modified-cell markers, inserted-row markers,
 * and provides save / cancel / row-edit lifecycle methods.
 */

import { ref, toRaw, triggerRef } from "vue";
import type { Ref } from "vue";
import type { Column, EditConfig } from "../components/data-display/table/types";
import type { TableRow } from "../types";

// ============================================================
// Types
// ============================================================

interface UseTableCellEditingOptions {
  /** Getter for internal mutable data (shallowRef) */
  getInternalData: () => TableRow[];
  /** Setter for internal mutable data */
  setInternalData: (rows: TableRow[]) => void;
  /** Row key field name */
  rowKey: string;
  /** Getter for current display data */
  getDisplayData: () => TableRow[];
  /** Getter for leaf columns */
  getLeafColumns: () => Column[];
  /** Edit config from props */
  editConfig?: EditConfig;
}

interface UseTableCellEditingReturn {
  /** Currently editing cell (null = none) */
  editingCell: Ref<{ rowIndex: number; columnKey: string } | null>;
  /** Currently editing row (null = none) */
  editingRow: Ref<{ rowIndex: number } | null>;
  /** Set of "rowKey:columnKey" strings for modified cells */
  modifiedCells: Ref<Set<string>>;
  /** Set of row keys for inserted rows */
  insertedRows: Ref<Set<string | number>>;
  /** Save cell edit */
  handleEditSave: (row: TableRow, column: Column, newValue: unknown) => void;
  /** Cancel cell edit */
  handleEditCancel: () => void;
  /** Clear all modified-cell markers */
  clearModifiedCells: () => void;
  /** Start row-level edit */
  startRowEdit: (rowIndex: number) => void;
  /** Cancel row-level edit */
  cancelRowEdit: () => void;
  /** Save row-level edit */
  saveRowEdit: () => void;
  /** Mark a row as inserted */
  markInserted: (row: TableRow) => void;
}

// ============================================================
// Composable
// ============================================================

export function useTableCellEditing(
  options: UseTableCellEditingOptions,
  emit: {
    (e: "edit", row: TableRow, column: Column, value: unknown, oldValue: unknown): void;
    (e: "edit-start", row: TableRow, column: Column): void;
    (e: "edit-end", row: TableRow, column: Column): void;
  },
): UseTableCellEditingReturn {
  const editingCell = ref<{ rowIndex: number; columnKey: string } | null>(null);
  const editingRow = ref<{ rowIndex: number } | null>(null);
  const modifiedCells = ref<Set<string>>(new Set());
  const insertedRows = ref<Set<string | number>>(new Set());

  function getRowKeyStr(row: TableRow): string | number {
    return row[options.rowKey] as string | number;
  }

  function markInserted(row: TableRow) {
    insertedRows.value.add(getRowKeyStr(row));
    triggerRef(insertedRows);
  }

  function handleEditSave(row: TableRow, column: Column, newValue: unknown) {
    const oldValue = row[column.key];
    if (oldValue !== newValue) {
      const rawRow = toRaw(row);
      const newRow = { ...rawRow, [column.key]: newValue };
      const data = options.getInternalData();
      const idx = data.findIndex((r) => getRowKeyStr(r) === getRowKeyStr(row));
      if (idx !== -1) {
        const dataCopy = [...data];
        dataCopy[idx] = newRow;
        options.setInternalData(dataCopy);
      }
      if (options.editConfig?.showUpdateStatus !== false) {
        modifiedCells.value.add(`${getRowKeyStr(row)}:${column.key}`);
        triggerRef(modifiedCells);
      }
      emit("edit", newRow, column, newValue, oldValue);
      editingCell.value = null;
      emit("edit-end", newRow, column);
      options.editConfig?.afterEdit?.({ row: newRow, column, value: newValue, oldValue });
    } else {
      editingCell.value = null;
      emit("edit-end", row, column);
    }
  }

  function handleEditCancel() {
    editingCell.value = null;
  }

  function clearModifiedCells() {
    modifiedCells.value = new Set();
  }

  function startRowEdit(rowIndex: number) {
    editingRow.value = { rowIndex };
    emit("edit-start", options.getDisplayData()[rowIndex]!, options.getLeafColumns()[0]!);
  }

  function cancelRowEdit() {
    editingRow.value = null;
  }

  function saveRowEdit() {
    if (!editingRow.value) return;
    const row = options.getDisplayData()[editingRow.value.rowIndex]!;
    emit("edit-end", row, options.getLeafColumns()[0]!);
    editingRow.value = null;
  }

  return {
    editingCell,
    editingRow,
    modifiedCells,
    insertedRows,
    handleEditSave,
    handleEditCancel,
    clearModifiedCells,
    startRowEdit,
    cancelRowEdit,
    saveRowEdit,
    markInserted,
  };
}
