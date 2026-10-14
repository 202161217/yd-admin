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
  /**
   * 提交「编辑器中已输入但尚未落库」的草稿。
   * 无待提交内容时是 no-op，可以无条件调用。
   */
  commitPendingEdit?: () => void;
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

  /**
   * 切换编辑目标前对当前编辑会话收尾。
   *
   * - `autoClear === false`：不处理，保持原状
   * - `autoClear === "discard"`：放弃未提交的输入
   * - 其它（默认）：**先把未提交的输入落库**，再关闭编辑态
   *
   * ⚠️ 落库这一步不能省：编辑器里的值只存在于子组件的局部状态，
   * 若直接置空 `editingCell`，用户刚输入的内容会被静默丢弃。
   */
  function closeActiveEdit() {
    const state = options.editingCell.value;
    const autoClear = options.editConfig?.autoClear;
    if (!state || autoClear === false) return;
    if (autoClear !== "discard") options.commitPendingEdit?.();
    // 草稿已落库时 handleEditSave 会清空 editingCell，这里只兜底关闭空会话
    if (!options.editingCell.value) return;
    const curRow = options.getDisplayData()[state.rowIndex];
    const curCol = options.getLeafColumns().find((c) => c.key === state.columnKey);
    if (curRow && curCol) options.handleEditSave(curRow, curCol, curRow[curCol.key]);
  }

  /**
   * 顺序契约（**固定**，别调换）：
   *   ① 先 `emit("cell-click")`  → ② `closeActiveEdit()` 收尾上一段编辑 → ③ 再决定开新编辑。
   *
   * ① 必须在最前：用户这次点击是「因」，必须最先可观测；且 ② 里的落库 /
   * 业务回调一旦抛错，点击事件也已经送达，不会把整段交互一起吞掉。
   * ② 必须在 ③ 之前：不先收尾，会出现两个编辑会话并存（`editingCell` 被覆盖），
   * 上一个编辑器里未提交的输入直接丢失。
   */
  function handleCellClick(row: TableRow, column: Column, index: number) {
    emit("cell-click", row, column, index);
    closeActiveEdit();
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
    closeActiveEdit();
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
        data: options.getInternalData(),
      });
      if (newData === false) return;
      options.setInternalData(newData);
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
