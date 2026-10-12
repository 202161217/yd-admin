/**
 * useTableColumnResize — Table column resize and drag/drop composable
 *
 * Manages column width resizing via mouse drag and column reordering
 * via HTML5 drag-and-drop, with proper document-level event cleanup
 * on unmount.
 *
 * 列宽拖拽是**非受控**的：结果记在内部的 `columnWidths` 覆盖表里并**立即生效**
 * （由 `table.vue` 通过 `applyColumnWidthOverrides` 落到列定义上），
 * 同时通过 `column-resize` 上报，父组件可回写 `Column.width` 持久化。
 */

import { ref, onUnmounted } from "vue";
import type { Ref } from "vue";
import type { Column } from "../components/data-display/table/types.js";
import {
  isSameColumnWidth,
  parseColumnWidthToPx,
  parseOptionalColumnWidthToPx,
} from "./table-column-width.js";

/** 拖拽调宽的下限（px）：再小列就被拖到不可见 */
export const MIN_COLUMN_WIDTH_PX = 50;

/**
 * 单列的拖拽覆盖记录。
 *
 * `from` 记录拖拽**起点**时该列声明的宽度，用于判断「外部是否已接管」：
 * 外部把 `Column.width` 改成与 `from` 不同的值 → 视为外部接管、覆盖失效。
 * 少了这一条，换数据源 / 换列定义后旧的拖拽宽度会继续盖住新声明值（陈旧状态）。
 */
export interface ColumnWidthOverride {
  /** 拖拽起点时该列声明的宽度（`Column.width`） */
  from: string | number | undefined;
  /** 拖拽后的宽度（CSS 字符串，如 `"220px"`） */
  to: string;
}

export interface UseTableColumnResizeOptions {
  columns: Column[];
}

export interface UseTableColumnResizeReturn {
  columnWidths: Ref<Record<string, ColumnWidthOverride>>;
  draggedColumnIndex: Ref<number | null>;
  draggedOverColumnIndex: Ref<number | null>;
  startResize: (event: MouseEvent, key: string) => void;
  cleanupResizeListeners: () => void;
  /**
   * 单列的**有效宽度**：拖拽覆盖生效时返回覆盖值，否则返回声明值。
   *
   * 未声明宽度时返回 `undefined`（**不是** `"100px"`）—— 保持「不设置宽度、
   * 交给浏览器 auto」的既有语义；需要像素值时由调用方走 `parseColumnWidthToPx`。
   */
  getColumnWidth: (col: Column) => string | number | undefined;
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
  const columnWidths = ref<Record<string, ColumnWidthOverride>>({});

  // Drag/resize state
  const draggedColumnIndex = ref<number | null>(null);
  const draggedOverColumnIndex = ref<number | null>(null);
  let _resizeStartX = 0;
  let _resizeColumnKey = "";
  /** 拖拽起点时该列声明的宽度（`from` 的取值来源） */
  let _resizeOriginWidth: string | number | undefined;

  // ===========================================================================
  // Column Width Resize
  // ===========================================================================

  function startResize(event: MouseEvent, key: string) {
    _resizeStartX = event.clientX;
    _resizeColumnKey = key;
    // `from` 必须取**声明值**（不是当前有效值）：否则对已拖过的列再拖一次时，
    // `from` 会等于覆盖值 ≠ 声明值 → 覆盖当场失效、第二次拖拽看起来「弹回」。
    _resizeOriginWidth = columns().find((c) => c.key === key)?.width;
    document.addEventListener("mousemove", _handleResizeMove);
    document.addEventListener("mouseup", _stopResize);
    event.preventDefault();
  }

  function _handleResizeMove(event: MouseEvent) {
    if (!_resizeColumnKey) return;
    const key = _resizeColumnKey;
    const col = columns().find((c) => c.key === key);
    const delta = event.clientX - _resizeStartX;
    // 拖拽起点取「当前**有效**宽度」：已拖过的列从上次结果继续；
    // 且只能取「可解析为像素」的宽度（见 table-column-width.ts）——
    // 百分比 / auto 列没有可用的像素起点，按默认列宽回落，
    // 否则 `"50%"` 会被当成 50px —— 拖一下就跳到 50px 附近。
    const currentWidth = parseColumnWidthToPx(col ? getColumnWidth(col) : undefined);
    // `maxWidth` 只钳制「可解析为像素」的声明；`%` / `auto` 交给 CSS 处理
    const maxWidth = col ? parseOptionalColumnWidthToPx(col.maxWidth) : undefined;
    const newWidth = Math.max(
      MIN_COLUMN_WIDTH_PX,
      Math.min(maxWidth ?? Number.POSITIVE_INFINITY, Math.round(currentWidth + delta)),
    );
    _resizeStartX = event.clientX;
    // 值没变就不写：`columnWidths` 是 `effectiveColumns` 的源头，每写一次都会让
    // 整条链（叶子列 → 固定列偏移 → 所有 th/td）重算。鼠标按住不动、
    // 或抖动后取整到同一像素时，这轮重算纯属空转。
    const next = `${newWidth}px`;
    if (columnWidths.value[key]?.to === next) return;
    columnWidths.value[key] = { from: _resizeOriginWidth, to: next };
  }

  function _stopResize() {
    document.removeEventListener("mousemove", _handleResizeMove);
    document.removeEventListener("mouseup", _stopResize);
    const override = _resizeColumnKey ? columnWidths.value[_resizeColumnKey] : undefined;
    if (_resizeColumnKey && override) {
      emit("column-resize", _resizeColumnKey, override.to);
    }
    _resizeColumnKey = "";
    _resizeOriginWidth = undefined;
  }

  function cleanupResizeListeners() {
    if (_resizeColumnKey) {
      document.removeEventListener("mousemove", _handleResizeMove);
      document.removeEventListener("mouseup", _stopResize);
      _resizeColumnKey = "";
      _resizeOriginWidth = undefined;
    }
  }

  /**
   * 单列的有效宽度（拖拽覆盖优先）。
   *
   * ⚠️ 覆盖生效的前提是「声明宽度仍等于拖拽起点宽度」。外部一旦把 `Column.width`
   * 改成别的值，就视为外部接管，覆盖自动失效 —— 否则外部换列定义后，
   * 旧拖拽值会继续生效（改了没反应 / 陈旧宽度）。
   */
  function getColumnWidth(col: Column): string | number | undefined {
    const override = columnWidths.value[col.key];
    if (override && isSameColumnWidth(col.width, override.from)) return override.to;
    return col.width;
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
