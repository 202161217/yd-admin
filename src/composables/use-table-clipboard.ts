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
    // Windows / Excel 的 TSV 剪贴板用 CRLF 分隔行：只按 "\n" 切会给每行末
    // 留一个 "\r"，文本编辑器会把它原样写进单元格（"v1\r"）。
    const rows = text.split(/\r?\n/);
    const startRow = editingCell.value.rowIndex;
    const startColIdx = leafColumns.value.findIndex((c) => c.key === editingCell.value!.columnKey);
    if (startColIdx < 0) return;

    for (let ri = 0; ri < rows.length; ri++) {
      const rowText = rows[ri]!;
      // 空行 = 粘贴块结束。原先用 `filter(r => r.length > 0)` 剔除空行，
      // 会把「中间空行」之后的整块数据整体上移到错误的行（错位且不报错）；
      // 改为遇到空行即停 —— 宁可不贴剩下的，也不错位。
      if (rowText.length === 0) break;
      const cells = rowText.split("\t");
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
