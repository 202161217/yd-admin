/**
 * useTableSubComponentProps — Assembles props for table-header and table-body
 *
 * Gathers values from all composables and props into the final
 * `headerProps` and `bodyProps` objects passed to sub-components.
 *
 * Reactive values (computed/ref .value) are accepted as getter functions
 * so that the internal `computed()` can track their dependencies properly.
 * Vue props are already reactive and don't need getter wrappers.
 */

import { computed } from "vue";
import type {
  Column,
  FilterState,
  FormatterFunction,
  RowClassNameFunction,
  CellClassNameFunction,
  RowStyleFunction,
  HeaderClassNameFunction,
  HeaderStyleFunction,
  SpanMethodFunction,
  ValidationError,
  TableSize,
} from "../components/data-display/table/types";
import type { TableRow } from "../types";

// ============================================================
// Types
// ============================================================

interface UseTableSubComponentPropsOptions {
  // -- Props (already reactive, passed directly) --
  columns: Column[];
  stickyHeader: boolean;
  expandable: boolean;
  hover: boolean;
  stripe: boolean;
  rowHeight: number;
  showOverflowTooltip: boolean;
  globalFormatter: FormatterFunction | undefined;
  rowClassName: RowClassNameFunction | undefined;
  cellClassName: CellClassNameFunction | undefined;
  rowStyle: RowStyleFunction | undefined;
  headerClassName: HeaderClassNameFunction | undefined;
  headerStyle: HeaderStyleFunction | undefined;
  headerHeight: number | string | undefined;
  cellHeight: number | string | undefined;
  seqColumn: boolean;
  checkboxColumn: boolean;
  radioColumn: boolean;
  /**
   * 复选框列配置（表级）。
   * 表头需要读 `showAll` 决定是否渲染全选复选框 —— 没有它这个开关就是死的。
   */
  checkboxConfig: import("../components/data-display/table/types").CheckboxConfig | undefined;
  footerData: Record<string, unknown>[] | undefined;
  spanMethod: SpanMethodFunction | undefined;
  editConfig: import("../components/data-display/table/types").EditConfig | undefined;
  editRules: import("../components/data-display/table/types").EditRules | undefined;
  treeConfig: import("../components/data-display/table/types").TreeConfig | undefined;
  customConfig: import("../components/data-display/table/types").CustomConfig | undefined;
  keyboardConfig: import("../components/data-display/table/types").KeyboardConfig | undefined;
  rowDrag: import("../components/data-display/table/types").RowDragConfig | undefined;
  size: TableSize;

  // -- Computed/ref values (wrapped as getters for reactivity) --
  /**
   * 是否启用虚拟滚动。
   *
   * ⚠️ 必须是 getter：`table.vue` 侧传的是 `shouldUseVirtualScroll`（computed），
   * 而它在 `headerProps` / `bodyProps` / `getCellStyle` 里被读取。若传 `.value`
   * 快照，数据量跨过阈值时子组件不会重算 —— 正是「声明了但不生效」那一类。
   */
  getVirtualScroll: () => boolean;
  getLeafColumns: () => Column[];
  getDisplayData: () => TableRow[];
  getExpandedRows: () => Set<string | number>;
  getIsAllExpanded: () => boolean;
  getInsertedRows: () => Set<string | number>;

  // -- Sort context --
  getSortedKeys: () => string[];
  getSortOrders: () => Record<string, string>;
  getSortPriorities: () => Record<string, number>;
  getSortStatesLength: () => number;

  // -- Filter context --
  getFilterStates: () => Record<string, FilterState>;
  getActiveFilterColumn: () => string | null;
  getFilteredKeys: () => string[];
  getFilterOptions: () => Record<string, Array<{ label: string; value: unknown }>>;

  // -- Column resize context --
  getDraggedColumnIndex: () => number | null;
  getDraggedOverColumnIndex: () => number | null;

  // -- Selection context --
  getIsAllChecked: () => boolean;
  getIsIndeterminate: () => boolean;
  getRadioValue: () => string | number | null;
  isRowSelected: (row: TableRow) => boolean;
  isRowRadioSelected: (row: TableRow) => boolean;
  isRowDisabled: (row: TableRow) => boolean;
  isRowRadioDisabled: (row: TableRow) => boolean;

  // -- Virtual scroll context --
  getStartIndex: () => number;
  getTotalHeight: () => number;
  getVisibleRows: () => TableRow[];

  // -- Tree context --
  getTreeFlatData: () => TableRow[];
  treeGetIndent: (level: number) => number;
  treeToggleExpand: (row: TableRow) => void;
  getTreeExpandedKeys: () => Set<string | number>;

  // -- Validation context --
  getCellErrors: (rowIndex: number, columnKey: string) => ValidationError[];
  hasCellError: (rowIndex: number, columnKey: string) => boolean;
  getCellErrorMessage: (rowIndex: number, columnKey: string) => string;

  // -- Custom context --
  isColumnVisible: (key: string) => boolean;

  // -- Keyboard context --
  getFocusedCell: () => { rowIndex: number; columnKey: string } | null;
  getEditingCellState: () => { rowIndex: number; columnKey: string } | null;

  // -- Edit context --
  handleEditSave: (row: TableRow, column: Column, newValue: unknown) => void;
  getModifiedCells: () => Set<string>;
  getEditingRow: () => { rowIndex: number } | null;

  // -- Row drag --
  handleRowDragEnd: (params: {
    dragRow: TableRow;
    dropRow: TableRow;
    newIndex: number;
    oldIndex: number;
  }) => void;

  // -- Cell style --
  getVirtualCellStyle: (col: Column) => Record<string, string> | undefined;
  getNormalCellStyle: (col: Column) => Record<string, string> | undefined;

  // -- Row key --
  getRowKey: (row: TableRow) => string | number;
}

// ============================================================
// Composable
// ============================================================

export function useTableSubComponentProps(options: UseTableSubComponentPropsOptions) {
  const headerProps = computed(() => ({
    columns: options.columns,
    virtualScroll: options.getVirtualScroll(),
    stickyHeader: options.stickyHeader,
    expandable: options.expandable,
    allExpanded: options.getIsAllExpanded(),
    sortedKeys: options.getSortedKeys(),
    sortOrders: options.getSortOrders(),
    headerClassName: options.headerClassName,
    headerStyle: options.headerStyle,
    headerHeight: options.headerHeight,
    cellHeight: options.cellHeight,
    sortPriorities: options.getSortPriorities(),
    sortStatesLength: options.getSortStatesLength(),
    filteredKeys: options.getFilteredKeys(),
    activeFilterKey: options.getActiveFilterColumn(),
    filterStates: options.getFilterStates(),
    filterOptions: options.getFilterOptions(),
    draggedColIndex: options.getDraggedColumnIndex(),
    draggedOverColIndex: options.getDraggedOverColumnIndex(),
    seqColumn: options.seqColumn,
    checkboxColumn: options.checkboxColumn,
    radioColumn: options.radioColumn,
    checkboxConfig: options.checkboxConfig,
    isAllChecked: options.getIsAllChecked(),
    isIndeterminate: options.getIsIndeterminate(),
    radioValue: options.getRadioValue(),
  }));

  function getCellStyle(col: Column): Record<string, string> | undefined {
    if (options.getVirtualScroll()) return options.getVirtualCellStyle(col);
    return options.getNormalCellStyle(col);
  }

  const bodyProps = computed(() => ({
    columns: options.getLeafColumns(),
    data: options.getDisplayData(),
    hover: options.hover,
    stripe: options.stripe,
    virtualScroll: options.getVirtualScroll(),
    rowHeight: options.rowHeight,
    cellHeight: options.cellHeight,
    startIndex: options.getStartIndex(),
    totalHeight: options.getTotalHeight(),
    visibleRows: options.getVisibleRows(),
    expandable: options.expandable,
    expandedRows: options.getExpandedRows(),
    showOverflowTooltip: options.showOverflowTooltip,
    getCellStyle,
    getRowKey: options.getRowKey,
    globalFormatter: options.globalFormatter,
    rowClassName: options.rowClassName,
    cellClassName: options.cellClassName,
    rowStyle: options.rowStyle,
    insertedRows: options.getInsertedRows(),
    seqColumn: options.seqColumn,
    checkboxColumn: options.checkboxColumn,
    radioColumn: options.radioColumn,
    isRowSelected: options.isRowSelected,
    isRowRadioSelected: options.isRowRadioSelected,
    isRowDisabled: options.isRowDisabled,
    isRowRadioDisabled: options.isRowRadioDisabled,
    footerData: options.footerData,
    spanMethod: options.spanMethod,
    treeConfig: options.treeConfig,
    treeData: options.treeConfig ? options.getTreeFlatData() : undefined,
    treeGetIndent: options.treeGetIndent,
    treeToggleExpand: options.treeToggleExpand,
    treeExpandedKeys: options.getTreeExpandedKeys(),
    editRules: options.editRules,
    validationErrors: options.getCellErrors,
    validationHasError: options.hasCellError,
    validationErrorMessage: options.getCellErrorMessage,
    customConfig: options.customConfig,
    isColumnVisible: options.isColumnVisible,
    keyboardConfig: options.keyboardConfig,
    focusedCell: options.getFocusedCell(),
    editingCellState: options.getEditingCellState(),
    editConfig: options.editConfig,
    onEditSave: options.handleEditSave,
    modifiedCells: options.getModifiedCells(),
    editingRow: options.getEditingRow(),
    rowDrag: options.rowDrag,
    onRowDragEnd: options.handleRowDragEnd,
    size: options.size,
  }));

  return { headerProps, bodyProps, getCellStyle };
}
