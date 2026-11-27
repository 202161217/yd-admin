export { default as YdCard } from "./card/card.vue";
// table 的**公开组件**（YdTable / YdTableColumn）与消费者类型都经 table/index.ts 转发。
// ⚠️ 不要在这里写 `export * from "./table"` —— table/index.ts 还导出内部件
// YdTableHeader / YdTableBody（它们不注册全局、不进公共 API），全量转发会让
// check-registration 报「已导出但未注册」。
export { YdTable, YdTableColumn } from "./table";
export type {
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
  EditConfig,
  EditRules,
  ValidationRule,
  ValidationError,
  ModifiedRecord,
  TableEditRecords,
  TreeConfig,
  TreeExpandChangeParams,
  VirtualXConfig,
  MenuConfig,
  ToolbarButton,
  ToolbarConfig,
  ImportOptions,
  KeyboardConfig,
  RowDragConfig,
  RowDragEndParams,
  RowKeyGetter,
  CustomConfig,
  ColumnVisibleState,
  ProxyConfig,
  ProxyQueryParams,
  ProxyQueryResult,
  TableSize,
  TableContextMenuItem,
  TableTreeNode,
} from "./table";
export { default as YdProgress } from "./progress/progress.vue";
export { default as YdStatistic } from "./statistic/statistic.vue";
export { default as YdCollapse } from "./collapse/collapse.vue";
export type { CollapseItem } from "./collapse/collapse.vue";
export { default as YdTimeline } from "./timeline/timeline.vue";
export type { TimelineItem } from "./timeline/timeline.vue";
export { default as YdTree } from "./tree/tree.vue";
// tree.md / tree-node.md 的配置与 props 表以这些类型作标注 —— 不转发则 import type 不可达
export {
  YdTreeNode,
  type TreeNodeType,
  type TreeContext,
  type DropPosition,
} from "./tree/tree-node";
// tree.md 的 props 表以这些配置接口作参数标注 —— 不转发则 import type 不可达
// ⚠️ 树形组件的配置接口叫 YdTreeConfig：table/types.ts 已有树形表格的 TreeConfig，
// 同名会让两者在根 barrel 上静默不可用（check-doc-types 的冲突检测会拦）。
export type {
  YdTreeConfig,
  SelectConfig,
  CheckConfig,
  DragConfig,
  ExpandConfig,
  LoadConfig,
  VirtualConfig,
} from "./tree/tree.vue";
export { default as YdList } from "./list/list.vue";
export { default as YdEmpty } from "./empty/empty.vue";
export { default as YdImage } from "./image/image.vue";
export { default as YdImagePreviewGroup } from "./image/image-preview-group.vue";
export { default as YdWatermark } from "./watermark/watermark.vue";

// Chart components
export {
  YdChartLine,
  YdChartBar,
  YdChartPie,
  YdChartDonut,
  YdChartHeatmap,
  YdChartFunnel,
  YdChartTree,
} from "./chart";

// chart-bar.md / chart-line.md 的 markLines/markPoints 行以这两个接口作标注
export type { MarkLineConfig, MarkPointConfig } from "./chart/types";

export { default as YdDescriptions } from "./descriptions/descriptions.vue";
export type {
  DescriptionsItem,
  DescriptionsDirection,
  DescriptionsSize,
} from "./descriptions/types";

// Flow chart — 整体透传：类别/包两级入口与 flow-chart barrel 自动保持一致，
// 手工挑选清单曾漏掉 registerNode / migrateFlowData / FlowNode 等文档已引用的符号
export * from "./flow-chart";

// Knowledge graph
export * from "./knowledge-graph";

// AI generative canvas
export * from "./artifact";
