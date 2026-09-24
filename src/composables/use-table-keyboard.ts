import { ref, type Ref } from "vue";
import type { KeyboardConfig, Column } from "../components/data-display/table/types";
import type { TableRow } from "../types";

export interface UseTableKeyboardReturn {
  focusedCell: Ref<{ rowIndex: number; columnKey: string } | null>;
  editingCell: Ref<{ rowIndex: number; columnKey: string } | null>;
  focusCell: (rowIndex: number, columnKey: string) => void;
  startEdit: () => void;
  cancelEdit: () => void;
  completeEdit: () => void;
  handleKeydown: (event: KeyboardEvent) => void;
  clearFocus: () => void;
  moveFocusRight: () => void;
  moveFocusLeft: () => void;
  moveFocusDown: () => void;
  moveFocusUp: () => void;
}

export function useTableKeyboard(
  keyboardConfig: Ref<KeyboardConfig | undefined>,
  getLeafColumns: () => Column[],
  getDisplayData: () => TableRow[],
  options?: {
    onCellEnter?: (rowIndex: number, columnKey: string) => void;
    onCellEdit?: (rowIndex: number, columnKey: string) => void;
    onCellCancel?: () => void;
    isCellEditable?: (rowIndex: number, columnKey: string) => boolean;
  },
): UseTableKeyboardReturn {
  /** Currently focused cell */
  const focusedCell = ref<{ rowIndex: number; columnKey: string } | null>(null);

  /** Whether a cell is currently being edited */
  const editingCell = ref<{ rowIndex: number; columnKey: string } | null>(null);

  /** Cached editable columns (invalidated when leafColumns change) */
  let _cachedLeafColumns: Column[] | null = null;
  let _cachedEditableColumns: Column[] | null = null;
  let _cachedColumnIndex = new Map<string, number>();

  /** Check if keyboard navigation is enabled */
  function isEnabled(): boolean {
    return keyboardConfig.value?.enabled !== false;
  }

  /** Get non-special columns (skip seq/checkbox/radio) — cached per leafColumns identity */
  function getEditableColumns(): Column[] {
    const leafCols = getLeafColumns();
    if (leafCols !== _cachedLeafColumns) {
      _cachedLeafColumns = leafCols;
      _cachedEditableColumns = leafCols.filter((col) => !col.type);
      _cachedColumnIndex = new Map();
      _cachedEditableColumns.forEach((c, i) => _cachedColumnIndex.set(c.key, i));
    }
    return _cachedEditableColumns!;
  }

  /** Get column index in editable columns — O(1) lookup */
  function getColumnIndex(columnKey: string): number {
    getEditableColumns(); // ensure cache is fresh
    return _cachedColumnIndex.get(columnKey) ?? -1;
  }

  /** Move focus to a cell */
  function focusCell(rowIndex: number, columnKey: string) {
    const cols = getEditableColumns();
    const data = getDisplayData();
    const colIdx = getColumnIndex(columnKey);

    // Bounds check
    if (rowIndex < 0 || rowIndex >= data.length) return;
    if (colIdx < 0 || colIdx >= cols.length) return;

    focusedCell.value = { rowIndex, columnKey: cols[colIdx]!.key };
  }

  /** Move focus to the next cell (right, then down-left) */
  function moveFocusRight() {
    if (!focusedCell.value) return;
    const { rowIndex, columnKey } = focusedCell.value;
    const cols = getEditableColumns();
    const data = getDisplayData();
    const colIdx = getColumnIndex(columnKey);

    if (colIdx < cols.length - 1) {
      focusCell(rowIndex, cols[colIdx + 1]!.key);
    } else if (keyboardConfig.value?.loop) {
      // Wrap to next row, first column
      focusCell(rowIndex + 1 < data.length ? rowIndex + 1 : 0, cols[0]!.key);
    }
  }

  /** Move focus to the previous cell (left, then up-right) */
  function moveFocusLeft() {
    if (!focusedCell.value) return;
    const { rowIndex, columnKey } = focusedCell.value;
    const cols = getEditableColumns();
    const colIdx = getColumnIndex(columnKey);

    if (colIdx > 0) {
      focusCell(rowIndex, cols[colIdx - 1]!.key);
    } else if (keyboardConfig.value?.loop) {
      // Wrap to previous row, last column
      const data = getDisplayData();
      focusCell(rowIndex > 0 ? rowIndex - 1 : data.length - 1, cols[cols.length - 1]!.key);
    }
  }

  /** Move focus one row down */
  function moveFocusDown() {
    if (!focusedCell.value) return;
    const { rowIndex, columnKey } = focusedCell.value;
    const data = getDisplayData();

    if (rowIndex < data.length - 1) {
      focusCell(rowIndex + 1, columnKey);
    } else if (keyboardConfig.value?.loop) {
      focusCell(0, columnKey);
    }
  }

  /** Move focus one row up */
  function moveFocusUp() {
    if (!focusedCell.value) return;
    const { rowIndex, columnKey } = focusedCell.value;

    if (rowIndex > 0) {
      focusCell(rowIndex - 1, columnKey);
    } else if (keyboardConfig.value?.loop) {
      const data = getDisplayData();
      focusCell(data.length - 1, columnKey);
    }
  }

  /** Start editing the focused cell */
  function startEdit() {
    if (!focusedCell.value) return;
    const { rowIndex, columnKey } = focusedCell.value;

    // Check if editable
    if (options?.isCellEditable && !options.isCellEditable(rowIndex, columnKey)) return;

    editingCell.value = { rowIndex, columnKey };
    options?.onCellEdit?.(rowIndex, columnKey);
  }

  /** Cancel current edit */
  function cancelEdit() {
    editingCell.value = null;
    options?.onCellCancel?.();
  }

  /** Complete current edit and move to next row */
  function completeEdit() {
    editingCell.value = null;
    if (keyboardConfig.value?.enterAction === "next") {
      moveFocusDown();
    }
  }

  /** Handle keyboard events on the table container */
  function handleKeydown(event: KeyboardEvent) {
    if (!isEnabled()) return;

    // If editing, only handle Escape and Enter
    if (editingCell.value) {
      if (event.key === "Escape") {
        event.preventDefault();
        cancelEdit();
      } else if (event.key === "Enter") {
        event.preventDefault();
        completeEdit();
      }
      return;
    }

    // Navigation keys
    switch (event.key) {
      case "ArrowRight":
        event.preventDefault();
        moveFocusRight();
        break;
      case "ArrowLeft":
        event.preventDefault();
        moveFocusLeft();
        break;
      case "ArrowDown":
        event.preventDefault();
        moveFocusDown();
        break;
      case "ArrowUp":
        event.preventDefault();
        moveFocusUp();
        break;
      case "Tab":
        event.preventDefault();
        if (event.shiftKey) {
          moveFocusLeft();
        } else {
          moveFocusRight();
        }
        break;
      case "Enter":
        event.preventDefault();
        if (keyboardConfig.value?.enterAction === "edit") {
          startEdit();
        } else if (keyboardConfig.value?.enterAction === "next") {
          moveFocusDown();
        }
        break;
      case "Escape":
        event.preventDefault();
        focusedCell.value = null;
        break;
    }
  }

  /** Clear focus */
  function clearFocus() {
    focusedCell.value = null;
    editingCell.value = null;
  }

  return {
    focusedCell,
    editingCell,
    focusCell,
    startEdit,
    cancelEdit,
    completeEdit,
    handleKeydown,
    clearFocus,
    moveFocusRight,
    moveFocusLeft,
    moveFocusDown,
    moveFocusUp,
  };
}
