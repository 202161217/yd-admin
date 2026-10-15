import { ref, type Ref } from "vue";
import type { KeyboardConfig, Column } from "../components/data-display/table/types";
import type { TableRow } from "../types";

export interface UseTableKeyboardReturn {
  focusedCell: Ref<{ rowIndex: number; columnKey: string } | null>;
  editingCell: Ref<{ rowIndex: number; columnKey: string } | null>;
  /** 键盘导航是否启用（`keyboardConfig.enabled === true`）。容器用它决定是否可聚焦 */
  isEnabled: () => boolean;
  focusCell: (rowIndex: number, columnKey: string) => void;
  focusFirstCell: () => boolean;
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
  /**
   * **可见**叶子列（不是全量列）—— 键盘导航按用户看得见的列移动。
   *
   * ⚠️ 调用方（`table.vue`）必须传 `visibleLeafColumns`：列自定义隐藏列后，
   *    方向键若按全量列走，焦点会落到**不存在的单元格**上（隐藏列没有 `<td>`），
   *    表现为「按右键焦点消失/不动」。
   */
  getVisibleColumns: () => Column[],
  getDisplayData: () => TableRow[],
  options?: {
    onCellEnter?: (rowIndex: number, columnKey: string) => void;
    onCellEdit?: (rowIndex: number, columnKey: string) => void;
    onCellCancel?: () => void;
    /** 单元格获得键盘焦点时回调（点击聚焦 / 方向键导航都会触发） */
    onCellFocus?: (rowIndex: number, columnKey: string) => void;
    isCellEditable?: (rowIndex: number, columnKey: string) => boolean;
  },
): UseTableKeyboardReturn {
  /** Currently focused cell */
  const focusedCell = ref<{ rowIndex: number; columnKey: string } | null>(null);

  /** Whether a cell is currently being edited */
  const editingCell = ref<{ rowIndex: number; columnKey: string } | null>(null);

  /** Cached editable columns (invalidated when the visible column list changes) */
  let _cachedLeafColumns: Column[] | null = null;
  let _cachedEditableColumns: Column[] | null = null;
  let _cachedColumnIndex = new Map<string, number>();

  /**
   * 键盘导航是否启用。
   *
   * ⚠️ 判据是 `=== true`（**opt-in**），不是 `!== false`。
   * 历史实现写的是 `!== false`（默认开），但那条路径从未被接线（`handleKeydown` 没有
   * 任何 DOM 入口），所以「默认开」只是纸面语义、没有任何既有行为依赖它。
   * 一旦真正接线，默认开意味着**用户没配也会被拦掉方向键 / 滚动**，所以改为显式开启。
   */
  function isEnabled(): boolean {
    return keyboardConfig.value?.enabled === true;
  }

  /**
   * 事件是否来自容器内的交互控件（内联编辑器、表头筛选按钮…）。
   *
   * 容器的 `@keydown` 会收到子元素冒泡上来的事件；若不在最前面拦掉，内联输入框里
   * 按方向键会被当成「单元格导航」而被 `preventDefault`，文字光标就动不了。
   */
  function isFromChildControl(event: KeyboardEvent): boolean {
    const target = event.target as Element | null;
    if (!target || typeof target.closest !== "function") return false;
    return target.closest("input, textarea, select, button, a[href], [contenteditable]") !== null;
  }

  /** 把焦点落到第一个可编辑单元格（键盘用户的入口）。返回是否成功。 */
  function focusFirstCell(): boolean {
    const cols = getEditableColumns();
    const data = getDisplayData();
    if (cols.length === 0 || data.length === 0) return false;

    const check = options?.isCellEditable;
    const col = check ? (cols.find((c) => check(0, c.key)) ?? cols[0]!) : cols[0]!;
    focusCell(0, col.key);
    return focusedCell.value !== null;
  }

  /** Get non-special columns (skip seq/checkbox/radio) — cached per visible-list identity */
  function getEditableColumns(): Column[] {
    const leafCols = getVisibleColumns();
    // ⚠️ 失效判据是**双校验**，不是只看引用：
    //    ① 引用变化（常规路径：调用方给出新数组）；
    //    ② 长度变化（调用方**原地**增删元素时引用不变，单看引用会让缓存陈旧，
    //       表现为导航落到已删除的列上 —— 且不报错）。
    if (
      _cachedEditableColumns === null ||
      leafCols !== _cachedLeafColumns ||
      _cachedEditableColumns.length !== countEditable(leafCols)
    ) {
      _cachedLeafColumns = leafCols;
      _cachedEditableColumns = leafCols.filter((col) => !col.type);
      _cachedColumnIndex = new Map();
      _cachedEditableColumns.forEach((c, i) => _cachedColumnIndex.set(c.key, i));
    }
    return _cachedEditableColumns;
  }

  /** 可编辑列数量（只数不建数组，供缓存失效判据用） */
  function countEditable(cols: Column[]): number {
    let n = 0;
    for (const col of cols) if (!col.type) n++;
    return n;
  }

  /** Get column index in editable columns — O(1) lookup */
  function getColumnIndex(columnKey: string): number {
    const cached = _cachedColumnIndex.get(columnKey);
    if (cached !== undefined) return cached;
    // key 不在缓存里：可能是上面第 ② 类陈旧（原地改过）→ 强制重建一次再看。
    // 真正不存在的 key 仍然返回 -1（调用方据此不动焦点），不会指向别的列。
    getEditableColumns();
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
    options?.onCellFocus?.(rowIndex, cols[colIdx]!.key);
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

    // 子控件（内联编辑器 / 表头筛选按钮…）自己要用键盘，先放行
    if (isFromChildControl(event)) return;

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

    // 尚未进入导航态：只有 Enter 能进入（键盘用户入口）。
    // ⚠️ 方向键一律**不拦截** —— 此时没有可移动的焦点，`preventDefault` 只会
    //    无理由吞掉页面/表格滚动（原实现的缺陷之一）。
    if (!focusedCell.value) {
      if (event.key === "Enter" && focusFirstCell()) event.preventDefault();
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
      // ⚠️ 刻意不处理 Tab：把 Tab 也吞掉会让表格变成**键盘陷阱**（WCAG 2.1.2）——
      //    用户无法再用 Tab 离开表格。标准 grid 语义是「Tab 进出、方向键在内部移动」。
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
    isEnabled,
    focusCell,
    focusFirstCell,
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
