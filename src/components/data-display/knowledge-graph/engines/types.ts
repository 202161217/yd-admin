import type { KgLayoutConfig, KgPositions, KnowledgeGraphData } from "../types";

/**
 * 布局引擎上下文（可选）
 */
export interface GraphEngineContext {
  /** 径向布局的根实体 */
  rootId?: string;
  /** 增量布局时的已有坐标（展开邻居场景） */
  initial?: KgPositions;
}

/**
 * 可插拔的图布局引擎适配器。
 *
 * 组件默认使用内置 `kg-force` 引擎；消费者可传入自定义实现
 * （如基于 d3-force / ngraph 的引擎）以替换力导向布局算法。
 * 引擎为同步纯计算：迭代式引擎请在其内部收敛后返回坐标，
 * 或以 `preset` 布局类型直接注入预计算坐标。
 */
export interface GraphLayoutEngine {
  readonly name: string;
  compute(data: KnowledgeGraphData, config: KgLayoutConfig, ctx?: GraphEngineContext): KgPositions;
}

export type GraphEngineFactory = () => GraphLayoutEngine;
