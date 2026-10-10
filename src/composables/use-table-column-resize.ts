/**
 * useTableColumnResize — Table column resize and drag/drop composable
 *
 * Manages column width resizing via mouse drag and column reordering
 * via HTML5 drag-and-drop, with proper document-level event cleanup
 * on unmount.
 */

import { ref, onUnmounted } from "vue";
import type { Ref } from "vue";
import type { Column } from "../components/data-display/table/types.js";
import { parseColumnWidthToPx } from "./table-column-width.js";

export interface UseTableColumnResizeOptions {
  columns: Column[];
}

export interface UseTableColumnResizeReturn {
  columnWidths: Ref<Record<string, string>>;
  draggedColumnIndex: Ref<number | null>;
  draggedOverColumnIndex: Ref<number | null>;
  startResize: (event: MouseEvent, key: string) => void;
  cleanupResizeListeners: () => void;
  getColumnWidth: (col: Column) => string;
  handleColumnDragStart: (index: number) => void;
  handleColumnDragOver: (index: number) => void;
  handleColumnDragLeave: () => void;
  handleColumnDrop: (toIndex: number) => void;
  handleColumnDragEnd: () => void;
}

export function useTableColumnResize(
  columns: () => Column[],
  emit: {
    (e: "column-resize", key: string, width: string): void;
    (e: "column-reorder", fromIndex: number, toIndex: number): void;
  },
): UseTableColumnResizeReturn {
  const columnWidths = ref<Record<string, string>>({});

  // Drag/resize state
  const draggedColumnIndex = ref<number | null>(null);
  const draggedOverColumnIndex = ref<number | null>(null);
  let _resizeStartX = 0;
  let _resizeColumnKey = "";

  // ===========================================================================
  // Column Width Resize
  // ===========================================================================

  function startResize(event: MouseEvent, key: string) {
    _resizeStartX = event.clientX;
    _resizeColumnKey = key;
    document.addEventListener("mousemove", _handleResizeMove);
    document.addEventListener("mouseup", _stopResize);
    event.preventDefault();
  }

  function _handleResizeMove(event: MouseEvent) {
    if (!_resizeColumnKey) return;
    const delta = event.clientX - _resizeStartX;
    // 拖拽起点同样只能取「可解析为像素」的宽度（见 table-column-width.ts）：
    // 百分比 / auto 列没有可用的像素起点，按默认列宽回落，
    // 否则 `"50%"` 会被当成 50px —— 拖一下就跳到 50px 附近。
    const currentWidth = parseColumnWidthToPx(
      columnWidths.value[_resizeColumnKey] ||
        columns().find((c) => c.key === _resizeColumnKey)?.width,
    );
    const newWidth = Math.max(50, Math.round(currentWidth + delta));
    columnWidths.value[_resizeColumnKey] = `${newWidth}px`;
    _resizeStartX = event.clientX;
  }

  function _stopResize() {
    document.removeEventListener("mousemove", _handleResizeMove);
    document.removeEventListener("mouseup", _stopResize);
    if (_resizeColumnKey && columnWidths.value[_resizeColumnKey]) {
      emit("column-resize", _resizeColumnKey, columnWidths.value[_resizeColumnKey]!);
    }
    _resizeColumnKey = "";
  }

  function cleanupResizeListeners() {
    if (_resizeColumnKey) {
      document.removeEventListener("mousemove", _handleResizeMove);
      document.removeEventListener("mouseup", _stopResize);
      _resizeColumnKey = "";
    }
  }

  /** Get column width (including resized) */
  function getColumnWidth(col: Column): string {
    if (columnWidths.value[col.key]) return columnWidths.value[col.key]!;
    if (col.width != null) return typeof col.width === "number" ? `${col.width}px` : col.width;
    return "100px";
  }

  // ===========================================================================
  // Column Drag/Drop
  // ===========================================================================

  function handleColumnDragStart(index: number) {
    if (!columns()[index]?.draggable) return;
    draggedColumnIndex.value = index;
  }

  function handleColumnDragOver(index: number) {
    if (draggedColumnIndex.value !== null && draggedColumnIndex.value !== index) {
      draggedOverColumnIndex.value = index;
    }
  }

  function handleColumnDragLeave() {
    draggedOverColumnIndex.value = null;
  }

  function handleColumnDrop(toIndex: number) {
    const fromIndex = draggedColumnIndex.value;
    if (fromIndex !== null && fromIndex !== toIndex) {
      emit("column-reorder", fromIndex, toIndex);
    }
    draggedColumnIndex.value = null;
    draggedOverColumnIndex.value = null;
  }

  function handleColumnDragEnd() {
    draggedColumnIndex.value = null;
    draggedOverColumnIndex.value = null;
  }

  onUnmounted(() => {
    cleanupResizeListeners();
  });

  return {
    columnWidths,
    draggedColumnIndex,
    draggedOverColumnIndex,
    startResize,
    cleanupResizeListeners,
    getColumnWidth,
    handleColumnDragStart,
    handleColumnDragOver,
    handleColumnDragLeave,
    handleColumnDrop,
    handleColumnDragEnd,
  };
}
