import type { VNode } from "vue";
import type { KgEntityRenderContext } from "./types";

/**
 * 实体渲染器注册表
 *
 * 允许业务方为特定实体类型注册自定义渲染函数（返回 SVG VNode），
 * 兜底使用默认图元渲染。渲染器内部可调用 h 构造任意 SVG 结构。
 */

export type EntityRenderFn = (ctx: KgEntityRenderContext) => VNode;

const registry = new Map<string, EntityRenderFn>();

export function registerEntityRenderer(type: string, fn: EntityRenderFn): void {
  registry.set(type, fn);
}

export function unregisterEntityRenderer(type: string): void {
  registry.delete(type);
}

export function getEntityRenderer(type: string): EntityRenderFn | undefined {
  return registry.get(type);
}

export function hasEntityRenderer(type: string): boolean {
  return registry.has(type);
}
