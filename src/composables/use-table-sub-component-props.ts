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
  MergeCell,
  ValidationError,
  TableSize,
} from "../components/data-display/table/types";
import type { TableRow } from "../types";

// ============================================================
// Types
// ============================================================

interface UseTableSubComponentPropsOptions {
  // -- Props (already reactive, passed directly) --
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
  mergeCells: MergeCell[] | undefined;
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
  /**
   * **有效列树**（已应用拖拽覆盖的宽度，含 `children` 多级结构）。
   *
   * ⚠️ 表头必须拿**完整树**（`buildHeaderRows` 要靠 `children` 生成多级表头），
   * 不能拿叶子列；但宽度又必须来自有效列 —— 故单列一个入口。
   */
  getEffectiveColumns: () => Column[];
  /**
   * **横向虚拟滚动是否正在折叠**（= `enabled && renderOptimize && 容器宽已知`）。
   * 未提供 = 未折叠（历史行为），故本组选项全部可选。
   *
   * ⚠️⚠️ 必须是「**正在折叠**」而不是「配置层启用」：降级为全量渲染时（场景不安全 /
   * 容器宽未知），表头必须拿回**完整列树**才能渲染分组表头 —— 若按 `enabled` 判断，
   * 表头会拿到叶子列数组，分组表头的组头会**静默消失**。
   */
  getVirtualXActive?: () => boolean;
  /**
   * 横向虚拟滚动切片后的列（仅启用时有意义）。
   * ⚠️ 必须与表体渲染的列**同源**（叶子列 + 可见性过滤），否则表头与表体会错列。
   */
  getVirtualXColumns?: () => Column[];
  /**
   * **全量**有效列树 —— 表头用它算拖拽索引与固定列偏移。
   * 横向虚拟滚动会把渲染列换成切片，索引必须回到全量列上取。
   */
  getAllColumns?: () => Column[];
  /**
   * **变高行**是否生效（仅虚拟滚动模式）。
   * 未提供 = 未启用（历史行为），故本组选项可选。
   */
  getAutoRowHeight?: () => boolean;
  /**
   * 上报某行的**实测高度**（变高行用）。
   * 未提供 = 不测量（历史行为）。
   */
  measureRow?: (index: number, height: number) => void;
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
  /**
   * 切换某行的展开/折叠。
   *
   * ⚠️ 树形上下文**只有这一个入口**：`treeConfig` 直接透传（表体自己读），
   * 展开状态经 `row._treeExpanded` / `row._treeLevel` 随**行数据**下发。
   * 历史上还有 `getTreeFlatData` / `treeGetIndent` / `getTreeExpandedKeys` 三个入口，
   * 但它们一路传到 `YdTableBody` 后**从未被读取**（零读取死链）→ 已删除。
   */
  treeToggleExpand: (row: TableRow) => void;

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
  /** 横向虚拟滚动**是否正在折叠**（未提供 = 未折叠 = 历史行为） */
  const virtualXOn = () => options.getVirtualXActive?.() === true;

  const headerProps = computed(() => ({
    // ⚠️ 表头拿哪份列，取决于**渲染路径**，两条路径的要求不同：
    //    - 虚拟模式（`getVirtualScroll()`）的表头是**单层**的（`table-header.vue` 的
    //      `virtual-header` 分支只渲染一行，按 `columns` 逐个出 `th`）→ 必须给**叶子列**。
    //      给列树会渲染成「每个组一个 `th`」（3 个组 vs 15 个叶子）→ 表头与表体错位。
    //    - 普通 `<table>` 模式走 `buildHeaderRows`，靠 `children` 生成多级表头 → 必须给**列树**。
    //    列虚拟化生效时用切片后的叶子列（与表体同源）。
    columns: virtualXOn()
      ? (options.getVirtualXColumns?.() ?? options.getLeafColumns())
      : options.getVirtualScroll()
        ? options.getLeafColumns()
        : options.getEffectiveColumns(),
    // ⚠️ 拖拽索引 / 固定列偏移必须回到**全量**列上算 —— 切片会让下标错位
    allColumns: options.getAllColumns?.() ?? options.getEffectiveColumns(),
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
    columns: virtualXOn()
      ? (options.getVirtualXColumns?.() ?? options.getLeafColumns())
      : options.getLeafColumns(),
    data: options.getDisplayData(),
    hover: options.hover,
    stripe: options.stripe,
    virtualScroll: options.getVirtualScroll(),
    rowHeight: options.rowHeight,
    // 变高行：表体据此决定「固定 height」还是「min-height + 内容定高」，并上报实测
    adaptiveRowHeight: options.getAutoRowHeight?.() ?? false,
    measureRow: options.measureRow,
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
    mergeCells: options.mergeCells,
    treeConfig: options.treeConfig,
    treeToggleExpand: options.treeToggleExpand,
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
