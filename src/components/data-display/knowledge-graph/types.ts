import type { ComponentSize } from "../../../types";
import type { GraphLayoutEngine } from "./engines/types";

/**
 * 知识图谱组件类型契约
 *
 * 与流程图（flow-chart）的分水岭在于 KgSchema：实体/关系类型必须先在
 * schema 中声明，再驱动视觉映射。知识图谱是「探索式」只读视图，不含
 * 编辑/端口/边路由等流程图语义。
 */

export type KgLayoutType = "force" | "circular" | "radial" | "concentric" | "preset";

export type KgSelectionMode = "single" | "multiple" | "none";

export type KgEntityShape = "circle" | "rect" | "diamond" | "hexagon";

/** 实体类型视觉配置（由 schema.entityTypes 提供） */
export interface KgEntityTypeConfig {
  label: string;
  color?: string;
  shape?: KgEntityShape;
  icon?: string;
  size?: number;
}

/** 关系类型视觉配置（由 schema.relationTypes 提供） */
export interface KgRelationTypeConfig {
  label: string;
  color?: string;
  dashed?: boolean;
}

/** 本体：实体类型 / 关系类型 → 视觉映射 */
export interface KgSchema {
  entityTypes: Record<string, KgEntityTypeConfig>;
  relationTypes: Record<string, KgRelationTypeConfig>;
}

export interface KgEntity {
  id: string;
  /** 实体类型 key，对应 schema.entityTypes */
  type: string;
  label: string;
  properties?: Record<string, unknown>;
  /** 布局输出坐标；preset 布局可由后端提供 */
  x?: number;
  y?: number;
  /** 是否还有未加载的邻居 */
  expandable?: boolean;
  loading?: boolean;
}

export interface KgRelation {
  id: string;
  source: string;
  target: string;
  /** 关系类型 key，对应 schema.relationTypes */
  type: string;
  label?: string;
  weight?: number;
}

export interface KnowledgeGraphData {
  schema?: KgSchema;
  entities: KgEntity[];
  relations: KgRelation[];
}

export interface KgLayoutConfig {
  width?: number;
  height?: number;
  linkDistance?: number;
  chargeStrength?: number;
  centerGravity?: number;
  velocityDecay?: number;
  maxIterations?: number;
  alphaThreshold?: number;
  /** Barnes-Hut 近似，大图开启（节点数 > 200 时生效） */
  barnesHut?: boolean;
  /** 预热轮次（不渲染中间态，直接收敛到稳定态） */
  warmupTicks?: number;
  /** 固定已有坐标的实体（增量布局，展开邻居时使用） */
  preserveExisting?: boolean;
}

export interface KgPoint {
  x: number;
  y: number;
}

export type KgPositions = Record<string, KgPoint>;

/** 实体渲染上下文（register-entity 自定义渲染器使用） */
export interface KgEntityRenderContext {
  entity: KgEntity;
  type: KgEntityTypeConfig;
  size: number;
  selected: boolean;
  focused: boolean;
  highlighted: boolean;
}

/** 组件对外 Props */
export interface KnowledgeGraphProps {
  /** 图数据 */
  data: KnowledgeGraphData;
  /** 业务类型：布局算法预设（§9.11 判定第 6 条 → type 承载场景预设） */
  type?: KgLayoutType;
  /** 尺寸（§9.3 标准名） */
  size?: ComponentSize;
  /** 深链路起始实体 */
  rootId?: string;
  /** 自动展开深度，0 表示不展开 */
  expandDepth?: number;
  /** 选择模式（§9.3 判定第 2 条 → mode 承载布局选择语义） */
  mode?: KgSelectionMode;
  /** 图例显隐（§9.3 布尔前缀 show* 管显隐） */
  showLegend?: boolean;
  /** 小地图显隐 */
  showMinimap?: boolean;
  /** 工具栏显隐 */
  showToolbar?: boolean;
  /** 搜索框显隐 */
  showSearch?: boolean;
  /** 详情面板显隐 */
  showDetailPanel?: boolean;
  /** 允许展开邻居（裸形容词能力位，§9.3 裸形容词优先） */
  expandable?: boolean;
  /** 悬停高亮邻居 */
  highlightNeighbors?: boolean;
  /** 可缩放 */
  zoomable?: boolean;
  /** 可平移 */
  pannable?: boolean;
  /** 布局配置 */
  layoutConfig?: KgLayoutConfig;
  /** 可插拔的力导向布局引擎（默认 kg-force）；替换 force 布局算法 */
  engine?: GraphLayoutEngine;
  /** 空状态文案 */
  emptyText?: string;
}
