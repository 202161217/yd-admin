import type { VNode } from "vue";
import type { AiToolCall } from "../../../composables/use-chat";

/**
 * 工具 → 可交互子 UI 的渲染器注册表。
 * 复用 knowledge-graph/register-entity.ts 的 Map 注册模式，解耦「工具调用」与「业务交互 UI」。
 */
export interface ToolUiContext {
  call: AiToolCall;
}

export type ToolRenderFn = (call: AiToolCall, ctx: ToolUiContext) => VNode;

const registry = new Map<string, ToolRenderFn>();

export function registerToolRenderer(name: string, fn: ToolRenderFn): void {
  registry.set(name, fn);
}

export function unregisterToolRenderer(name: string): void {
  registry.delete(name);
}

export function getToolRenderer(name: string): ToolRenderFn | undefined {
  return registry.get(name);
}

export function hasToolRenderer(name: string): boolean {
  return registry.has(name);
}
