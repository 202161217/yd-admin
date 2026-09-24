/**
 * Component Instance Types
 *
 * TypeScript interfaces for all component expose APIs.
 * Use these types with `InstanceType<typeof Component>` or `ref<ComponentInstance>()`.
 *
 * @module components/types
 */

import type { Ref, ComputedRef, ShallowRef } from "vue";
import type { TabItem } from "../types";
import type { LayoutTheme } from "./layout/layout/types";
import type {
  FlowNode,
  FlowConnection,
  FlowGroup,
  FlowData,
} from "./data-display/flow-chart/types";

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
  getValue: () => unknown;
  /** Get the current selected label text */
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
  /** Whether the conversation is scrolled to the bottom */
  isAtBottom: Ref<boolean>;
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
}

/**
 * YdDrawer component instance
 */
export interface DrawerInstance {
  /** Open the drawer */
  open: () => void;
  /** Close the drawer */
  close: () => void;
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
  /** Whether the dropdown is currently open */
  isOpen: Ref<boolean>;
}

/**
 * YdBackTop component instance
 */
export interface BackTopInstance {
  /** Scroll to the top of the page (alias for scrollToTop) */
  back: () => void;
  /** Scroll to the top of the page */
  scrollToTop: () => void;
  /** Whether the back-to-top button is visible */
  visible: Ref<boolean>;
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
  /** Whether the first panel is collapsed */
  isCollapsedFirst: ComputedRef<boolean>;
  /** Whether the second panel is collapsed */
  isCollapsedSecond: ComputedRef<boolean>;
}

// ============================================================================
// Data Display Component Instances
// ============================================================================

/**
 * YdTree component instance
 */
export interface TreeInstance {
  /** Currently selected node keys */
  selectedKeys: ShallowRef<string[]>;
  /** Currently checked node keys */
  checkedKeys: Ref<string[]>;
  /** Currently expanded node keys */
  expandedKeys: ShallowRef<string[]>;
  /** Keys of nodes in indeterminate (half-checked) state */
  indeterminateKeys: Ref<string[]>;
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
  /**
   * Scroll to a specific node
   * @param key - Node key to scroll to
   */
  scrollToNode: (key: string) => void;
  /**
   * Set checked keys
   * @param keys - Array of node keys to check
   */
  setCheckedKeys: (keys: string[]) => void;
  /**
   * Set selected keys
   * @param keys - Array of node keys to select
   */
  setSelectedKeys: (keys: string[]) => void;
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
  /** Export table data as CSV */
  exportToCSV: () => void;
  /** Export table data as Excel */
  exportToExcel: () => void;
  /** Export table data as JSON */
  exportToJSON: () => void;

  // --- Filter Methods ---
  /** Clear all active filters */
  clearAllFilters: () => void;
  /** Get the count of currently active filters */
  getActiveFilterCount: () => number;
  /** Access filter states directly */
  filterStates: Ref<Map<string, unknown>>;

  // --- Selection Methods ---
  /** Clear all row selections */
  clearSelection: () => void;
  /** Get all currently selected rows */
  getSelectedRows: () => unknown[];
  /**
   * Set selection state for rows
   * @param rows - Rows to select
   */
  setSelection: (rows: unknown[]) => void;

  // --- Radio Selection Methods ---
  /** Clear radio button selection */
  clearRadio: () => void;
  /**
   * Set the radio button value
   * @param value - Value to select
   */
  setRadioValue: (value: unknown) => void;

  // --- Tree/Expand Methods ---
  /** Expand all expandable rows */
  expandAll: () => void;
  /** Collapse all expanded rows */
  collapseAll: () => void;
  /**
   * Toggle expand state of a specific row
   * @param row - Row to toggle
   */
  toggleExpandRow: (row: unknown) => void;

  // --- Validation Methods ---
  /** Validate all editable cells */
  validateAll: () => Promise<boolean>;
  /**
   * Validate a specific row
   * @param row - Row to validate
   */
  validateRow: (row: unknown) => Promise<boolean>;
  /**
   * Validate a specific cell
   * @param row - Row containing the cell
   * @param column - Column key
   */
  validateCell: (row: unknown, column: string) => Promise<boolean>;
  /**
   * Get validation errors for a cell
   * @param row - Row containing the cell
   * @param column - Column key
   */
  getCellErrors: (row: unknown, column: string) => string[];
  /**
   * Check if a cell has validation errors
   * @param row - Row containing the cell
   * @param column - Column key
   */
  hasCellError: (row: unknown, column: string) => boolean;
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
   * Pick and import data from a file
   * @param file - File to import
   */
  pickAndImport: (file: File) => Promise<void>;
  /**
   * Import data from a string
   * @param data - Data string to import
   */
  importFromString: (data: string) => void;

  // --- Focus/Edit Methods ---
  /**
   * Focus a specific cell
   * @param row - Row containing the cell
   * @param column - Column key
   */
  focusCell: (row: unknown, column: string) => void;
  /**
   * Start editing a cell
   * @param row - Row to edit
   * @param column - Column key
   */
  startEdit: (row: unknown, column: string) => void;
  /** Clear the current cell focus */
  clearFocus: () => void;

  // --- Sort Methods ---
  /**
   * Sort by a column
   * @param column - Column key to sort by
   * @param direction - Sort direction ('asc' | 'desc')
   */
  sortBy: (column: string, direction: "asc" | "desc") => void;
  /** Clear all sorting */
  clearSort: () => void;

  // --- Scroll Methods ---
  /**
   * Scroll to a specific row
   * @param row - Row to scroll to
   */
  scrollToRow: (row: unknown) => void;

  // --- Inline Edit Methods ---
  /** Get all edit records (changed cells) */
  getEditRecords: () => Map<string, unknown>;
  /** Clear all modified cell tracking */
  clearModifiedCells: () => void;
  /**
   * Start editing an entire row
   * @param row - Row to start editing
   */
  startRowEdit: (row: unknown) => void;
  /**
   * Cancel row editing
   * @param row - Row to cancel editing for
   */
  cancelRowEdit: (row: unknown) => void;
  /**
   * Save row edit changes
   * @param row - Row to save
   */
  saveRowEdit: (row: unknown) => Promise<void>;
  /**
   * Mark a row as inserted (for tracking new rows)
   * @param row - Row to mark
   */
  markInserted: (row: unknown) => void;

  // --- Data Methods ---
  /**
   * Load new data into the table
   * @param data - Array of data items
   */
  loadData: (data: unknown[]) => void;

  // --- Zoom Methods ---
  /** Toggle zoom/fullscreen mode */
  toggleZoom: () => void;
  /** Whether the table is currently in zoom mode */
  isZoomed: () => boolean;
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
  /** Export the flow chart as PNG image */
  exportPng: () => void;
  /** Export the flow chart as SVG */
  exportSvg: () => void;
  /** Export the flow chart as JSON */
  exportJSON: () => void;
  /**
   * Import a flow chart from JSON
   * @param json - Flow chart JSON data
   */
  importJSON: (json: string) => void;
  /** Serialize the current flow chart state */
  serializeFlow: () => FlowData;

  // --- Layout Methods ---
  /** Apply the current layout algorithm to all nodes */
  layoutNodes: () => void;
  /** Apply force-directed layout algorithm */
  applyForceLayout: () => void;
  /** Apply circular layout algorithm */
  applyCircularLayout: () => void;

  // --- Selection Methods ---
  /** Get all currently selected nodes */
  getSelectedNodes: () => FlowNode[];
  /** Get all currently selected connections */
  getSelectedConnections: () => FlowConnection[];
  /** Clear all selections */
  clearSelection: () => void;
  /** Delete all selected elements */
  deleteSelected: () => void;

  // --- Undo/Redo Methods ---
  /** Undo the last action */
  undo: () => void;
  /** Redo the last undone action */
  redo: () => void;
  /** Whether undo is available */
  canUndo: () => boolean;
  /** Whether redo is available */
  canRedo: () => boolean;

  // --- Node Methods ---
  /**
   * Add a node from the stencil panel
   * @param stencilNode - Stencil node configuration
   */
  addNodeFromStencil: (stencilNode: unknown) => void;

  // --- Clipboard Methods ---
  /** Copy selected elements to clipboard */
  copySelected: () => void;
  /** Paste from clipboard */
  pasteClipboard: () => void;
  /** Whether the clipboard has content */
  clipboardHasContent: () => boolean;

  // --- Group Methods ---
  /** Group selected elements */
  groupSelected: () => void;
  /** Ungroup selected groups */
  ungroupSelected: () => void;
  /** Get all groups */
  getGroups: () => FlowGroup[];

  // --- Rendering Methods ---
  /** Whether virtual rendering is enabled */
  isVirtualRendering: () => boolean;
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
