import { simulateForce } from "../force-simulation";
import type { GraphEngineContext, GraphLayoutEngine } from "./types";

/**
 * 内置 kg-force 力导向布局引擎（适配器实现）。
 *
 * 包装 `simulateForce`：Coulomb 斥力 + Hooke 引力 + 中心重力 + 速度衰减，
 * 节点数 > 200 时自动启用 Barnes-Hut 四叉树近似。
 */
export function createKgForceEngine(): GraphLayoutEngine {
  return {
    name: "kg-force",
    compute(data, config, ctx?: GraphEngineContext): ReturnType<GraphLayoutEngine["compute"]> {
      return simulateForce(data.entities, data.relations, config, ctx?.initial);
    },
  };
}

export * from "./types";
