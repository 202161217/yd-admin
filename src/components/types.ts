/**
 * Component Instance Types
 *
 * TypeScript interfaces for all component expose APIs.
 * Use these types with `InstanceType<typeof Component>` or `ref<ComponentInstance>()`.
 *
 * @module components/types
 */

import type { ComponentSize, TabItem, TableRow } from "../types";
import type { LayoutTheme } from "./layout/layout/types";
import type { FlowNode, FlowGroup, FlowData, StencilNode } from "./data-display/flow-chart/types";
import type {
  FilterState,
  ModifiedRecord,
  TableEditRecords,
  ValidationError,
} from "./data-display/table/types";

// ============================================================================
// Base Component Instances
// ============================================================================

/**
 * YdLogin / YdLoginCentered component instance
 * @example
 * ```vue
 * <script setup lang="ts">
 * import type { LoginInstance } from '@/components/types'
 *
 * const loginRef = ref<LoginInstance>()
 *
 * // 刷新验证码（适用于 server 模式）
 * async function handleRefreshCaptcha() {
 *   const res = await api.getCaptcha()
 *   captchaSrc.value = res.url
 *   loginRef.value?.refreshCaptcha()
 * }
 *
 * // 重置表单
 * function handleReset() {
 *   loginRef.value?.resetForm()
 * }
 * </script>
 *
 * <template>
 *   <YdLogin ref="loginRef" />
 * </template>
 * ```
 */
export interface LoginInstance {
  /** 刷新验证码（清空输入并重新生成/请求验证码图片） */
  refreshCaptcha: () => void;
  /** 重置表单所有字段 */
  resetForm: () => void;
}

/**
 * YdInput component instance
 * @example
 * ```vue
 * <script setup lang="ts">
 * import type { InputInstance } from '@/components/types'
 *
 * const inputRef = ref<InputInstance>()
 *
 * function focusInput() {
 *   inputRef.value?.focus()
 * }
 * </script>
 *
 * <template>
 *   <YdInput ref="inputRef" />
 * </template>
 * ```
 */
export interface InputInstance {
  /** Focus the input element */
  focus: () => void;
  /** Blur the input element */
  blur: () => void;
  /** Select all text in the input */
  select: () => void;
}

/**
 * YdSelect component instance
 * @example
 * ```vue
 * <script setup lang="ts">
 * import type { SelectInstance } from '@/components/types'
 *
 * const selectRef = ref<SelectInstance>()
 *
 * function getSelectedValue() {
 *   const value = selectRef.value?.getValue()
 *   const label = selectRef.value?.getLabel()
 *   console.log(value, label)
 * }
 * </script>
 *
 * <template>
 *   <YdSelect ref="selectRef" />
 * </template>
 * ```
 */
export interface SelectInstance {
  /** Focus the select element */
  focus: () => void;
  /** Blur the select element */
  blur: () => void;
  /** Get the current model value */
  getValue: () => string | number | (string | number)[] | undefined;
  /** Get the current selected label text */
  getLabel: () => string;
  /** Open the dropdown */
  open: () => void;
  /** Close the dropdown */
  close: () => void;
}

/**
 * YdTreeSelect component instance
 *
 * 与 `SelectInstance` 同一套方法名：两者在文档里同属选择器，消费者替换组件时
 * `ref.value.focus()` / `getValue()` / `open()` 是同一套预期。
 */
export interface TreeSelectInstance {
  /** Focus the internal input / trigger */
  focus: () => void;
  /** Blur the internal input */
  blur: () => void;
  /** Get the current model value */
  getValue: () => string | number | string[] | number[];
  /** Get the current selected node title (joined by ", " in multiple mode) */
  getLabel: () => string;
  /** Open the dropdown */
  open: () => void;
  /** Close the dropdown */
  close: () => void;
}

/**
 * YdTextarea component instance
 */
export interface TextareaInstance {
  /** Focus the textarea element */
  focus: () => void;
  /** Blur the textarea element */
  blur: () => void;
}

/**
 * YdAutoComplete component instance
 */
export interface AutoCompleteInstance {
  /** Focus the autocomplete input */
  focus: () => void;
  /** Blur the autocomplete input */
  blur: () => void;
}

/**
 * YdPinInput component instance
 */
export interface PinInputInstance {
  /**
   * Focus a specific pin input cell
   * @param index - Cell index to focus (default: 0)
   */
  focus: (index?: number) => void;
  /** Clear all pin input cells */
  clear: () => void;
}

// ============================================================================
// Date/Calendar Component Instances
// ============================================================================

/**
 * YdDatePicker component instance
 */
export interface DatePickerInstance {
  /** Open the date picker popup */
  open: () => void;
  /** Close the date picker popup */
  close: () => void;
  /** Focus the date picker input */
  focus: () => void;
}

/**
 * YdCalendar component instance
 */
export interface CalendarInstance {
  /** Navigate to previous year */
  prevYear: () => void;
  /** Navigate to next year */
  nextYear: () => void;
  /** Navigate to previous month */
  prevMonth: () => void;
  /** Navigate to next month */
  nextMonth: () => void;
  /** Navigate to today's date */
  goToToday: () => void;
}

// ============================================================================
// Upload Component Instance
// ============================================================================

/**
 * YdUpload component instance
 */
export interface UploadInstance {
  /** Trigger the native file browse dialog */
  triggerBrowse: () => void;
  /** Clear all uploaded files */
  clearFiles: () => void;
}

// ============================================================================
// Conversation Component Instance
// ============================================================================

/**
 * YdConversation component instance
 */
export interface ConversationInstance {
  /** Scroll the conversation to the bottom */
  scrollToBottom: () => void;
  /**
   * Scroll to the bottom only when the user is already at the bottom
   * （即「跟随新内容」，用户上滑查看历史时不打断）
   */
  followIfAtBottom: () => void;
  /** Whether the conversation is scrolled to the bottom */
  getIsAtBottom: () => boolean;
  /**
   * Run a DOM mutation while keeping an anchor element visually in place
   * @param anchor - Anchor element; `null` means "no correction"
   * @param mutate - Callback that performs the DOM mutation
   * @returns The scroll correction applied, in pixels
   */
  preserveScroll: (anchor: HTMLElement | null, mutate: () => void) => Promise<number>;
}

// ============================================================================
// Feedback Component Instances
// ============================================================================

/**
 * YdModal component instance
 */
export interface ModalInstance {
  /** Open the modal */
  open: () => void;
  /** Close the modal */
  close: () => void;
  /** Get the current drag offset of the modal panel */
  getDragOffset: () => { x: number; y: number };
  /** Whether the modal is currently fullscreen */
  getFullscreen: () => boolean;
}

/**
 * YdDrawer component instance
 */
export interface DrawerInstance {
  /** Open the drawer */
  open: () => void;
  /** Close the drawer */
  close: () => void;
  /** Focus the first focusable element inside the drawer panel (a11y) */
  focusFirst: () => void;
}

/**
 * YdPopover component instance
 */
export interface PopoverInstance {
  /** Show the popover */
  show: () => void;
  /** Hide the popover */
  hide: () => void;
  /** Toggle the popover visibility */
  toggle: () => void;
}

/**
 * YdLoadingBar component instance
 */
export interface LoadingBarInstance {
  /** Start the loading bar animation */
  start: () => void;
  /** Finish the loading bar animation */
  finish: () => void;
  /**
   * Set the loading bar to a specific percentage
   * @param percent - Progress percentage (0-100)
   */
  setPercent: (percent: number) => void;
  /** Set the loading bar to error state */
  error: () => void;
  /** Get the current size of the loading bar */
  getSize: () => ComponentSize;
  /** Get the current color of the loading bar */
  getColor: () => string;
  /**
   * Override the bar size at runtime.
   *
   * Must be a method rather than a `size` property: the bar is created with
   * `createApp()` and no props, so a plain `instance.size = x` would only
   * land on the expose proxy and never reach the component.
   */
  setSize: (value: ComponentSize | undefined) => void;
  /**
   * Override the bar color at runtime (same rationale as `setSize`).
   * Pass `undefined` to fall back to the status-derived theme color.
   */
  setColor: (value: string | undefined) => void;
}

// ============================================================================
// Navigation Component Instances
// ============================================================================

/**
 * YdTabs component instance
 */
export interface TabsInstance {
  /**
   * Add a new tab
   * @param tab - Tab configuration (TabItem without key, key is required)
   */
  addTab: (tab: Omit<TabItem, "key"> & { key: string }) => void;
  /**
   * Close a tab by key
   * @param key - Tab key to close
   */
  closeTab: (key: string) => void;
  /**
   * Refresh a tab's content
   * @param key - Tab key to refresh (refreshes active tab if not provided)
   */
  refreshTab: (key?: string) => void;
  /** Get all tabs */
  getTabs: () => TabItem[];
  /**
   * Set the active tab
   * @param key - Tab key to activate
   */
  setActiveTab: (key: string) => void;
  /**
   * Close all tabs to the right of the specified tab
   * @param key - Tab key (tabs after this will be closed)
   */
  closeRight: (key: string) => void;
  /**
   * Update a tab's title
   * @param key - Tab key to update
   * @param newTitle - New title text
   */
  updateTabTitle: (key: string, newTitle: string) => void;
}

/**
 * YdDropdown component instance
 */
export interface DropdownInstance {
  /** Open the dropdown */
  open: () => void;
  /** Close the dropdown */
  close: () => void;
  /** Whether the dropdown is currently open（实现暴露的是 `getVisible()`，不是 `Ref`） */
  getVisible: () => boolean;
}

/**
 * YdBackTop component instance
 */
export interface BackTopInstance {
  /** Scroll to the top of the page (alias for scrollToTop) */
  back: () => void;
  /** Scroll to the top of the page */
  scrollToTop: () => void;
  /**
   * Whether the back-to-top button is currently visible.
   *
   * ⚠️ 这是**快照值**，不是响应式引用 —— 组件实例代理解包 `ref`，
   * 与 `TableInstance.isZoomed` 同一约定。需要持续观察请自行轮询或改用滚动事件。
   */
  visible: boolean;
}

// ============================================================================
// Layout Component Instances
// ============================================================================

/**
 * YdLayout component instance
 */
export interface LayoutInstance {
  /** Toggle the sidebar collapsed state */
  toggleCollapsed: () => void;
  /**
   * Set the sidebar collapsed state
   * @param collapsed - Whether to collapse the sidebar
   */
  setCollapsed: (collapsed: boolean) => void;
  /** Get the current sidebar collapsed state */
  getCollapsed: () => boolean;
  /** Get the current layout theme */
  getTheme: () => LayoutTheme;
  /**
   * Set the layout theme
   * @param theme - Layout theme ('light' | 'dark' | 'corporate')
   */
  setTheme: (theme: LayoutTheme) => void;
  /** Get the current sidebar width in pixels */
  getSiderWidth: () => number;
  /**
   * Set the sidebar width in pixels
   * @param width - Sidebar width
   */
  setSiderWidth: (width: number) => void;
  /** Get the current header height in pixels */
  getHeaderHeight: () => number;
  /** Open the settings panel */
  openSettings: () => void;
  /** Close the settings panel */
  closeSettings: () => void;
  /**
   * Enter fullscreen for a specific tab
   * @param tabKey - Key of the tab to display fullscreen
   */
  enterFullscreen: (tabKey: string) => void;
  /** Exit fullscreen mode */
  exitFullscreen: () => void;
  /**
   * Whether any tab is currently fullscreen.
   *
   * ⚠️ 这是**快照值**，不是响应式引用（实例代理解包 `computed`）。
   */
  isFullscreen: boolean;
  /**
   * Key of the tab currently in fullscreen, or `""` when not fullscreen.
   *
   * ⚠️ 这是**快照值**，不是响应式引用（实例代理解包 `ref`）。
   */
  fullscreenTabKey: string;
}

/**
 * YdSplit component instance
 */
export interface SplitInstance {
  /**
   * Set the split position
   * @param value - Split position value (0-100 for percentage, or pixels)
   */
  setSplit: (value: number) => void;
  /** Collapse the first (left/top) panel */
  collapseFirst: () => void;
  /** Collapse the second (right/bottom) panel */
  collapseSecond: () => void;
  /** Whether the first panel is collapsed（实现暴露的是 `getCollapsedFirst()`，不是 `ComputedRef`） */
  getCollapsedFirst: () => boolean;
  /** Whether the second panel is collapsed（同上） */
  getCollapsedSecond: () => boolean;
}

// ============================================================================
// Data Display Component Instances
// ============================================================================

/**
 * YdTree component instance
 */
export interface TreeInstance {
  /** Expand all tree nodes */
  expandAll: () => void;
  /** Collapse all tree nodes */
  collapseAll: () => void;
  /** Get all selected node keys */
  getSelectedKeys: () => string[];
  /** Get all checked node keys */
  getCheckedKeys: () => string[];
  /** Get all expanded node keys */
  getExpandedKeys: () => string[];
  /** Get the keys of nodes in indeterminate (half-checked) state */
  getIndeterminateKeys: () => string[];
  /**
   * Scroll to a specific node
   * @param key - Node key to scroll to
   * @returns Resolves after the scroll has been applied（内部可能要等一层 `nextTick`
   *          展开祖先节点，故返回 `Promise`）
   */
  scrollToNode: (key: string) => Promise<void>;
  /**
   * Set checked keys
   * @param keys - Array of node keys to check
   */
  setCheckedKeys: (keys: string[]) => void;
  /**
   * Set selected keys
   * @param keys - Array of node keys to select
   * @param options - `expandParents` 先展开祖先节点；`scroll` 滚动到首个选中项
   * @returns Resolves after the optional expand / scroll side effects are applied
   */
  setSelectedKeys: (
    keys: string[],
    options?: { expandParents?: boolean; scroll?: boolean },
  ) => Promise<void>;
  /**
   * Set expanded keys
   * @param keys - Array of node keys to expand
   */
  setExpandedKeys: (keys: string[]) => void;
}

/**
 * YdList component instance
 */
export interface ListInstance {
  /**
   * Scroll to a position in the list
   * @param options - ScrollToOptions (top, left, behavior)
   */
  scrollTo: (options: ScrollToOptions) => void;
  /**
   * Scroll to a specific item by index
   * @param index - Item index to scroll to
   */
  scrollToIndex: (index: number) => void;
}

/**
 * YdTable component instance
 *
 * Provides comprehensive table control including export, filtering,
 * selection, tree operations, validation, keyboard navigation, sorting,
 * inline editing, and zoom functionality.
 */
export interface TableInstance {
  // --- Export Methods ---
  /**
   * Export table data as CSV
   * @param customFilename - Overrides the `exportFilename` prop
   */
  exportToCSV: (customFilename?: string) => void;
  /**
   * Export table data as Excel
   * @param customFilename - Overrides the `exportFilename` prop
   */
  exportToExcel: (customFilename?: string) => void;
  /**
   * Export table data as JSON
   * @param customFilename - Overrides the `exportFilename` prop
   */
  exportToJSON: (customFilename?: string) => void;

  // --- Filter Methods ---
  /** Clear all active filters */
  clearAllFilters: () => void;
  /**
   * Reset a column's filter (or every column's, when `key` is omitted) to its
   * `Column.filterDefault`. Columns without a declared default are cleared —
   * i.e. reset falls back to {@link TableInstance.clearAllFilters} semantics.
   * @param key - Column key to reset; omit to reset all columns
   */
  resetFilter: (key?: string) => void;
  /**
   * Undo the last {@link TableInstance.resetFilter}, restoring the state that
   * was in place just before it. No-op when there is nothing to recover
   * (including after any other filter change, which invalidates the snapshot).
   * @param key - Restore only this column (the snapshot is kept, so other
   *              columns can still be recovered); omit to restore everything
   *              (which consumes the snapshot)
   */
  recoverFilter: (key?: string) => void;
  /** Get the count of currently active filters */
  getActiveFilterCount: () => number;
  /** Read the current filter states, keyed by column key */
  getFilterStates: () => Record<string, FilterState>;

  // --- Selection Methods ---
  /** Clear all row selections */
  clearSelection: () => void;
  /** Get all currently selected rows */
  getSelectedRows: () => TableRow[];
  /**
   * Set selection state
   * @param keys - Row keys (per `rowKey`), **not** row objects
   */
  setSelection: (keys: (string | number)[]) => void;

  // --- Radio Selection Methods ---
  /** Clear radio button selection */
  clearRadio: () => void;
  /**
   * Set the radio button value
   * @param key - Row key to select, or `null` to clear
   */
  setRadioValue: (key: string | number | null) => void;

  // --- Tree/Expand Methods ---
  /** Expand all expandable rows */
  expandAll: () => void;
  /** Collapse all expanded rows */
  collapseAll: () => void;
  /**
   * Toggle expand state of a specific row
   * @param row - Row object to toggle
   */
  toggleExpandRow: (row: TableRow) => void;
  /**
   * Get the currently expanded tree row keys (**read-only**).
   *
   * 返回**副本**：非受控模式给出内部展开集，受控模式给出 `treeConfig.expandRowKeys` 的快照。
   * 与 `expandAll()` / `collapseAll()` 配对 —— 只想读、不想接管展开状态时用它。
   * 非树形表格返回空数组。
   */
  getTreeExpandedKeys: () => Array<string | number>;

  // --- Validation Methods ---
  // 注意：这些方法**同步**返回错误数组（空数组 = 通过），不是 `Promise<boolean>`。
  /** Validate every row and return the collected errors */
  validateAll: () => ValidationError[];
  /**
   * Validate a specific row
   * @param rowIndex - Index into the currently displayed data
   * @param row - Row object
   */
  validateRow: (rowIndex: number, row: TableRow) => ValidationError[];
  /**
   * Validate a specific cell
   * @param rowIndex - Index into the currently displayed data
   * @param columnKey - Column key
   * @param value - Value to validate (usually `row[columnKey]`)
   * @param row - Row object
   */
  validateCell: (
    rowIndex: number,
    columnKey: string,
    value: unknown,
    row: TableRow,
  ) => ValidationError[];
  /**
   * Get validation errors for a cell
   * @param rowIndex - Index into the currently displayed data
   * @param columnKey - Column key
   */
  getCellErrors: (rowIndex: number, columnKey: string) => ValidationError[];
  /**
   * Check if a cell has validation errors
   * @param rowIndex - Index into the currently displayed data
   * @param columnKey - Column key
   */
  hasCellError: (rowIndex: number, columnKey: string) => boolean;
  /** Clear all validation errors */
  clearErrors: () => void;

  // --- Column Visibility Methods ---
  /**
   * Toggle column visibility
   * @param columnKey - Column key to toggle
   */
  toggleColumn: (columnKey: string) => void;
  /** Show all hidden columns */
  showAllColumns: () => void;
  /** Reset columns to their default visibility state */
  resetColumns: () => void;
  /**
   * Check if a column is currently visible
   * @param columnKey - Column key to check
   */
  isColumnVisible: (columnKey: string) => boolean;

  // --- Import Methods ---
  /**
   * Open a file picker and parse the chosen file.
   * Takes **no arguments** (the component opens its own picker).
   * @returns Parsed rows, or `[]` when the user cancels / parsing yields nothing
   */
  pickAndImport: () => Promise<TableRow[]>;
  /**
   * Import data from a string
   * @param content - Raw CSV or JSON text
   * @param type - Input format
   * @returns Parsed rows
   */
  importFromString: (content: string, type: "csv" | "json") => TableRow[];

  // --- Focus/Edit Methods ---
  /**
   * Focus a specific cell
   * @param rowIndex - Index into the currently displayed data
   * @param columnKey - Column key
   */
  focusCell: (rowIndex: number, columnKey: string) => void;
  /**
   * Start editing the currently focused cell.
   * Requires a prior {@link TableInstance.focusCell} call; no-op otherwise.
   */
  startEdit: () => void;
  /** Clear the current cell focus */
  clearFocus: () => void;

  // --- Sort Methods ---
  /**
   * Sort by a column
   * @param key - Column key to sort by
   * @param order - Sort direction ('asc' | 'desc')
   */
  sortBy: (key: string, order: "asc" | "desc") => void;
  /** Clear all sorting */
  clearSort: () => void;

  // --- Scroll Methods ---
  /**
   * Scroll to a specific row
   * @param keyOrIndex - Row key (per `rowKey`) or row index
   */
  scrollToRow: (keyOrIndex: string | number) => void;

  // --- Inline Edit Methods ---
  /** Get all edit records (editing cell/row + modified cells + inserted rows) */
  getEditRecords: () => TableEditRecords;
  /** Get modified cell details (oldValue / value / row) */
  getModifiedRecords: () => ModifiedRecord[];
  /** Get row keys marked as inserted via `markInserted` */
  getInsertedRows: () => (string | number)[];
  /** Clear all modified cell tracking */
  clearModifiedCells: () => void;
  /**
   * Start editing an entire row
   * @param rowIndex - Index into the currently displayed data (**not** a row object)
   */
  startRowEdit: (rowIndex: number) => void;
  /** Cancel the current row edit. Takes no arguments. */
  cancelRowEdit: () => void;
  /** Commit the current row edit. Takes no arguments. */
  saveRowEdit: () => void;
  /**
   * Mark a row as inserted (for tracking new rows)
   * @param row - Row to mark
   */
  markInserted: (row: TableRow) => void;

  // --- Data Methods ---
  /**
   * Re-run the server-side query described by `proxyConfig`.
   *
   * Takes **no arguments** and is a no-op when `proxyConfig` is absent —
   * to load a local array use {@link TableInstance.setData} instead.
   * @returns Resolves once the query settles (never rejects; failures are logged).
   */
  loadData: () => Promise<void>;
  /**
   * Get the latest full data (before sort/filter/pagination/tree flatten).
   * Copy depth follows `dataIsolation`: `"shared"` copies only the top-level row
   * objects, `"deep"` clones nested values too.
   */
  getData: () => TableRow[];
  /**
   * Get the currently displayed data (after sort/filter/pagination/tree flatten)
   */
  getDisplayData: () => TableRow[];
  /**
   * Replace the internal data source (does not mutate the `data` prop).
   * Emits `update:data` when the parent binds `v-model:data` (or `@update:data`).
   * @param rows - New rows
   */
  setData: (rows: TableRow[]) => void;

  // --- Zoom Methods ---
  /** Toggle zoom/fullscreen mode */
  toggleZoom: () => void;
  /**
   * Whether the table is currently in zoom mode.
   *
   * Exposed as a `Ref` on the component, but the public instance proxy
   * shallow-unwraps it, so read it as a plain boolean.
   */
  isZoomed: boolean;

  // --- Grouped Views ---
  // 与上面扁平方法指向**同一批函数**（`t.selection.clear === t.clearSelection`），
  // 仅用于按域发现 API。扁平方法全部保留，不做移除或改名。
  // 分组内只放**方法**（不放大状态），避免出现「同一状态在扁平处是值、在分组处是 Ref」。

  /** 选择域：`clear` / `getRows` / `set` / `clearRadio` / `setRadioValue` */
  selection: {
    clear: () => void;
    getRows: () => TableRow[];
    set: (keys: (string | number)[]) => void;
    clearRadio: () => void;
    setRadioValue: (key: string | number | null) => void;
  };
  /** 编辑域：`getRecords` / `getModified` / `getInserted` / `clearModified` / `startRow` / `cancelRow` / `saveRow` / `markInserted` */
  edit: {
    getRecords: () => TableEditRecords;
    getModified: () => ModifiedRecord[];
    getInserted: () => (string | number)[];
    clearModified: () => void;
    startRow: (rowIndex: number) => void;
    cancelRow: () => void;
    saveRow: () => void;
    markInserted: (row: TableRow) => void;
  };
  /** 数据域（`rows`）：`get` / `getDisplay` / `set` / `reload`（`reload` 即 `loadData`） */
  rows: {
    get: () => TableRow[];
    getDisplay: () => TableRow[];
    set: (rows: TableRow[]) => void;
    reload: () => Promise<void>;
  };
  /** 列域（`cols`）：`toggle` / `showAll` / `reset` / `isVisible` */
  cols: {
    toggle: (columnKey: string) => void;
    showAll: () => void;
    reset: () => void;
    isVisible: (columnKey: string) => boolean;
  };
  /** 排序域：`by` / `clear` */
  sort: {
    by: (key: string, order: "asc" | "desc") => void;
    clear: () => void;
  };
  /** 筛选域（`filters`）：`clear` / `reset` / `recover` / `activeCount` / `getStates` */
  filters: {
    clear: () => void;
    reset: (key?: string) => void;
    recover: (key?: string) => void;
    activeCount: () => number;
    getStates: () => Record<string, FilterState>;
  };
  /** 树形域：`expandAll` / `collapseAll` / `toggle` / `getExpandedKeys` */
  tree: {
    expandAll: () => void;
    collapseAll: () => void;
    toggle: (row: TableRow) => void;
    /** 只读展开集（= 扁平方法 `getTreeExpandedKeys`） */
    getExpandedKeys: () => Array<string | number>;
  };
  /** 验证域：`all` / `row` / `cell` / `getErrors` / `hasError` / `clear` */
  validation: {
    all: () => ValidationError[];
    row: (rowIndex: number, row: TableRow) => ValidationError[];
    cell: (rowIndex: number, columnKey: string, value: unknown, row: TableRow) => ValidationError[];
    getErrors: (rowIndex: number, columnKey: string) => ValidationError[];
    hasError: (rowIndex: number, columnKey: string) => boolean;
    clear: () => void;
  };
  /** 键盘域：`focusCell` / `startEdit` / `clearFocus` */
  keyboard: {
    focusCell: (rowIndex: number, columnKey: string) => void;
    startEdit: () => void;
    clearFocus: () => void;
  };
  /** 导出域：`csv` / `excel` / `json` */
  export: {
    csv: (customFilename?: string) => void;
    excel: (customFilename?: string) => void;
    json: (customFilename?: string) => void;
  };
  /** 导入域：`pick` / `fromString` */
  import: {
    pick: () => Promise<TableRow[]>;
    fromString: (content: string, type: "csv" | "json") => TableRow[];
  };
  /** 视口域：`scrollToRow` / `toggleZoom` */
  view: {
    scrollToRow: (keyOrIndex: string | number) => void;
    toggleZoom: () => void;
  };
}

/**
 * YdFlowChart component instance
 *
 * Provides comprehensive flow chart control including zoom, export,
 * undo/redo, node management, clipboard operations, and layout algorithms.
 */
export interface FlowChartInstance {
  // --- Zoom Methods ---
  /** Zoom in on the flow chart */
  zoomIn: () => void;
  /** Zoom out of the flow chart */
  zoomOut: () => void;
  /** Fit the entire flow chart within the viewport */
  fitView: () => void;

  // --- Export Methods ---
  /** Export the flow chart as PNG image（实现返回 `Promise<boolean>`：导出是否成功） */
  exportPng: () => Promise<boolean>;
  /** Export the flow chart as SVG（同上，返回 `Promise<boolean>`） */
  exportSvg: () => Promise<boolean>;
  /** Export the flow chart as JSON */
  exportJSON: () => void;
  /**
   * 弹出文件选择器，从本地 `.json` 文件导入流程图（**无参数**）。
   *
   * @remarks
   * 早期声明为 `(json: string) => void`，但实现 `handleJsonImport` 从未读取该参数 ——
   * 传入的字符串会被静默忽略，实际行为始终是弹文件对话框。0.5.0 起对齐实现。
   * 需要「从内存中的 JSON 字符串导入」请直接用 `useJsonSerializer().deserialize()`。
   */
  importJSON: () => void;
  /** Serialize the current flow chart state */
  serializeFlow: () => FlowData;

  // --- Layout Methods ---
  /** Apply the current layout algorithm to all nodes（实现返回定位后的节点数组） */
  layoutNodes: () => FlowNode[];
  /** Apply force-directed layout algorithm（实现返回定位后的节点数组） */
  applyForceLayout: () => FlowNode[];
  /** Apply circular layout algorithm（同上，返回节点数组） */
  applyCircularLayout: () => FlowNode[];

  // --- Selection Methods ---
  /** Get all currently selected nodes（实现返回的是**节点 id 数组**，不是节点对象） */
  getSelectedNodes: () => string[];
  /** Get all currently selected connections（同上，返回 id 数组） */
  getSelectedConnections: () => string[];
  /** Clear all selections */
  clearSelection: () => void;
  /** Delete all selected elements */
  deleteSelected: () => void;

  // --- Undo/Redo Methods ---
  /** Undo the last action */
  undo: () => void;
  /** Redo the last undone action */
  redo: () => void;
  /** Whether undo is available（实现暴露的是 `getCanUndo()`） */
  getCanUndo: () => boolean;
  /** Whether redo is available（实现暴露的是 `getCanRedo()`） */
  getCanRedo: () => boolean;

  // --- Node Methods ---
  /**
   * 在画布上创建节点（从左侧模板面板拖出）
   * @param template - 模板节点配置
   * @param x - 放置位置 X
   * @param y - 放置位置 Y
   * @returns 新节点；模板未处于拖拽态时返回 `null`
   */
  addNodeFromStencil: (template: StencilNode, x: number, y: number) => FlowNode | null;

  // --- Clipboard Methods ---
  /** Copy selected elements to clipboard */
  copySelected: () => void;
  /** Paste from clipboard（返回新粘贴出的节点 id 数组；剪贴板为空时返回空数组） */
  pasteClipboard: () => string[];
  /** Whether the clipboard has content（实现暴露的是 `getClipboardHasContent()`） */
  getClipboardHasContent: () => boolean;

  // --- Group Methods ---
  /** Group selected elements */
  groupSelected: () => void;
  /** Ungroup selected groups */
  ungroupSelected: () => void;
  /** Get all groups */
  getGroups: () => FlowGroup[];

  // --- Rendering Methods ---
  /** Whether virtual rendering is enabled（实现暴露的是 `getIsVirtualRendering()`） */
  getIsVirtualRendering: () => boolean;
}

// ============================================================================
// Helper Types
// ============================================================================

/**
 * Extract the instance type from a Vue component's defineExpose
 * @example
 * ```typescript
 * import type { ComponentExposed } from '@/components/types'
 * import YdInput from '@/components/base/input/input.vue'
 *
 * const inputRef = ref<ComponentExposed<typeof YdInput>>()
 * ```
 */
export type ComponentExposed<T> = T extends { new (): { $props: infer P } } ? P : never;

/**
 * Utility type to get all methods from an instance type
 */
export type InstanceMethods<T> = {
  [K in keyof T as T[K] extends Function ? K : never]: T[K];
};

/**
 * Utility type to get all reactive properties (non-functions) from an instance type
 */
export type InstanceProperties<T> = {
  [K in keyof T as T[K] extends Function ? never : K]: T[K];
};
