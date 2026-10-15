/**
 * useTableSubComponentProps — Assembles props for table-header and table-body
 *
 * 把来自各 composable 与表级 props 的值，装配成最终传给 `YdTableHeader` /
 * `YdTableBody` 的 `headerProps` / `bodyProps`。
 *
 * ⚠️⚠️ 本模块**只接受「源」，不接受「取值快照」**（见 {@link TableSubPropsSources}）：
 * 传入的是 `props` 对象本身、`Ref` / `ComputedRef`、以及函数；解包（`.value`）一律
 * 发生在 `computed` **内部**。曾经的契约是「逐字段 getter」（`get hover() { return props.hover }`），
 * 那条不变式只能靠注释 + 测试兜住 —— 一旦有人写成快照，computed 对那个 prop 零依赖，
 * 运行期改 prop 子组件不更新，是**静默**缺陷。现在由类型系统结构性挡住。
 *
 * 为什么 `.value` 必须在 `computed` 内部读：`computed` 只在**求值过程中读取**的属性上
 * 建立依赖。传快照 = 依赖在 computed 之外就已经取好，computed 看不到任何依赖。
 */

import { computed } from "vue";
import type { ComputedRef, Ref } from "vue";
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
  TableSize,
  FooterData,
  EditConfig,
  EditRules,
  TreeConfig,
  CustomConfig,
  KeyboardConfig,
  RowDragConfig,
  CheckboxConfig,
  RowDragEndParams,
  RowKeyGetter,
  TableBodyOutput,
  TableHeaderOutput,
} from "../components/data-display/table/types";
import type { TableRow } from "../types";
import type { UseTableSortReturn } from "./use-table-sort";
import type { UseTableSelectionReturn } from "./use-table-selection";
import type { UseTableVirtualReturn } from "./use-table-virtual";
import type { UseTableVirtualXReturn } from "./use-table-virtual-x";
import type { UseTableTreeReturn } from "./use-table-tree";
import type { UseTableValidationReturn } from "./use-table-validation";
import type { UseTableCustomReturn } from "./use-table-custom";
import type { UseTableKeyboardReturn } from "./use-table-keyboard";

// ============================================================
// Types
// ============================================================

/**
 * 子组件装配会读取的**表级 props 子集**（结构类型）。
 *
 * `table.vue` 直接传它自己的 `props` 对象 —— 于是「`Props` 是否覆盖了装配所需字段」
 * 由**调用点的赋值检查**保证：`Props` 少一个字段或改了字段名，那里立刻报错。
 * 反过来 `Props` 多出字段不会有问题（本接口只是读取视角）。
 *
 * ⚠️ 值一律是**可选**语义（`x?: T`）：真实 props 上未传时就是 `undefined`，
 * 与 `withDefaults` 之后的类型一致。
 */
export interface TableSubPropsSourceProps {
  stickyHeader: boolean;
  expandable: boolean;
  hover: boolean;
  seqColumn: boolean;
  checkboxColumn: boolean;
  radioColumn: boolean;
  formatter?: FormatterFunction;
  rowClassName?: RowClassNameFunction;
  cellClassName?: CellClassNameFunction;
  rowStyle?: RowStyleFunction;
  headerClassName?: HeaderClassNameFunction;
  headerStyle?: HeaderStyleFunction;
  headerHeight?: number | string;
  cellHeight?: number | string;
  checkboxConfig?: CheckboxConfig;
  footerData?: FooterData;
  spanMethod?: SpanMethodFunction;
  mergeCells?: MergeCell[];
  editConfig?: EditConfig;
  editRules?: EditRules;
  treeConfig?: TreeConfig;
  customConfig?: CustomConfig;
  keyboardConfig?: KeyboardConfig;
  rowDrag?: RowDragConfig;
}

/**
 * 子组件 props 装配的**源**。
 *
 * ⚠️ 除 `props` / 函数 / 显式标注可选的几项外，其余一律是 `Ref`（`ComputedRef` 亦满足）
 * —— **不接受裸值**。这是「运行期改 prop 子组件不更新」那一类静默缺陷的结构性防线。
 */
export interface TableSubPropsSources {
  /** 表级 props **对象本身**（不是取值快照） */
  props: TableSubPropsSourceProps;

  // -- 已解析值（考虑全局 config 与显式传入后的结果）--
  resolvedStripe: Ref<boolean>;
  resolvedRowHeight: Ref<number>;
  resolvedShowOverflowTooltip: Ref<boolean>;
  resolvedSize: Ref<TableSize>;

  // -- 列 --
  /**
   * **有效列树**（已应用拖拽覆盖的宽度，含 `children` 多级结构）。
   *
   * ⚠️ 表头必须拿**完整树**（`buildHeaderRows` 要靠 `children` 生成多级表头），
   * 不能拿叶子列；但宽度又必须来自有效列 —— 故单列一个入口。
   */
  effectiveColumns: Ref<Column[]>;
  /** 叶子列（表体渲染用） */
  leafColumns: Ref<Column[]>;
  /**
   * **可见性剪枝后的有效列树**（D-1）—— 表头的**渲染列源**（普通模式）。
   *
   * 列自定义隐藏列必须同时作用于表头与表体；把剪枝提前到列树这一层，
   * 分组表头的组头 `colspan` 才会跟着可见叶子数走。
   */
  visibleColumns: Ref<Column[]>;
  /**
   * **可见叶子列** —— 表头在虚拟模式下（单层表头 / 横向虚拟滚动降级回落）的渲染列源。
   */
  visibleLeafColumns: Ref<Column[]>;
  /**
   * **全量**有效列树 —— 表头用它算**列拖拽索引**。
   *
   * ⚠️ 只给「按**全量列坐标**工作」的消费者：`draggedColIndex` 来自 `mergedColumns`，
   * 剪枝后的列树会让下标错位。**不要**拿它当渲染列源（那正是 D-1：表头渲染全量列、
   * 表体渲染可见列 ⇒ 错列）。
   *
   * 未提供 = 回落 {@link effectiveColumns}（两者在 `table.vue` 里本是同一份）。
   */
  allColumns?: Ref<Column[]>;
  /**
   * 横向虚拟滚动上下文（**只需这两个**）。
   *
   * ⚠️ 未提供 = 未折叠（历史行为），故本项可选。
   * ⚠️⚠️ `active` 是「**正在折叠**」而不是「配置层启用」：降级为全量渲染时
   * （场景不安全 / 容器宽未知），表头必须拿回**完整列树**才能渲染分组表头 ——
   * 若按 `enabled` 判断，表头会拿到叶子列数组，分组表头的组头会**静默消失**。
   */
  virtualX?: Pick<UseTableVirtualXReturn, "active" | "columns">;
  /** 是否启用（纵向）虚拟滚动 */
  virtualScroll: Ref<boolean>;
  /**
   * **变高行**是否生效（仅虚拟滚动模式）。
   * 未提供 = 未启用（历史行为），故本项可选。
   */
  autoRowHeight?: Ref<boolean>;
  /**
   * 上报某行的**实测高度**（变高行用）。
   * 未提供 = 不测量（历史行为），故本项可选。
   */
  measureRow?: (index: number, height: number) => void;

  // -- 数据 --
  displayData: Ref<TableRow[]>;
  expandedRows: Ref<Set<string | number>>;
  isAllExpanded: Ref<boolean>;
  insertedRows: Ref<Set<string | number>>;

  // -- 排序 --
  sort: Pick<UseTableSortReturn, "sortStates" | "sortedKeys" | "sortOrders" | "sortPriorities">;

  // -- 筛选 --
  filterStates: Ref<Record<string, FilterState>>;
  activeFilterColumn: Ref<string | null>;
  filteredKeys: Ref<string[]>;
  filterOptions: Ref<Record<string, Array<{ label: string; value: unknown }>>>;

  // -- 列拖拽 --
  draggedColumnIndex: Ref<number | null>;
  draggedOverColumnIndex: Ref<number | null>;

  // -- 选择 --
  selection: Pick<
    UseTableSelectionReturn,
    | "isAllChecked"
    | "isIndeterminate"
    | "radioValue"
    | "isRowSelected"
    | "isRowRadioSelected"
    | "isRowDisabled"
    | "isRowRadioDisabled"
  >;

  // -- 虚拟滚动 --
  virtual: Pick<UseTableVirtualReturn, "startIndex" | "totalHeight" | "visibleRows">;

  // -- 树 --
  /**
   * 树形上下文**只有这一个入口**：`treeConfig` 直接透传（表体自己读），
   * 展开状态经 `row._treeExpanded` / `row._treeLevel` 随**行数据**下发。
   * 历史上还有 `getTreeFlatData` / `treeGetIndent` / `getTreeExpandedKeys` 三个入口，
   * 但它们一路传到 `YdTableBody` 后**从未被读取**（零读取死链）→ 已删除。
   */
  tree: Pick<UseTableTreeReturn, "toggleExpand">;

  // -- 校验 --
  validation: Pick<
    UseTableValidationReturn,
    "getCellErrors" | "hasCellError" | "getCellErrorMessage"
  >;

  // -- 列自定义 --
  custom: Pick<UseTableCustomReturn, "isColumnVisible">;

  // -- 键盘 --
  keyboard: Pick<UseTableKeyboardReturn, "focusedCell">;

  // -- 编辑 --
  editingCell: Ref<{ rowIndex: number; columnKey: string } | null>;
  editingRow: Ref<{ rowIndex: number } | null>;
  modifiedCells: Ref<Set<string>>;
  handleEditSave: (row: TableRow, column: Column, newValue: unknown) => void;

  // -- 行拖拽 --
  handleRowDragEnd: (params: RowDragEndParams) => void;

  // -- 单元格样式 --
  getVirtualCellStyle: (col: Column) => Record<string, string> | undefined;
  getNormalCellStyle: (col: Column) => Record<string, string> | undefined;
  /**
   * **固定列偏移样式**（`useTableFixed.getFixedStyle`）—— 表头与表体**共用同一个函数**。
   *
   * ⚠️⚠️ 这是「表头 / 表体固定列偏移」的唯一列源。历史缺陷：表头自带一份
   * `computeFixedOffsets(全量叶子列)`，算法同源但**列源**不同 —— 列自定义隐藏列后
   * 表头按全量累加、表体按可见累加，隐藏一个固定列即错位（jsdom 测不出来）。
   * 由装配器下发同一个函数后，两边**结构上不可能错位**。
   */
  getFixedStyle: (col: Column) => Record<string, string> | undefined;

  // -- 行键 --
  getRowKey: RowKeyGetter;
}

// 装配器输出类型 `TableHeaderOutput` / `TableBodyOutput` 由 `table/types.ts` 的
// `TableHeaderProps` / `TableBodyProps` **派生**（键集 ≡ 子组件 prop 名 ⇒ 漂移结构上不可能）。
// 派生写法与实测依据见该文件。此处只做「源 → 输出」的映射。

/** 装配结果 */
export interface UseTableSubComponentPropsReturn {
  headerProps: ComputedRef<TableHeaderOutput>;
  bodyProps: ComputedRef<TableBodyOutput>;
  getCellStyle: (col: Column) => Record<string, string> | undefined;
}

// ============================================================
// Composable
// ============================================================

export function useTableSubComponentProps(
  sources: TableSubPropsSources,
): UseTableSubComponentPropsReturn {
  /** 横向虚拟滚动**是否正在折叠**（未提供 = 未折叠 = 历史行为） */
  const virtualXOn = () => sources.virtualX?.active.value === true;
  /** 折叠生效时的渲染列（与表体同源：可见叶子列） */
  const virtualXColumns = () => sources.virtualX?.columns.value ?? sources.visibleLeafColumns.value;

  const headerProps = computed<TableHeaderOutput>(() => ({
    // ⚠️ 表头拿哪份列，取决于**渲染路径**，两条路径的要求不同：
    //    - 虚拟模式（`sources.virtualScroll.value`）的表头是**单层**的（`table-header.vue` 的
    //      `virtual-header` 分支只渲染一行，按 `columns` 逐个出 `th`）→ 必须给**叶子列**。
    //      给列树会渲染成「每个组一个 `th`」（3 个组 vs 15 个叶子）→ 表头与表体错位。
    //    - 普通 `<table>` 模式走 `buildHeaderRows`，靠 `children` 生成多级表头 → 必须给**列树**。
    //    列虚拟化生效时用切片后的叶子列（与表体同源）。
    // ⚠️⚠️ 三条路径给的都必须是**可见性剪枝后**的列（D-1）—— 曾经普通模式给
    //    `effectiveColumns`（全量），于是「列自定义隐藏列」只作用于表体、表头仍渲染
    //    全量列 ⇒ 表头 3 个 `th` vs 表体 2 个 `td`。剪枝在列树这一层做（`visibleColumns`），
    //    分组表头的组头 `colspan` 才会跟着可见叶子数走。
    columns: virtualXOn()
      ? virtualXColumns()
      : sources.virtualScroll.value
        ? sources.visibleLeafColumns.value
        : sources.visibleColumns.value,
    // ⚠️ 列**拖拽索引**必须回到**全量**列上算 —— `draggedColIndex` 来自 `mergedColumns`
    //    （全量坐标），剪枝 / 切片都会让下标错位。
    allColumns: sources.allColumns?.value ?? sources.effectiveColumns.value,
    // ⚠️ 固定列偏移与表体**共用同一个函数**（列源 = 可见叶子列）—— 见 `getFixedStyle` 的注释
    getFixedStyle: sources.getFixedStyle,
    virtualScroll: sources.virtualScroll.value,
    stickyHeader: sources.props.stickyHeader,
    expandable: sources.props.expandable,
    allExpanded: sources.isAllExpanded.value,
    sortedKeys: sources.sort.sortedKeys.value,
    sortOrders: sources.sort.sortOrders.value,
    headerClassName: sources.props.headerClassName,
    headerStyle: sources.props.headerStyle,
    headerHeight: sources.props.headerHeight,
    cellHeight: sources.props.cellHeight,
    sortPriorities: sources.sort.sortPriorities.value,
    sortStatesLength: sources.sort.sortStates.value.length,
    filteredKeys: sources.filteredKeys.value,
    activeFilterKey: sources.activeFilterColumn.value,
    filterStates: sources.filterStates.value,
    filterOptions: sources.filterOptions.value,
    draggedColIndex: sources.draggedColumnIndex.value,
    draggedOverColIndex: sources.draggedOverColumnIndex.value,
    seqColumn: sources.props.seqColumn,
    checkboxColumn: sources.props.checkboxColumn,
    radioColumn: sources.props.radioColumn,
    checkboxConfig: sources.props.checkboxConfig,
    isAllChecked: sources.selection.isAllChecked.value,
    isIndeterminate: sources.selection.isIndeterminate.value,
    radioValue: sources.selection.radioValue.value,
  }));

  function getCellStyle(col: Column): Record<string, string> | undefined {
    if (sources.virtualScroll.value) return sources.getVirtualCellStyle(col);
    return sources.getNormalCellStyle(col);
  }

  const bodyProps = computed<TableBodyOutput>(() => ({
    columns: virtualXOn() ? virtualXColumns() : sources.leafColumns.value,
    data: sources.displayData.value,
    hover: sources.props.hover,
    stripe: sources.resolvedStripe.value,
    virtualScroll: sources.virtualScroll.value,
    rowHeight: sources.resolvedRowHeight.value,
    // 变高行：表体据此决定「固定 height」还是「min-height + 内容定高」，并上报实测
    adaptiveRowHeight: sources.autoRowHeight?.value ?? false,
    measureRow: sources.measureRow,
    cellHeight: sources.props.cellHeight,
    startIndex: sources.virtual.startIndex.value,
    totalHeight: sources.virtual.totalHeight.value,
    visibleRows: sources.virtual.visibleRows.value,
    expandable: sources.props.expandable,
    expandedRows: sources.expandedRows.value,
    showOverflowTooltip: sources.resolvedShowOverflowTooltip.value,
    getCellStyle,
    getRowKey: sources.getRowKey,
    globalFormatter: sources.props.formatter,
    rowClassName: sources.props.rowClassName,
    cellClassName: sources.props.cellClassName,
    rowStyle: sources.props.rowStyle,
    insertedRows: sources.insertedRows.value,
    seqColumn: sources.props.seqColumn,
    checkboxColumn: sources.props.checkboxColumn,
    radioColumn: sources.props.radioColumn,
    isRowSelected: sources.selection.isRowSelected,
    isRowRadioSelected: sources.selection.isRowRadioSelected,
    isRowDisabled: sources.selection.isRowDisabled,
    isRowRadioDisabled: sources.selection.isRowRadioDisabled,
    footerData: sources.props.footerData,
    spanMethod: sources.props.spanMethod,
    mergeCells: sources.props.mergeCells,
    treeConfig: sources.props.treeConfig,
    treeToggleExpand: sources.tree.toggleExpand,
    editRules: sources.props.editRules,
    validationErrors: sources.validation.getCellErrors,
    validationHasError: sources.validation.hasCellError,
    validationErrorMessage: sources.validation.getCellErrorMessage,
    customConfig: sources.props.customConfig,
    isColumnVisible: sources.custom.isColumnVisible,
    keyboardConfig: sources.props.keyboardConfig,
    focusedCell: sources.keyboard.focusedCell.value,
    editingCellState: sources.editingCell.value,
    editConfig: sources.props.editConfig,
    onEditSave: sources.handleEditSave,
    modifiedCells: sources.modifiedCells.value,
    editingRow: sources.editingRow.value,
    rowDrag: sources.props.rowDrag,
    onRowDragEnd: sources.handleRowDragEnd,
    size: sources.resolvedSize.value,
  }));

  return { headerProps, bodyProps, getCellStyle };
}
