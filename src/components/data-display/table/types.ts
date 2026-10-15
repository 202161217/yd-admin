/**
 * YdTable 共享类型定义
 */
import type { VNode } from "vue";
import type { ComponentSize, TableRow } from "../../../types";

/** 表格尺寸 — 同 ComponentSize */
export type TableSize = ComponentSize;

/** 特殊列类型 */
export type ColumnType = "seq" | "checkbox" | "radio";

/** 复选框列配置 */
export interface CheckboxConfig {
  /** 是否显示全选复选框 */
  showAll?: boolean;
  /** 禁用行选择的条件 */
  disabled?: (row: Record<string, unknown>, index: number) => boolean;
  /** 勾选前的拦截，返回 false 取消勾选 */
  beforeCheck?: (row: Record<string, unknown>, index: number) => boolean;
  /**
   * 翻页 / 改每页条数时是否**保留**已选中的行（跨页保留）。
   *
   * - `false`（**默认**，对齐 vxe-table / Element Plus）：翻页即清空选中；
   * - `true`：跨页保留，回到原页时原行仍处于勾选态。
   *
   * @remarks 0.4.5 之前本项不存在，选中 key 会静默跨页残留 —— 由于
   * `getSelectedRows()` 只返回**当前页**内的行，残留的 key 既不显示也无法取回，
   * 属于「看不见的状态」。现在由本项显式定义语义。
   */
  reserve?: boolean;
}

/** 单选框列配置 */
export interface RadioConfig {
  /** 禁用行选择的条件 */
  disabled?: (row: Record<string, unknown>, index: number) => boolean;
}

/**
 * 列格式化函数
 * @param value - 单元格原始值
 * @param row   - 当前行数据
 * @param column - 当前列定义
 * @returns 格式化后的显示文本
 */
export type FormatterFunction = (
  value: unknown,
  row: Record<string, unknown>,
  column: Column,
) => string | number;

/**
 * 行样式类名函数
 * @param row   - 当前行数据
 * @param index - 行索引
 * @returns CSS 类名（字符串、对象或数组）
 */
export type RowClassNameFunction = (
  row: Record<string, unknown>,
  index: number,
) => string | Record<string, boolean> | Array<string | Record<string, boolean>>;

/**
 * 单元格样式类名函数
 * @param row    - 当前行数据
 * @param column - 当前列定义
 * @param index  - 行索引
 * @returns CSS 类名（字符串、对象或数组）
 */
export type CellClassNameFunction = (
  row: Record<string, unknown>,
  column: Column,
  index: number,
) => string | Record<string, boolean> | Array<string | Record<string, boolean>>;

/**
 * 列头样式类名函数
 * @param column - 当前列定义
 * @returns CSS 类名（字符串、对象或数组）
 */
export type HeaderClassNameFunction = (
  column: Column,
) => string | Record<string, boolean> | Array<string | Record<string, boolean>>;

/**
 * 行样式函数
 * @param row   - 当前行数据
 * @param index - 行索引
 * @returns 行内样式对象
 */
export type RowStyleFunction = (
  row: Record<string, unknown>,
  index: number,
) => Record<string, string> | undefined;

/**
 * 列头样式函数
 * @param column - 当前列定义
 * @returns 行内样式对象
 */
export type HeaderStyleFunction = (column: Column) => Record<string, string> | undefined;

/**
 * 自定义筛选匹配方法（列级 `Column.filterMethod` / 表级 `filterMethod`）。
 *
 * 返回 `true` 保留该行，`false` 过滤掉该行。
 *
 * ⚠️ **一旦某列解析到 `filterMethod`，该列的内置匹配（text / number / date /
 * select）会被整体短路** —— 自定义方法对该列的所有筛选状态负全责，包括
 * `select` 类型（此时不再走「选中值集合成员」的语义，也不再走倒排索引快路径）。
 *
 * ⚠️ **函数身份即缓存键**：`filteredData` 的缓存会记住函数的**引用**。请在
 * 组件外（或 `columns` 定义处）放置稳定引用，不要写内联箭头函数 —— 每次渲染
 * 都新建引用会让筛选结果缓存反复失效（并可能返回上一次的结果直到下一次重算）。
 *
 * @param value - 该行在该列上的原始单元格值（即 `row[key]`）
 * @param row   - 当前行数据
 */
export type FilterMethod = (value: unknown, row: Record<string, unknown>) => boolean;

/**
 * 列筛选类型（`Column.filterType` / `FilterState.type` / 筛选下拉分支的**唯一真源**）。
 *
 * ⚠️ 四处必须同源：`Column.filterType`、`FilterState.type`、`UseTableFilterColumn.filterType`、
 * 筛选下拉组件的 prop。历史上的写法是每处各抄一份字面量联合 —— 改漏一处就出现
 * 「某类型在主表可用、下拉里没有对应分支」的漂移。
 *
 * 未知取值（JS 调用方直接传字符串）一律按 `text` 兜底，与
 * `use-table-filter` 的 `buildResetState`（`column.filterType ?? "text"`）口径一致。
 */
export type ColumnFilterType = "text" | "number" | "select" | "date";

/** 表格列定义 */
export interface Column {
  /** 特殊列类型：seq=序号列, checkbox=复选框列, radio=单选框列 */
  type?: ColumnType;
  title: string;
  key: string;
  width?: string | number;
  minWidth?: string | number;
  /**
   * 列最大宽度。
   *
   * - **拖拽调宽**（`resizable`）会被钳制在此值以内（可解析为像素时）；
   * - 渲染时同时写入 `max-width`，但**实际封顶效果取决于表格布局算法**：
   *   自动表格布局对单元格 `max-width` 的支持在浏览器间并不一致。
   *   需要「列宽严格可控」时，请配合表级令牌 `--yd-table-layout: fixed`
   *   （见 `docs/components/table.md` 的「表格布局」）。
   *
   * `%` / `auto` / `rem` / `calc()` 无法解析为像素 → **不参与拖拽钳制**（交给 CSS）。
   */
  maxWidth?: string | number;
  sortable?: boolean;
  /**
   * 点击本列表头时**不清理其它列的排序**（即本列参与多列排序，无需按住 Shift）。
   *
   * 与表级 `sortConfig.multiple` 的区别：本项只对**本列**的点击生效。
   * @remarks 2026-10-10 之前本字段只存在于文档 / demo / README，`Column` 类型里
   * 没有、也从未接线 —— 属于「文档承诺了但功能不存在」。现已补全。
   */
  multipleSortable?: boolean;
  /** 支持列宽调整 */
  resizable?: boolean;
  /** 支持列拖拽排序 */
  draggable?: boolean;
  align?: "left" | "center" | "right";
  /** 列头对齐方式（不设置则使用 align） */
  headerAlign?: "left" | "center" | "right";
  /** 列格式化函数 */
  formatter?: FormatterFunction;
  fixed?: "left" | "right";
  /** 内容溢出时显示省略号 + tooltip */
  showOverflowTooltip?: boolean;
  /** 启用列筛选 */
  filterable?: boolean;
  /** 筛选类型 */
  filterType?: ColumnFilterType;
  /** 预设筛选选项（select 类型用） */
  filterOptions?: Array<{ label: string; value: string | number }>;
  /**
   * 自定义筛选匹配方法（**列级**，优先于表级 `filterMethod`）。
   *
   * 存在时该列的内置匹配（text/number/date/select）被整体短路，见 `FilterMethod`。
   */
  filterMethod?: FilterMethod;
  /**
   * 筛选**默认值**（「重置」的目标状态）。
   *
   * 声明后，「重置」该列筛选（面板的「重置」按钮 / `tableRef.resetFilter(key)`）会把
   * 筛选状态恢复到此值；未声明时「重置」等价于清空（与 `clearFilter` 行为一致）。
   *
   * 只需写要约束的字段（如 `{ type: "select", selectedValues: ["active"] }`），
   * 未写的字段重置后即为「未约束」。`key` 由表格按列 key 填充，无需（也不应）声明。
   */
  filterDefault?: Partial<Omit<FilterState, "key">>;
  /** 多级表头子列定义 */
  children?: Column[];
  /** 是否可编辑（Phase 2.3） */
  editable?: boolean;
  /** 单元格编辑器类型 */
  editor?: "input" | "select" | "number" | "date" | "textarea";
  /** 编辑器配置 */
  editorOptions?: {
    /** select 类型的选项列表 */
    options?: Array<{ label: string; value: string | number }>;
    /** placeholder */
    placeholder?: string;
    /** 是否禁用 */
    disabled?: boolean;
  };
  /** 自定义排序方法（Phase 2.5） */
  sortMethod?: SortMethod;
  /** 声明式 slot 映射 */
  slots?: {
    /** 自定义单元格内容 slot 名 */
    default?: string;
    /** 自定义列头 slot 名 */
    header?: string;
    /** 自定义编辑器 slot 名 */
    edit?: string;
  };
  /** 自定义单元格渲染函数，返回 VNode */
  renderCell?: (row: Record<string, unknown>, column: Column, rowIndex: number) => VNode;
  /**
   * 自定义**列头**渲染函数，返回 VNode（D10 新增）。
   *
   * 与 `renderCell` 对称：列头内容从「一个字符串 `title`」升级为「一个渲染函数」。
   * 落点是 `table-header.vue` 的 `th-content`，**不含**排序按钮 / 筛选按钮 ——
   * 那些是表格自己按 `sortable` / `filterable` 追加的兄弟节点，自定义列头不必
   * （也无法）重复实现。
   *
   * @remarks 优先级：表格插槽 `header-<key>`（或 `slots.header` 指定的名字）
   * 存在时**盖过**本函数；两者都没有才回落到 `<span>{{ title }}</span>`。
   */
  renderHeader?: (column: Column) => VNode;
  /**
   * 自定义**编辑器**渲染函数，返回 VNode（D10 新增）。
   *
   * 仅在「该单元格正处于编辑态」时被调用 —— 编辑态由 `editable` + `editor`
   * （以及 `editConfig.trigger` / `beforeEdit` / `activeMethod`）决定，
   * 本函数只替换**编辑态下的那个控件**（内置是 `input` / `select` / `textarea`）。
   * 因此声明本函数时**仍需**给出 `editor`（它同时决定编辑触发时机）。
   *
   * ⚠️ 自定义控件需自行 `emit` 值变更：调用 `tableRef.updateCell(row, key, value)`
   * 或走 `edit` 事件，否则值不会写回。
   *
   * @remarks 优先级同 `renderHeader`：`edit-<key>`（或 `slots.edit`）插槽优先。
   */
  renderEdit?: (
    row: Record<string, unknown>,
    column: Column,
    value: unknown,
    rowIndex: number,
  ) => VNode;
}

/**
 * Flatten a column tree to leaf columns only
 */
export function getLeafColumns(columns: Column[]): Column[] {
  const leaves: Column[] = [];
  function collect(cols: Column[]) {
    for (const col of cols) {
      if (!col.children?.length) leaves.push(col);
      else collect(col.children);
    }
  }
  collect(columns);
  return leaves;
}

/** 排序状态 */
export interface SortState {
  key: string;
  order: "asc" | "desc" | null;
  priority: number;
}

/** 表格尾部汇总数据 */
export type FooterData = Record<string, unknown>[];

/** 筛选状态 */
export interface FilterState {
  key: string;
  type: ColumnFilterType;
  operator?: "contains" | "equals" | "startsWith" | "endsWith";
  value?: string;
  min?: number;
  max?: number;
  /**
   * 日期区间（仅 `type: "date"`）。
   *
   * - `start` / `end` 只写一端时只约束该端；
   * - 边界**不含时间部分**时按**本地日历日**比较（`2026-01-01` 命中 `2026-01-01 10:30`）；
   *   含时间部分（如 `2026-01-01 10:30`）时按**毫秒**比较；
   * - 边界无法解析为日期时**忽略该边界**（DEV 告警一次）。
   *
   * ⚠️ `type: "date"` 的匹配**只读本字段**，不再读 `value`（`value` 仅用于 `text` / `number`）。
   * 语义见 `src/composables/table-date-value.ts`。
   */
  dateRange?: { start?: string; end?: string };
  selectedValues?: Array<string | number>;
}

/** 单元格合并方法返回值 */
export interface SpanResult {
  rowspan: number;
  colspan: number;
}

/** 单元格合并方法（Phase 2.2） */
export type SpanMethodFunction = (params: {
  row: Record<string, unknown>;
  column: Column;
  rowIndex: number;
  columnIndex: number;
}) => SpanResult | undefined;

/**
 * 声明式单元格合并项（A29）—— `spanMethod` 的数据版替代。
 *
 * 每条描述**一个合并区**的左上角锚点及其跨度；组件据此自动隐藏被覆盖的单元格。
 * 与 `spanMethod` 二选一：`spanMethod` 存在时优先，`mergeCells` 仅在未提供 `spanMethod` 时生效。
 *
 * @remarks `row` 是**当前渲染数据**（排序 / 筛选 / 分页后）的行下标，从 0 起；
 * 因此数据被重排后同一份配置指向的行会变化 —— 静态表头式合并可放心用，
 * 动态数据请改用 `spanMethod`（可按 `rowKey` 计算）。
 */
export interface MergeCell {
  /** 合并区左上角所在行下标（当前渲染数据，从 0 起） */
  row: number;
  /** 合并区左上角所在列的 `Column.key` */
  col: string;
  /** 纵向跨行数（默认 1，即不跨行） */
  rowspan?: number;
  /** 横向跨列数（默认 1，即不跨列） */
  colspan?: number;
}

/**
 * 声明式**表尾**合并项（A30）—— `mergeCells` 的表尾版。
 *
 * 每条描述 `footerData` 里**一个合并区**的左上角锚点及其**横向**跨度；
 * 组件据此自动隐藏被覆盖的表尾单元格。与 `mergeCells` 是两套独立配置
 * （表尾行下标与数据行下标是不同坐标系，共用一份配置没有意义）。
 *
 * @remarks
 * - `row` 是 **`footerData` 数组的行下标**（从 0 起），不是数据行下标；
 * - **只支持横向跨列（`colspan`）**：纵向跨行（`rowspan`）在虚拟滚动模式下
 *   表尾是 `display: flex` 的 `div` 行，**无法表达跨行单元格** —— 与其提供一个
 *   只在普通模式生效、虚拟模式静默失效的字段，不如不提供；需要跨行表尾请用
 *   `#footer` 插槽自行渲染 `<tr>`；
 * - 锚点列不存在（`col` 拼错 / 列被移除）时该条**静默忽略**，与 `mergeCells` 同口径；
 * - 跨度为 1 的项视为「无合并」，不影响渲染。
 *
 * @example
 * ```html
 * <!-- columns: label / amount / tax；表尾首行把 label + amount 合成一格 -->
 * <YdTable
 *   :columns="columns"
 *   :data="data"
 *   :footer-data="[{ label: '合计', amount: 300, tax: 30 }]"
 *   :merge-footer-items="[{ row: 0, col: 'label', colspan: 2 }]"
 * />
 * ```
 */
export interface MergeFooterItem {
  /** 合并区左上角所在**表尾行**下标（`footerData` 数组下标，从 0 起） */
  row: number;
  /** 合并区左上角所在列的 `Column.key` */
  col: string;
  /** 横向跨列数（默认 1，即不跨列） */
  colspan?: number;
}

/**
 * 单条单元格变更明细（`getModifiedRecords()` 的元素）
 */
export interface ModifiedRecord {
  /** 行唯一标识（解析结果；rowKey 字段缺失时为下标兜底值 `__row_N`） */
  rowKey: string | number;
  /** 列 key */
  columnKey: string;
  /** 变更前的值 */
  oldValue: unknown;
  /** 变更后的值 */
  value: unknown;
  /** 变更后的整行数据（新对象，与 `edit` 事件首个参数同一个引用） */
  row: Record<string, unknown>;
}

/**
 * 编辑记录快照（`getEditRecords()` 返回值）
 */
export interface TableEditRecords {
  /** 当前正在编辑的单元格（null = 无） */
  editingCell: { rowIndex: number; columnKey: string } | null;
  /** 当前正在整行编辑的行（null = 无） */
  editingRow: { rowIndex: number } | null;
  /** 已修改单元格明细（按 `rowKey:columnKey` 去重） */
  modified: ModifiedRecord[];
  /** 已通过 `markInserted` 标记为新增的行 key */
  inserted: (string | number)[];
}

/** 单元格编辑配置（Phase 2.3） */
export interface EditConfig {
  /** 触发编辑方式 */
  trigger?: "click" | "dblclick";
  /** 编辑模式：cell=单格，row=整行同时进入编辑（每格仍各自提交） */
  mode?: "cell" | "row";
  /** 编辑前拦截，返回 false 取消编辑 */
  beforeEdit?: (params: { row: Record<string, unknown>; column: Column }) => boolean;
  /** 编辑后回调 */
  afterEdit?: (params: {
    row: Record<string, unknown>;
    column: Column;
    value: unknown;
    oldValue: unknown;
  }) => void;
  /** 已修改单元格高亮 */
  showUpdateStatus?: boolean;
  /**
   * 新增行高亮（需配合 `markInserted`）。
   *
   * 与 `showUpdateStatus` 对齐：默认 `true`，只有显式写 `false` 才关。
   * ⚠️ 只影响**渲染**：`markInserted` 记录的行 key 仍会由 `getInsertedRows()` 返回。
   */
  showInsertStatus?: boolean;
  /**
   * 点击/双击另一单元格时，对正在编辑的单元格的处理方式。
   * - `"commit"`（默认）：先提交当前输入值，再切换编辑目标
   * - `"discard"`：放弃当前输入值
   * - `false`：不处理（保持原状，由 blur 自行提交）
   */
  autoClear?: boolean | "commit" | "discard";
  /** 可编辑条件动态控制 */
  activeMethod?: (params: { row: Record<string, unknown>; column: Column }) => boolean;
}

/** 右键菜单项（Phase 2.4） */
export interface ContextMenuItem {
  /** 唯一标识 */
  key: string;
  /** 显示文本 */
  label: string;
  /** 图标名称 */
  icon?: string;
  /** 是否禁用 */
  disabled?: boolean;
  /** 此项后显示分割线 */
  divider?: boolean;
}

/** 右键菜单配置（Phase 2.4） */
export interface MenuConfig {
  /** 菜单项列表或动态返回函数 */
  items:
    | ContextMenuItem[]
    | ((params: {
        row: Record<string, unknown>;
        column?: Column;
        rowIndex: number;
      }) => ContextMenuItem[]);
}

/** 默认排序配置（Phase 2.5） */
export interface DefaultSort {
  /** 排序列 key */
  key: string;
  /** 排序方向 */
  order: "asc" | "desc";
}

/**
 * 排序配置 —— 控制点击表头时的排序行为。
 *
 * 不传时行为与历史版本完全一致：单列排序（多列需按住 Shift），
 * 循环顺序 `asc → desc → 取消`。
 */
export interface SortConfig {
  /**
   * 是否启用多列排序（**无需按住 Shift**）。
   * @default false —— 多列需按住 Shift 点击表头
   */
  multiple?: boolean;
  /**
   * 多列排序时，**优先级**按什么排。
   *
   * - `true`（默认）：按**点击先后** —— 先点的列优先级高；
   * - `false`：按列在表格中的**左右顺序** —— 与点击先后无关。
   *
   * ⚠️ 运行时切换会**立即重排**已有排序状态（排序顺序与优先级角标同步更新），
   * 不是等下一次点击才生效。
   * @default true
   */
  chronological?: boolean;
  /**
   * 点击表头时的排序循环顺序，`null` 表示「取消排序（移出排序列表）」。
   *
   * 例：`["asc", "desc"]` 只在这两个方向间循环，永不取消；
   * `[null, "asc"]` 则从 `asc` 开始，`asc` 之后再点回到取消。
   * @default ["asc", "desc", null]
   */
  orders?: Array<"asc" | "desc" | null>;
  /**
   * 远程排序：只派发 `sort` / `sort-change` 事件，不做本地排序。
   *
   * 与表级 `remote` 的区别：`remote` 会让**筛选与分页**也走远程语义，
   * 本项**只影响排序**。
   * @default false
   */
  remote?: boolean;
}

/** 自定义排序比较方法（Phase 2.5） */
export type SortMethod = (a: Record<string, unknown>, b: Record<string, unknown>) => number;

// ============================================================================
// Phase 3 Types
// ============================================================================

/** 树形表格配置（Phase 3.1） */
export interface TreeConfig {
  /** 树形结构的 children 字段名 */
  childrenField?: string;
  /** 树形结构的行唯一标识字段名 */
  rowField?: string;
  /** 树形结构的缩进像素值 */
  indent?: number;
  /** 是否默认展开所有节点 */
  defaultExpandAll?: boolean;
  /** 展开/折叠图标名称 */
  expandIcon?: string;
  /** 展开图标尺寸 */
  expandIconSize?: number;
  /**
   * **树连接线**（对齐 vxe-table 的 `tree-config.showLine`）。默认 `false`。
   *
   * 开启后为第 L 层节点渲染 L 个「槽位」（每个宽 `indent`，**总缩进宽度与关闭时完全一致**），
   * 槽位画竖线或 `├` / `└` 分支线，把层级关系画出来：
   *
   * ```text
   * A                      ← 第 0 层：无槽位，不画线
   * ├── A1                 ← 第 1 层：1 个槽位（自身还有后续兄弟 → ├）
   * │   ├── A1a            ← 第 2 层：槽位 0 = A1 还有兄弟 → 竖线；槽位 1 = ├
   * │   └── A1b            ←                                 槽位 1 = └
   * └── A2                 ← 第 1 层：最后一个 → └
   * ```
   *
   * - 槽位 `i` 是否画竖线，取决于「该节点在第 `i+1` 层的祖先**是否还有后续兄弟**」——
   *   即某一支结束后，其**内侧**槽位全部留空（`A2` 的子节点左侧不会再有竖线）。
   * - 连线**贯穿整行高度**，相邻行的竖线首尾相接。
   * - 纯视觉增强：不影响筛选 / 排序 / 展开 / 选择，也不改变 `_treeLevel` 与缩进宽度。
   *
   * ⚠️ 与 vxe 的差异：vxe 另有 `treeConfig.showRootLine`（默认 `true`）控制**根级**连线。
   * 本仓**不实现** —— 根节点无父可连，为其再画一条贯穿竖线只增加视觉噪声；
   * 本仓 `showLine: true` 的视觉等价于 vxe 的 `showRootLine: false`。
   * @default false
   */
  showLine?: boolean;
  /** 数据为**扁平**结构（靠 `parentField` 指向父行，而非 `childrenField` 嵌套）：
   *  先按 `rowField` + `parentField` 构建成树再渲染，**不修改用户数据**。默认 `false`。 */
  transform?: boolean;
  /** 父行标识字段名（仅 `transform: true` 时生效），默认 `'parentId'` */
  parentField?: string;
  /**
   * 懒加载（大树的按需加载）：`childrenField` 为 `undefined` 的节点视为**尚未加载**，
   * 仍显示展开图标；展开时调用 `loadMethod` 取子节点并写回该行。
   * 已加载的**空数组**（`[]`）才算真正的叶子。
   * ⚠️ `expandAll()` 只能展开**已加载**的节点 —— 未加载的节点无法凭空展开。
   * @default false
   */
  lazy?: boolean;
  /**
   * 懒加载取子节点（仅 `lazy: true` 时生效），返回的数组会写回该行。
   * 返回非数组 / 抛错 / reject → 该节点按「无子节点」处理，并在开发期给出一次警告。
   */
  loadMethod?: (row: TableRow) => TableRow[] | Promise<TableRow[]>;
  /**
   * 受控展开的行 key 集合。
   * 不传 = 非受控（内部维护）；传数组（**含 `[]`**）= 受控：展开集只由本字段决定，
   * 变更通过 `tree-expand-change` 上报，父组件回写本字段。
   * ⚠️ 判据 `!== undefined`：`[]`（受控且全折叠）与「没传」不同义。
   * ⚠️ 受控下 `defaultExpandAll` 不生效，`expandAll()` / `collapseAll()` 也只派发事件。
   */
  expandRowKeys?: (string | number)[];
  /**
   * **深度筛选**（对齐 vxe-table 的 `filterConfig.isDeep` + `searchTree`）。默认 `false`。
   *
   * - `false`（默认，历史行为）：筛选只作用于**根层级** —— 根节点自身命中即整棵子树保留，
   *   未命中的根连同子树一起消失，**后代从不参与匹配**。
   * - `true`：筛选**深入每一层** —— 一个节点保留当且仅当
   *   ① 它自身命中，或 ② 它有任一后代命中（此时它作为**路径**保留）。
   *   自身命中的节点其**整棵子树**一并保留（与 `false` 时「命中即保子树」的语义一致）。
   *
   * ⚠️ 深度筛选下，未命中但有后代命中的节点会返回**浅拷贝**（不修改用户数据）；
   * 自身命中的节点返回**原对象**。
   * ⚠️ 深度筛选要求被筛的每一行都能按 `rowField` / `parentField`（`transform: true`）
   * 或 `childrenField`（`transform: false`）串成树 —— 与 `lazy` 未加载的节点无关
   * （未加载的节点没有子节点，按叶子处理）。
   * @default false
   */
  filterDeep?: boolean;
}

/**
 * **横向虚拟滚动**配置（对齐 vxe-table 的 `virtualXConfig`）。
 *
 * 宽表（列数很多）时，只渲染**横向可视区**内的列，两侧用占位宽度撑住，
 * 使滚动条长度 / 列位置与「全量渲染」**完全一致**（占位只是把不可见的列折叠掉）。
 *
 * ⚠️ **只在虚拟滚动模式下生效**（`virtualScroll` 解析为真）。普通表格模式由浏览器
 * 原生横向滚动承担，DOM 里本来就只有一份列，无需虚拟化。
 * ⚠️ 列宽必须是**可解析为像素**的取值（数字 / `px` 字符串）才能参与偏移累加；
 * `%` / `auto` 列按 {@link DEFAULT_COLUMN_WIDTH_PX} 回落 —— 与固定列偏移同一取舍。
 */
export interface VirtualXConfig {
  /**
   * 是否启用横向虚拟滚动。
   * - `undefined`（默认）：**自动** —— 虚拟滚动已开启且列数 > `threshold` 时启用；
   * - `true`：强制启用（列数少也启用，便于测试 / 特殊场景）；
   * - `false`：强制关闭。
   */
  enabled?: boolean;
  /** 自动启用的列数阈值（仅 `enabled` 为 `undefined` 时参与判定），默认 `20`。 */
  threshold?: number;
  /** 可视区左右两侧各额外保留的列数（滚动时减少白屏），默认 `1`。 */
  overscan?: number;
  /**
   * **渲染优化（条件降级）**开关。
   *
   * - `undefined`（默认）：**自动** —— 仅在场景**可安全折叠**时才折叠；
   * - `true`：**强制**折叠（跳过安全判定，自担风险；测试 / 特殊场景用）；
   * - `false`：**关闭**渲染优化 —— 永不折叠，始终全量渲染。
   *
   * 自动模式下，以下任一情形会**降级为全量渲染**（这些场景折叠会产出错误布局，
   * 降级只损失性能、不损失正确性）：
   *
   * ① 使用了**单元格合并**（`spanMethod` / `mergeCells`）—— 合并格可能跨越被折叠的列，
   *    渲染出的 `colspan` 会大于实际渲染的列数；
   * ② 存在**无法解析为像素**的列宽（`%` / `rem` / `calc()` 等）—— 占位列宽度只能按
   *    默认列宽回落，总宽与实际不符，滚动条长度会随滚动位置漂移。
   *
   * ⚠️ **分组表头不构成降级理由** —— 虚拟模式的表头是单层设计（分组被拍平、只认叶子列），
   * 折叠与否都与表体对齐。
   * ⚠️ `auto` 列宽也**不算**不安全（`isNonPixelColumnWidth` 显式豁免）：它由实测回填像素值
   * （见「列宽自适应」），且实测在 `onMounted` 里**同步**执行、容器尺寸要等 `ResizeObserver`
   * 异步回调 —— 正常路径下实测先完成。唯一例外（数据晚于容器尺寸到位）只有一帧占位列宽偏差，
   * 补测后自愈，**不触发降级**（见 `docs/components/table.md` 的「前置条件与边界」）。
   * @default undefined
   */
  renderOptimize?: boolean;
}

/** `tree-expand-change` 载荷 */
export interface TreeExpandChangeParams {
  /** 触发变更的行；`null` = 展开全部 / 折叠全部 */
  row: TableRow | null;
  /** 变更后是否展开（`row === null` 时为「是否全部展开」） */
  expanded: boolean;
  /** 变更后的**完整**展开集（可直接回写 `expandRowKeys`） */
  expandedKeys: (string | number)[];
}

/** 树形节点内部扩展字段 */
export interface TreeNode {
  /** 树层级深度 */
  _treeLevel?: number;
  /** 父节点 key */
  _treeParentKey?: string | number | undefined;
  /** 是否为叶子节点 */
  _treeIsLeaf?: boolean;
  /** 展开状态（树内部使用） */
  _treeExpanded?: boolean;
  /** 懒加载进行中（仅 `treeConfig.lazy` 时出现，树内部使用） */
  _treeLoading?: boolean;
  /**
   * 连接线标记（**仅 `treeConfig.showLine` 时出现**，树内部使用）。
   *
   * 长度为 `_treeLevel`，`_treeLineFlags[i]` = 「本行在第 `i+1` 层的祖先**是否还有后续兄弟**」，
   * 即该槽位是否要画一条贯穿竖线。最后一位（`i === _treeLevel - 1`）表示**本行自身**
   * 是否还有后续兄弟 —— 决定末位槽位画 `├` 还是 `└`。
   */
  _treeLineFlags?: boolean[];
}

/** 验证规则（Phase 3.2） */
export interface ValidationRule {
  /** 是否必填 */
  required?: boolean;
  /** 必填时的提示消息 */
  message?: string;
  /** 最小长度/值 */
  min?: number;
  /** 最大长度/值 */
  max?: number;
  /** 正则表达式校验 */
  pattern?: RegExp;
  /** 自定义校验函数，返回 true 表示通过 */
  validator?: (value: unknown, row: Record<string, unknown>) => boolean;
  /** 触发方式 */
  trigger?: "blur" | "change";
}

/** 验证错误信息 */
export interface ValidationError {
  /** 列 key */
  key: string;
  /** 错误消息 */
  message: string;
  /** 触发行 */
  row: Record<string, unknown>;
  /** 触发行索引 */
  rowIndex: number;
}

/** 编辑验证规则配置（Phase 3.2） */
export interface EditRules {
  [columnKey: string]: ValidationRule[];
}

/** 列自定义配置（Phase 3.3） */
export interface CustomConfig {
  /** 是否允许列自定义 */
  enabled?: boolean;
  /** 持久化 key（用于 localStorage） */
  storageKey?: string;
  /** 默认隐藏的列 key 列表 */
  defaultHidden?: string[];
  /** 是否显示「列」按钮 */
  showToolbarButton?: boolean;
}

/** 列可见性状态 */
export interface ColumnVisibleState {
  [columnKey: string]: boolean;
}

/** 导入配置（Phase 3.4） */
export interface ImportOptions {
  /** 导入数据映射函数 */
  mapper?: (raw: Record<string, unknown>) => Record<string, unknown>;
  /** 导入完成回调 */
  onImported?: (data: Record<string, unknown>[]) => void;
  /** 允许的文件类型 */
  accept?: string;
}

/**
 * 键盘导航配置（Phase 3.5）
 *
 * **opt-in**：只有显式写 `enabled: true` 才会启用。
 *
 * 交互约定（0.4.10 接线时定清）：
 *   - 根元素在启用时带 `tabindex="0"`，**点击单元格**会把焦点交给表格并把该单元格
 *     设为焦点格（单元格是普通 `div`，不点击/不显式 `focus()` 的话键盘事件到不了表格）；
 *   - 焦点格存在时：方向键在可编辑列之间移动（跳过 `seq` / `checkbox` / `radio` 列），
 *     `Escape` 退出导航态，`Enter` 按 `enterAction` 执行；
 *   - 焦点格不存在时：只有 `Enter` 会把焦点落到第一个可编辑单元格；**方向键一律放行**
 *     （不 `preventDefault`），以免无理由吞掉页面 / 表格滚动；
 *   - **`Tab` 不被拦截** —— 拦 Tab 会让表格变成键盘陷阱（WCAG 2.1.2），
 *     用户无法再用 Tab 离开表格。标准 grid 语义是「Tab 进出、方向键在内部移动」；
 *   - 事件来自容器内的输入控件（内联编辑器、表头筛选按钮等）时一律放行。
 *
 * 已知限制：根元素 `role` 仍是 `table`（不是 ARIA `grid`），没有 roving tabindex /
 * `aria-activedescendant`，因此焦点格高亮（`td--focused` 外框）**只是视觉提示**，
 * 读屏软件不会播报「当前单元格」。做完整的 ARIA grid 需要改 `role`、给单元格加 id 并
 * 维护活动后代，属独立改造。
 */
export interface KeyboardConfig {
  /** 是否启用键盘导航。**默认 `false`（opt-in）** */
  enabled?: boolean;
  /** 焦点移到边界时方向键是否循环（末列→下一行首列、首列→上一行末列、末行→首行） */
  loop?: boolean;
  /** Enter 键行为: edit=开始编辑, next=跳到下一行, none=无操作 */
  enterAction?: "edit" | "next" | "none";
}

/** 行拖拽配置 */
export interface RowDragConfig {
  /** 是否启用行拖拽 */
  enabled?: boolean;
  /** 拖拽结束回调，返回新的有序数据，返回 false 取消拖拽 */
  onDragEnd?: (params: {
    dragRow: Record<string, unknown>;
    dropRow: Record<string, unknown>;
    newIndex: number;
    oldIndex: number;
    data: Record<string, unknown>[];
  }) => Record<string, unknown>[] | false;
}

// ============================================================================
// Phase 4: Proxy & Toolbar Types
// ============================================================================

/** 服务端代理查询参数 */
export interface ProxyQueryParams {
  /** 当前页码 (1-indexed) */
  page: number;
  /** 每页条数 */
  pageSize: number;
  /** 排序状态 */
  sorts: SortState[];
  /** 激活的筛选条件 */
  filters: Record<string, FilterState>;
}

/** 服务端代理查询结果 */
export interface ProxyQueryResult {
  /** 行数据数组 */
  data: Record<string, unknown>[];
  /** 总条数（用于分页） */
  total: number;
}

/** 服务端代理配置 — 自动处理分页/排序/筛选的 AJAX 生命周期 */
export interface ProxyConfig {
  /** AJAX 处理器 */
  ajax: {
    /**
     * 查询数据（分页/排序/筛选后）
     * @param params - 查询参数
     * @returns 包含 data 和 total 的结果
     */
    query: (params: ProxyQueryParams) => Promise<ProxyQueryResult>;
    /** 删除行 */
    delete?: (params: { rows: Record<string, unknown>[] }) => Promise<void>;
    /** 保存/更新行 */
    save?: (params: { row: Record<string, unknown> }) => Promise<void>;
  };
  /** 响应字段映射 */
  response?: {
    /**
     * 列表数据字段名或映射函数（默认: 'data' 或 'list'）
     * 当 ajax.query 返回的结果结构不是 { data, total } 时使用
     */
    list?: string | ((response: unknown) => Record<string, unknown>[]);
    /**
     * 总条数字段名或映射函数（默认: 'total'）
     */
    total?: string | ((response: unknown) => number);
  };
  /** 挂载后自动加载数据 */
  autoLoad?: boolean;
  /**
   * 查询防抖毫秒数（默认: 0）。
   *
   * 对**所有**自动触发（翻页 / 改每页条数 / 排序 / 筛选）统一生效；
   * 手动调用 `tableRef.value.loadData()` 不走防抖。
   */
  debounce?: number;
}

/** 工具栏按钮定义 */
export interface ToolbarButton {
  /** 按钮文本 */
  text: string;
  /** 按钮变体 */
  variant?: "primary" | "default" | "error";
  /** 图标名称 */
  icon?: string;
  /** 点击回调 */
  onClick?: () => void;
}

/** 工具栏配置 */
export interface ToolbarConfig {
  /** 显示刷新按钮 */
  refresh?: boolean;
  /** 导出配置（boolean 或细分格式控制） */
  export?:
    | boolean
    | {
        csv?: boolean;
        excel?: boolean;
        json?: boolean;
      };
  /** 显示列自定义按钮（需要 customConfig.enabled） */
  custom?: boolean;
  /** 显示全屏切换按钮 */
  zoom?: boolean;
  /** 自定义按钮列表 */
  buttons?: ToolbarButton[];
}

// ============================================================
// 子组件 props（YdTableHeader / YdTableBody）
// ============================================================

/**
 * 行键取值器：`rowKey` 列的值为准，缺省回落到内部行标识。
 *
 * ⚠️ 定义在本文件（而非 `use-table-sub-component-props.ts`）是为了让
 * `TableBodyProps.getRowKey` 能引用它，而不产生 `types → composables` 的反向依赖。
 */
export type RowKeyGetter = (row: TableRow) => string | number;

/** 行拖拽完成回调的载荷（与 `row-drag-end` 事件同形） */
export interface RowDragEndParams {
  dragRow: TableRow;
  dropRow: TableRow;
  newIndex: number;
  oldIndex: number;
}

/**
 * `YdTableHeader` 的 props。
 *
 * ⚠️⚠️ **单一事实来源**：`useTableSubComponentProps` 的 `headerProps` 输出类型由本接口
 * **派生**（`TableHeaderOutput`，定义在本文件末尾）
 * ⇒ 改这里的字段名会同时作用到子组件与装配器，两边**结构上不可能漂移**。
 *
 * 可选性按**子组件视角**写（装配器总是提供全部字段，见 `TableHeaderOutput`）。
 */
export interface TableHeaderProps {
  columns: Column[];
  /**
   * **全量**有效列树 —— **只供列拖拽索引**。
   *
   * 拖拽状态（`draggedColIndex` / `draggedOverColIndex`）来自 `mergedColumns`（全量坐标），
   * 而 `columns` 是**可见性剪枝后**的列（列自定义隐藏列时更短）、横向虚拟滚动下还会被
   * 换成切片 —— 下标必须回到全量列上取，否则一隐藏 / 一滚动就与表体、拖拽状态错位。
   *
   * ⚠️ **不要**拿它当渲染列源，也不要用它算固定列偏移（那正是 D-1：表头渲染全量列、
   * 表体渲染可见列 ⇒ 错列）。固定列偏移走 {@link TableHeaderProps.getFixedStyle}。
   *
   * 未提供时回落到 `columns`（= 未剪枝 / 未切片，行为不变）。
   */
  allColumns?: Column[];
  /**
   * 固定列偏移样式 —— 与表体**共用同一个函数**（`useTableFixed.getFixedStyle`，
   * 列源 = 可见叶子列）。
   *
   * ⚠️ 表头**不再自己算** `computeFixedOffsets`：两处各算一份时，算法同源但**列源**
   * 容易漂移（列自定义隐藏列后表头按全量累加、表体按可见累加 ⇒ 隐藏一个固定列即错位，
   * 且 jsdom 测不出来）。未提供 = 不设置偏移（历史行为）。
   */
  getFixedStyle?: (col: Column) => Record<string, string> | undefined;
  virtualScroll: boolean;
  stickyHeader: boolean;
  expandable: boolean;
  allExpanded: boolean;
  sortedKeys: string[];
  sortOrders: Record<string, string>;
  sortPriorities: Record<string, number>;
  sortStatesLength: number;
  filteredKeys: string[];
  activeFilterKey: string | null;
  filterStates: Record<string, FilterState>;
  filterOptions: Record<string, Array<{ label: string; value: unknown }>>;
  draggedColIndex: number | null;
  draggedOverColIndex: number | null;
  seqColumn?: boolean;
  checkboxColumn?: boolean;
  radioColumn?: boolean;
  /** 复选框列配置（表级）—— 只有 `showAll` 参与表头渲染 */
  checkboxConfig?: CheckboxConfig;
  isAllChecked?: boolean;
  isIndeterminate?: boolean;
  radioValue?: string | number | null;
  headerClassName?: HeaderClassNameFunction;
  headerStyle?: HeaderStyleFunction;
  headerHeight?: number | string;
  cellHeight?: number | string;
}

/**
 * `YdTableBody` 的 props。
 *
 * ⚠️⚠️ **单一事实来源**（同 {@link TableHeaderProps}）：装配器的 `bodyProps` 输出类型由本接口派生。
 */
export interface TableBodyProps {
  columns: Column[];
  data: TableRow[];
  hover: boolean;
  stripe: boolean;
  virtualScroll: boolean;
  rowHeight: number;
  startIndex: number;
  totalHeight: number;
  visibleRows: TableRow[];
  /**
   * **变高行**：行高由内容实测决定（`min-height: rowHeight`，不给固定 `height`）。
   * 未提供 = 固定行高（历史行为）。
   */
  adaptiveRowHeight?: boolean;
  /**
   * 上报某行的**实测高度**（变高行用）；未提供 = 不测量。
   *
   * ⚠️ 传的是**高度**而不是元素：测量时机（DOM 是否已接入文档、是否已布局）只有持有
   * 行元素的表体才判断得准（见 `measureRenderedRows` 的注释）。
   */
  measureRow?: (index: number, height: number) => void;
  expandable: boolean;
  expandedRows: Set<string | number>;
  showOverflowTooltip: boolean;
  getCellStyle: (col: Column) => Record<string, string> | undefined;
  getRowKey: RowKeyGetter;
  globalFormatter?: FormatterFunction;
  rowClassName?: RowClassNameFunction;
  cellClassName?: CellClassNameFunction;
  rowStyle?: RowStyleFunction;
  insertedRows?: Set<string | number>;
  /** Selection props */
  seqColumn?: boolean;
  checkboxColumn?: boolean;
  radioColumn?: boolean;
  isRowSelected?: (row: TableRow) => boolean;
  isRowRadioSelected?: (row: TableRow) => boolean;
  isRowDisabled?: (row: TableRow) => boolean;
  isRowRadioDisabled?: (row: TableRow) => boolean;
  /** Footer data */
  footerData?: FooterData;
  /** Cell merge method */
  spanMethod?: SpanMethodFunction;
  /** 声明式单元格合并（`spanMethod` 存在时以 `spanMethod` 为准） */
  mergeCells?: MergeCell[];
  /** Tree table config */
  treeConfig?: TreeConfig;
  /** Toggle tree node expand */
  treeToggleExpand?: (row: TableRow) => void;
  /** Edit validation rules */
  editRules?: EditRules;
  /** Get cell validation errors */
  validationErrors?: (rowIndex: number, columnKey: string) => ValidationError[];
  /** Check if cell has validation error */
  validationHasError?: (rowIndex: number, columnKey: string) => boolean;
  /** Get cell validation error message */
  validationErrorMessage?: (rowIndex: number, columnKey: string) => string;
  /** Column custom config */
  customConfig?: CustomConfig;
  /** Check if column is visible */
  isColumnVisible?: (columnKey: string) => boolean;
  /** Keyboard navigation config */
  keyboardConfig?: KeyboardConfig;
  /** Currently focused cell */
  focusedCell?: { rowIndex: number; columnKey: string } | null;
  /** Currently editing cell */
  editingCellState?: { rowIndex: number; columnKey: string } | null;
  /** Cell editing config */
  editConfig?: EditConfig;
  /** Global edit save handler */
  onEditSave?: (row: TableRow, column: Column, newValue: unknown) => void;
  /** Modified cells set */
  modifiedCells?: Set<string>;
  /** Currently editing row */
  editingRow?: { rowIndex: number } | null;
  /** Table size */
  size?: TableSize;
  /** Cell height for body cells */
  cellHeight?: number | string;
  /** Row drag config */
  rowDrag?: RowDragConfig;
  /** Row drag end handler */
  onRowDragEnd?: (params: RowDragEndParams) => void;
}

/**
 * 装配器输出：键集 ≡ 子组件 prop 名，且**全部必填**（保证不漏输出）。
 *
 * ⚠️ 为什么约束写成**别名** `HeaderPropKeys`（= `keyof TableHeaderProps`）而不直接写
 * `keyof TableHeaderProps`：**同态映射的 `-?` 会把可选属性隐含的 `| undefined` 一并剥掉**。
 * 2026-10-15 实测（`vue-tsc --noEmit` + 布尔字面量断言）：
 *   - `{ [K in keyof T]-?: T[K] }` 对 `x?: number` 得到 `x: number`（`undefined` 被剥）；
 *   - 在映射体内显式写 `T[K] | undefined` 同样被剥；`Required<T>` 也一样；
 *   - `{ [K in keyof T as K]-?: ... }`（键重映射）**仍然被剥**；
 *   - 换成**别名约束** `{ [K in Keys]-?: ... }`（`type Keys = keyof T`）后**不再同态** ⇒
 *     `undefined` 原样保留，且**不会**给本就必填的字段（如 `columns`）乱加 `undefined`。
 *     （`{ [K in keyof T & string]-?: ... }` 也能保住，但会触发 lint
 *     `no-redundant-type-constituents` —— 所有键本就是 `string`，`& string` 属冗余。）
 * 装配器对这些字段**合法地**会传 `undefined`（如 `checkboxConfig` 未配置），故必须保住。
 *
 * 该写法**自我验证**：若语义将来变化，`useTableSubComponentProps` 里的
 * `computed<TableHeaderOutput>` 立刻编译报错。
 */
type HeaderPropKeys = keyof TableHeaderProps;
type BodyPropKeys = keyof TableBodyProps;

export type TableHeaderOutput = {
  [K in HeaderPropKeys]-?: undefined extends TableHeaderProps[K]
    ? TableHeaderProps[K] | undefined
    : TableHeaderProps[K];
};
export type TableBodyOutput = {
  [K in BodyPropKeys]-?: undefined extends TableBodyProps[K]
    ? TableBodyProps[K] | undefined
    : TableBodyProps[K];
};
