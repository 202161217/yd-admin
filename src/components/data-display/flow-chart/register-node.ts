import type { VNode } from "vue";
import type { FlowNode } from "./types";

/** Scope passed to custom node renderers and `node-{type}` scoped slots. */
export interface CustomNodeScope {
  node: FlowNode;
  selected: boolean;
  editable: boolean;
}

/** Renderer signature for globally registered custom node types. */
export type RegisteredNodeRenderer = (params: CustomNodeScope) => VNode;

const registry = new Map<string, RegisteredNodeRenderer>();

/**
 * Register a global renderer for a (custom) node type.
 *
 * Takes precedence over the built-in template branch but is overridden by a
 * matching `#node-{kebab-type}` scoped slot when both are provided.
 */
export function registerNode(type: string, render: RegisteredNodeRenderer): void {
  registry.set(type, render);
}

/** Get a registered renderer for a node type (undefined when not registered). */
export function getRegisteredNode(type: string): RegisteredNodeRenderer | undefined {
  return registry.get(type);
}

/** Clear all registered node renderers (mainly for tests / hot-reload). */
export function clearRegisteredNodes(): void {
  registry.clear();
}
