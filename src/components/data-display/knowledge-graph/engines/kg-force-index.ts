/**
 * 外部布局引擎适配器子路径入口 — `yd-admin/engines/kg-force`
 *
 * 供消费者直接引入内置力导向引擎，或作为自定义引擎的参考实现：
 * ```ts
 * import { createKgForceEngine } from "yd-admin/engines/kg-force";
 * ```
 */
export { createKgForceEngine } from "./kg-force";
export type { GraphEngineContext, GraphEngineFactory, GraphLayoutEngine } from "./types";
