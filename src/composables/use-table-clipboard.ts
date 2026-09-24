import type { ComputedRef, Ref } from "vue";
import type { Column } from "../components/data-display/table/types";
import type { TableRow } from "../types";

export interface UseTableClipboardOptions {
  editingCell: Ref<{ rowIndex: number; columnKey: string } | null>;
  leafColumns: ComputedRef<Column[]>;
  displayData: ComputedRef<TableRow[]>;
  handleEditSave: (row: TableRow, column: Column, newValue: unknown) => void;
}

export interface UseTableClipboardReturn {
  handleTablePaste: (event: ClipboardEvent) => void;
}

export function useTableClipboard(options: UseTableClipboardOptions): UseTableClipboardReturn {
  const { editingCell, leafColumns, displayData, handleEditSave } = options;

  function handleTablePaste(event: ClipboardEvent) {
    if (!editingCell.value) return;
    const text = event.clipboardData?.getData("text") || "";
    if (!text) return;
    const rows = text.split("\n").filter((r) => r.length > 0);
    const startRow = editingCell.value.rowIndex;
    const startColIdx = leafColumns.value.findIndex((c) => c.key === editingCell.value!.columnKey);
    if (startColIdx < 0) return;

    for (let ri = 0; ri < rows.length; ri++) {
      const cells = rows[ri]!.split("\t");
      for (let ci = 0; ci < cells.length; ci++) {
        const targetRowIdx = startRow + ri;
        const targetColIdx = startColIdx + ci;
        if (targetRowIdx >= displayData.value.length) break;
        if (targetColIdx >= leafColumns.value.length) break;
        const row = displayData.value[targetRowIdx]!;
        const col = leafColumns.value[targetColIdx]!;
        if (col.editor) {
          const raw = cells[ci]!;
          if (col.editor === "number") {
            const num = Number(raw);
            if (!Number.isNaN(num)) handleEditSave(row, col, num);
          } else {
            handleEditSave(row, col, raw);
          }
        }
      }
    }
  }

  return {
    handleTablePaste,
  };
}
