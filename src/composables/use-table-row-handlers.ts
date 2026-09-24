/**
 * useTableRowHandlers — Row and cell event handler wrappers for YdTable
 *
 * Encapsulates click/dblclick logic, edit-trigger integration,
 * row drag-end, and selection event forwarding.
 */

import type { Ref } from "vue";
import type { Column, EditConfig, RowDragConfig } from "../components/data-display/table/types";
import type { TableRow } from "../types";

// ============================================================
// Types
// ============================================================

interface UseTableRowHandlersOptions {
  /** Getter for display data */
  getDisplayData: () => TableRow[];
  /** Getter for leaf columns */
  getLeafColumns: () => Column[];
  /** Getter for internal data (for row drag) */
  getInternalData: () => TableRow[];
  /** Setter for internal data (for row drag) */
  setInternalData: (rows: TableRow[]) => void;
  /** Current editing cell ref */
  editingCell: Ref<{ rowIndex: number; columnKey: string } | null>;
  /** Edit config from props */
  editConfig?: EditConfig;
  /** Row drag config from props */
  rowDrag?: RowDragConfig;
  /** Save edit handler */
  handleEditSave: (row: TableRow, column: Column, newValue: unknown) => void;
}

interface UseTableRowHandlersReturn {
  /** Handle row click */
  handleRowClick: (row: TableRow) => void;
  /** Handle cell click (triggers edit if configured) */
  handleCellClick: (row: TableRow, column: Column, index: number) => void;
  /** Handle cell double-click (triggers edit if configured) */
  handleCellDblClick: (row: TableRow, column: Column, index: number) => void;
  /** Handle row drag end */
  handleRowDragEnd: (params: {
    dragRow: TableRow;
    dropRow: TableRow;
    newIndex: number;
    oldIndex: number;
  }) => void;
}

// ============================================================
// Composable
// ============================================================

export function useTableRowHandlers(
  options: UseTableRowHandlersOptions,
  emit: {
    (e: "row-click", row: TableRow): void;
    (e: "cell-click", row: TableRow, column: Column, index: number): void;
    (e: "cell-dblclick", row: TableRow, column: Column, index: number): void;
    (e: "edit-start", row: TableRow, column: Column): void;
    (
      e: "row-drag-end",
      params: {
        dragRow: TableRow;
        dropRow: TableRow;
        newIndex: number;
        oldIndex: number;
      },
    ): void;
  },
): UseTableRowHandlersReturn {
  function handleRowClick(row: TableRow) {
    emit("row-click", row);
  }

  function handleCellClick(row: TableRow, column: Column, index: number) {
    emit("cell-click", row, column, index);
    if (options.editingCell.value && options.editConfig?.autoClear !== false) {
      const curRow = options.getDisplayData()[options.editingCell.value.rowIndex];
      const curCol = options
        .getLeafColumns()
        .find((c) => c.key === options.editingCell.value!.columnKey);
      if (curRow && curCol) options.handleEditSave(curRow, curCol, curRow[curCol.key]);
    }
    if (options.editConfig?.trigger === "click" && column.editor) {
      if (options.editConfig?.activeMethod && !options.editConfig.activeMethod({ row, column }))
        return;
      if (options.editConfig?.beforeEdit && !options.editConfig.beforeEdit({ row, column })) return;
      options.editingCell.value = { rowIndex: index, columnKey: column.key };
      emit("edit-start", row, column);
    }
  }

  function handleCellDblClick(row: TableRow, column: Column, index: number) {
    emit("cell-dblclick", row, column, index);
    if (options.editingCell.value && options.editConfig?.autoClear !== false) {
      const curRow = options.getDisplayData()[options.editingCell.value.rowIndex];
      const curCol = options
        .getLeafColumns()
        .find((c) => c.key === options.editingCell.value!.columnKey);
      if (curRow && curCol) options.handleEditSave(curRow, curCol, curRow[curCol.key]);
    }
    if (options.editConfig?.trigger === "dblclick" && column.editor) {
      if (options.editConfig?.activeMethod && !options.editConfig.activeMethod({ row, column }))
        return;
      if (options.editConfig?.beforeEdit && !options.editConfig.beforeEdit({ row, column })) return;
      options.editingCell.value = { rowIndex: index, columnKey: column.key };
      emit("edit-start", row, column);
    }
  }

  function handleRowDragEnd(params: {
    dragRow: TableRow;
    dropRow: TableRow;
    newIndex: number;
    oldIndex: number;
  }) {
    if (options.rowDrag?.onDragEnd) {
      const newData = options.rowDrag.onDragEnd({
        dragRow: params.dragRow,
        dropRow: params.dropRow,
        newIndex: params.newIndex,
        oldIndex: params.oldIndex,
        data: options.getInternalData() as Record<string, unknown>[],
      });
      if (newData === false) return;
      options.setInternalData(newData as TableRow[]);
    }
    emit("row-drag-end", params);
  }

  return {
    handleRowClick,
    handleCellClick,
    handleCellDblClick,
    handleRowDragEnd,
  };
}
