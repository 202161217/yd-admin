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

/** 表格列定义 */
export interface Column {
  /** 特殊列类型：seq=序号列, checkbox=复选框列, radio=单选框列 */
  type?: ColumnType;
  title: string;
  key: string;
  width?: string | number;
  minWidth?: string | number;
  sortable?: boolean;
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
  /** 复选框列配置（仅 type="checkbox" 时有效） */
  checkboxConfig?: CheckboxConfig;
  /** 单选框列配置（仅 type="radio" 时有效） */
  radioConfig?: RadioConfig;
  /** 多级表头子列定义 */
  children?: Column[];
  /** 多级表头时，合并子列的 rowSpan（由组件内部计算，用户无需设置） */
  _rowSpan?: number;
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
  /** 默认排序方向（Phase 2.5） */
  defaultSortOrder?: "asc" | "desc" | null;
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

/** 单元格编辑配置（Phase 2.3） */
export interface EditConfig {
  /** 触发编辑方式 */
  trigger?: "click" | "dblclick";
  /** 编辑模式 */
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
  /** 新增高亮 */
  showInsertStatus?: boolean;
  /** 点击外部自动清除编辑 */
  autoClear?: boolean;
  /** 编辑锁，防止并发编辑 */
  editLock?: boolean;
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

/** 键盘导航配置（Phase 3.5） */
export interface KeyboardConfig {
  /** 是否启用键盘导航 */
  enabled?: boolean;
  /** 方向键移动时是否自动开始编辑 */
  editOnNavigate?: boolean;
  /** Tab 键是否循环 */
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
  /** 查询防抖毫秒数（默认: 0） */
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
