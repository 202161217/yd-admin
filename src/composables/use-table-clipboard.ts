import type { ComputedRef, Ref } from "vue";
import type { Column } from "../components/data-display/table/types";
import type { TableRow } from "../types";

export interface UseTableClipboardOptions {
  editingCell: Ref<{ rowIndex: number; columnKey: string } | null>;
  /**
   * **可见**叶子列（不是全量列）—— 粘贴按用户看得见的列向右展开。
   *
   * ⚠️ 调用方（`table.vue`）必须传 `visibleLeafColumns`：列自定义隐藏列后，
   *    若按全量列走，剪贴板里的值会被写进**看不见的列**（用户贴 3 个值，
   *    只看到前 2 个生效，第 3 个静默落到隐藏列的数据里）。
   */
  visibleLeafColumns: ComputedRef<Column[]>;
  displayData: ComputedRef<TableRow[]>;
  handleEditSave: (row: TableRow, column: Column, newValue: unknown) => void;
}

export interface UseTableClipboardReturn {
  handleTablePaste: (event: ClipboardEvent) => void;
}

/**
 * 按 RFC 4180 解析剪贴板网格（TSV / CSV 共用一套引号规则）。
 *
 * ⚠️ 不能按 `\n` / `\t` 朴素切分：Excel / Sheets / Numbers 复制**含换行或制表符**
 *    的单元格时会用双引号包裹，单元格内的 `\n` 不是记录分隔符。朴素切分把
 *    `"line1\nline2"\tx` 切成 3 行 4 格 —— 多行文本溢出到错误的行、后续数据整体错位，
 *    且单元格里残留引号。这与导出的写入侧是同一规范的两半（`formatCSVCell` 已按
 *    §2.6 包裹），两边口径必须一致，否则「导出再粘贴回来」的往返是断的。
 */
function parseClipboardGrid(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        // `""` 是字面量引号；单个 `"` 表示引号段结束
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"' && cell.length === 0) {
      // 只在一个单元格的**开头**识别引号段：值中间的引号按字面量处理
      inQuotes = true;
    } else if (ch === "\t") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") {
      // 未加引号的 CR 是 CRLF 的一部分；加引号的 CR 已在上面原样保留
      cell += ch;
    }
  }
  // 末尾未闭合的引号段：按已读内容收尾，不丢数据
  row.push(cell);
  rows.push(row);
  return rows;
}

export function useTableClipboard(options: UseTableClipboardOptions): UseTableClipboardReturn {
  const { editingCell, visibleLeafColumns, displayData, handleEditSave } = options;

  function handleTablePaste(event: ClipboardEvent) {
    if (!editingCell.value) return;
    const text = event.clipboardData?.getData("text") || "";
    if (!text) return;
    // Windows / Excel 的 TSV 剪贴板用 CRLF 分隔行，且多行单元格会被双引号包裹 ——
    // 两者都由 `parseClipboardGrid` 处理（CRLF 归一、引号内的换行不当分隔符）。
    const rows = parseClipboardGrid(text);
    const startRow = editingCell.value.rowIndex;
    const startColIdx = visibleLeafColumns.value.findIndex(
      (c) => c.key === editingCell.value!.columnKey,
    );
    if (startColIdx < 0) return;

    for (let ri = 0; ri < rows.length; ri++) {
      const cells = rows[ri]!;
      // 空行 = 粘贴块结束。原先用 `filter(r => r.length > 0)` 剔除空行，
      // 会把「中间空行」之后的整块数据整体上移到错误的行（错位且不报错）；
      // 改为遇到空行即停 —— 宁可不贴剩下的，也不错位。
      if (cells.length === 1 && cells[0] === "") break;
      for (let ci = 0; ci < cells.length; ci++) {
        const targetRowIdx = startRow + ri;
        const targetColIdx = startColIdx + ci;
        if (targetRowIdx >= displayData.value.length) break;
        if (targetColIdx >= visibleLeafColumns.value.length) break;
        const row = displayData.value[targetRowIdx]!;
        const col = visibleLeafColumns.value[targetColIdx]!;
        if (col.editor) {
          const raw = cells[ci]!;
          if (col.editor === "number") {
            // ⚠️ 空串必须先挡掉：`Number("")` / `Number(" ")` 都是 **0**。Excel / Sheets
            //    复制含空单元格的区域时，空格子在剪贴板里就是空串 —— 裸 `Number(raw)`
            //    会把「这个格子没数据」写成 0，静默覆盖目标行原有的值（实测：粘贴
            //    3×3 区域，中间空白的数字格把 9 改成 0）。空 → null 与 `table-body.vue`
            //    的 `resolveEditorValue` 同口径（数字列可被清空）。
            if (raw.trim() === "") {
              handleEditSave(row, col, null);
              continue;
            }
            // 非数字文本跳过而非写 null：保留目标行原值是批量粘贴的安全侧。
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
