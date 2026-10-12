/**
 * Data Types / 数据类型
 */

import type { Alignment } from "./base";

/** 树节点 */
export interface TreeNode<T = unknown> {
  /** 唯一键 */
  key: string | number;
  /** 显示标题 */
  title: string;
  /** 子节点 */
  children?: TreeNode<T>[];
  /** 数据 */
  data?: T;
  /** 是否禁用 */
  disabled?: boolean;
  /** 是否叶子 */
  isLeaf?: boolean;
  /** 是否加载中 */
  loading?: boolean;
  /** 展开 */
  expanded?: boolean;
  /** 选择 */
  selected?: boolean;
  /** 勾选 */
  checked?: boolean;
}

/** 级联节点 */
export interface CascaderNode<T = unknown> {
  /** 值 */
  value: string | number;
  /** 标签 */
  label: string;
  /** 子节点 */
  children?: CascaderNode<T>[];
  /** 数据 */
  data?: T;
  /** 是否禁用 */
  disabled?: boolean;
  /** 是否叶子 */
  isLeaf?: boolean;
}

/** 级联路径 */
export type CascaderOption<T = unknown> = CascaderNode<T> | CascaderNode<T>[];

/** 表格列（公共 API 类型，内部使用 Column from table/types.ts） */
export interface TableColumn<T = Record<string, unknown>> {
  /** 列键 */
  key?: string;
  /** 标题 */
  title: string;
  /** 宽度 */
  width?: number | string;
  /** 最小宽度 */
  minWidth?: number | string;
  /** 对齐 */
  align?: Alignment;
  /** 固定列 */
  fixed?: "left" | "right";
  /** 排序 */
  sortable?: boolean;
  /** 筛选 */
  filterable?: boolean;
  /** 自定义渲染 */
  render?: (value: unknown, row: T, index: number) => unknown;
  /** 插槽 */
  slot?: string;
}

/**
 * 表格行。
 *
 * ⚠️ 只保留**真的被读写**的内部标记。`__expanded` / `__level` / `__children` 已于 0.4.10
 * 删除 —— 它们从未被任何代码读取（声明处之外零出现）。树形展开实际用的是
 * `TreeConfig.childrenField`（默认 `"children"`）递归，展开态/层级由 `useTableTree`
 * 写成 `_treeLevel` / `_treeParentKey` / `_treeIsLeaf` / `_treeExpanded`（见 `TreeNode`）。
 *
 * ⚠️ 0.4.10 同时**去掉类型参数 `T`**：它此前只被 `__children?: TableRow<T>[]` 使用，
 * 该字段删除后 `T` 已无任何作用 —— 而 `TableRow<MyRow>` 会让人误以为「行字段被约束成
 * `MyRow`」，实际不产生任何约束（又一处「类型撒谎」）。需要行类型约束请用
 * `TableColumn<T>` 的 `render(value, row: T, index)`。
 */
export interface TableRow extends Record<string, unknown> {
  /** 唯一键 */
  __key?: string | number;
  /** 虚拟索引 (内部使用) */
  __virtualIndex?: number;
  /**
   * 行顶边相对虚拟容器的偏移（px，内部使用）。
   *
   * ⚠️ 只在**虚拟滚动**模式下由 `useTableVirtual` 盖在行数据的**副本**上，
   * 不会写回用户数据。读它时必须用 `??` 而不是 `||` —— 第一行的偏移就是 `0`。
   */
  __virtualTop?: number;
  /** 行的布局高度（px，内部使用）；变高行模式下为实测值（≥ `rowHeight`） */
  __virtualHeight?: number;
}

/** 分页参数 */
export interface PaginationParams {
  /** 当前页 */
  page: number;
  /** 每页条数 */
  pageSize: number;
}

/** 分页结果 */
export interface PaginationResult<T> {
  /** 数据 */
  list: T[];
  /** 总数 */
  total: number;
  /** 当前页 */
  page: number;
  /** 每页条数 */
  pageSize: number;
}

/** 分页配置 */
export interface PaginationConfig extends PaginationParams {
  /** 总数 */
  total: number;
  /** 快速跳转 */
  showQuickJumper?: boolean;
  /** 选择器 */
  showSizeChanger?: boolean;
  /** 页面大小选项 */
  pageSizeOptions?: number[];
}

/** Empty 组件类型 */
export type EmptyType = "default" | "search" | "network" | "none" | "success" | "warning" | "error";

/** Empty 组件尺寸 */
export type EmptySize = "small" | "medium" | "large";
