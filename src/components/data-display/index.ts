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
export { default as YdTimeline } from "./timeline/timeline.vue";
export { default as YdTree } from "./tree/tree.vue";
export { YdTreeNode, type TreeNodeType } from "./tree/tree-node";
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
