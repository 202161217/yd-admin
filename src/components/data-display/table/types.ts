/**
 * YdTable 共享类型定义
 */
import type { VNode } from "vue";
import type { ComponentSize } from "../../../types";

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

/** 表格列定义 */
export interface Column {
  /** 特殊列类型：seq=序号列, checkbox=复选框列, radio=单选框列 */
  type?: ColumnType;
  title: string;
  key: string;
  width?: string | number;
  minWidth?: string | number;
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
  filterType?: "text" | "number" | "select" | "date";
  /** 预设筛选选项（select 类型用） */
  filterOptions?: Array<{ label: string; value: string | number }>;
  /**
   * 自定义筛选匹配方法（**列级**，优先于表级 `filterMethod`）。
   *
   * 存在时该列的内置匹配（text/number/date/select）被整体短路，见 `FilterMethod`。
   */
  filterMethod?: FilterMethod;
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
  type: "text" | "number" | "select" | "date";
  operator?: "contains" | "equals" | "startsWith" | "endsWith";
  value?: string;
  min?: number;
  max?: number;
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
