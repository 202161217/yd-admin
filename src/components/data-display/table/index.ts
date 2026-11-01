export { default as YdTable } from "./table.vue";
export { default as YdTableColumn } from "./table-column.vue";
export { default as YdTableHeader } from "./table-header.vue";
export { default as YdTableBody } from "./table-body.vue";

// ─────────────────────────────────────────────────────────────────────────────
// 消费者类型面
//
// table 是本库的旗舰组件，它的类型（Column / EditConfig / ProxyConfig …）是
// 消费者写列定义、编辑配置、代理查询时的必需品。此前一个都没导出 ——
// `import type { Column } from "yd-admin"` 直接失败，文档却通篇以 Column 为核心。
//
// ⚠️ 刻意**不用 `export *`**：table 与 feedback 都定义了 `ContextMenuItem`，
// 与 `src/types/data.ts` / `use-tree-data.ts` 都定义了 `TreeNode`。根 barrel 上
// 两个 `export *` 撞名会让该类型**静默不可用**（TS 不报错，见 AGENTS.md）。
// 因此这里显式列举，并对冲突项用别名；内部件的 props 契约
// （TableHeaderProps / TableBodyProps / TableHeaderOutput / TableBodyOutput）
// 不属于消费者 API，不导出。
// ─────────────────────────────────────────────────────────────────────────────
export type {
  // 列定义与单元格
  Column,
  ColumnType,
  ColumnFilterType,
  CheckboxConfig,
  RadioConfig,
  FormatterFunction,
  FilterMethod,
  RowClassNameFunction,
  CellClassNameFunction,
  HeaderClassNameFunction,
  RowStyleFunction,
  HeaderStyleFunction,
  // 排序 / 筛选 / 合并
  SortState,
  SortConfig,
  SortMethod,
  DefaultSort,
  FilterState,
  FooterData,
  SpanResult,
  SpanMethodFunction,
  MergeCell,
  MergeFooterItem,
  // 编辑
  EditConfig,
  EditRules,
  ValidationRule,
  ValidationError,
  ModifiedRecord,
  TableEditRecords,
  // 树形 / 虚拟滚动
  TreeConfig,
  TreeExpandChangeParams,
  VirtualXConfig,
  // 右键菜单 / 工具栏
  MenuConfig,
  ToolbarButton,
  ToolbarConfig,
  // 导入导出 / 键盘 / 行拖拽
  ImportOptions,
  KeyboardConfig,
  RowDragConfig,
  RowDragEndParams,
  RowKeyGetter,
  CustomConfig,
  ColumnVisibleState,
  // 代理查询
  ProxyConfig,
  ProxyQueryParams,
  ProxyQueryResult,
  // 尺寸
  TableSize,
} from "./types";

// 与 feedback/context-menu 的 `ContextMenuItem` 同名但语义不同（表格右键菜单项）。
// 按 AGENTS.md 的指引给较新的一方起不同名字，避免根 barrel 静默冲突。
export type { ContextMenuItem as TableContextMenuItem } from "./types";
// 与 src/types/data.ts 的 `TreeNode` 同名（那是通用树数据节点）。
export type { TreeNode as TableTreeNode } from "./types";
