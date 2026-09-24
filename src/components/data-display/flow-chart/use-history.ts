import { ref, shallowRef, computed, type Ref } from "vue";
import type { FlowNode, FlowConnection } from "./types";

/** A full graph snapshot — the state returned by undo/redo (kept for API parity). */
export interface HistorySnapshot {
  nodes: FlowNode[];
  connections: FlowConnection[];
}

export interface UseHistoryOptions {
  /** Maximum history depth (default: 50) */
  maxDepth?: number;
}

/**
 * An incremental operation that captures only what changed between two
 * consecutive graph states (instead of a full deep copy of the graph). Each
 * change entry records the `before`/`after` value of a single node or
 * connection; a `before`/`after` of `undefined` means the item was added/removed.
 *
 * Memory scales linearly with the number of changed items (not the graph size),
 * which matters for large graphs where an edit touches only a handful of nodes.
 */
interface HistoryOp {
  /** Changed nodes (`before`/`after` per changed id; index records array position = z-order). */
  nodeChanges: Array<{
    id: string;
    before?: FlowNode;
    after?: FlowNode;
    beforeIndex?: number;
    afterIndex?: number;
  }>;
  /** Changed connections (`before`/`after` per changed id; index records array position). */
  connectionChanges: Array<{
    id: string;
    before?: FlowConnection;
    after?: FlowConnection;
    beforeIndex?: number;
    afterIndex?: number;
  }>;
}

/** Deep clone a value (JSON round-trip — reliable with Vue reactive/Proxy objects). */
function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

/** Loose structural equality — used to detect whether a single item actually changed. */
function itemEquals<T>(a: T | undefined, b: T | undefined): boolean {
  if (a === b) return true;
  if (a === undefined || b === undefined) return false;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

interface SnapshotRef {
  nodes: FlowNode[];
  connections: FlowConnection[];
}

/**
 * Diff the current live graph against a previously captured reference snapshot,
 * producing an incremental op. Only items that structurally changed (or were
 * added/removed) are recorded.
 */
function buildOp(
  before: SnapshotRef,
  current: FlowNode[],
  currentConns: FlowConnection[],
): HistoryOp {
  const beforeNodes = new Map<string, FlowNode>(before.nodes.map((n) => [n.id, n]));
  const beforeConns = new Map<string, FlowConnection>(before.connections.map((c) => [c.id, c]));
  const currentNodeMap = new Map<string, FlowNode>(current.map((n) => [n.id, n]));
  const currentConnMap = new Map<string, FlowConnection>(currentConns.map((c) => [c.id, c]));

  const nodeChanges: HistoryOp["nodeChanges"] = [];
  const beforeNodeIndex = new Map(before.nodes.map((n, i) => [n.id, i]));
  const currentNodeIndex = new Map(current.map((n, i) => [n.id, i]));
  const allNodeIds = new Set<string>([...beforeNodes.keys(), ...currentNodeMap.keys()]);
  for (const id of allNodeIds) {
    const b = beforeNodes.get(id);
    const a = currentNodeMap.get(id);
    if (!itemEquals(b, a)) {
      nodeChanges.push({
        id,
        before: b ? deepClone(b) : undefined,
        after: a ? deepClone(a) : undefined,
        beforeIndex: beforeNodeIndex.get(id),
        afterIndex: currentNodeIndex.get(id),
      });
    }
  }

  const connectionChanges: HistoryOp["connectionChanges"] = [];
  const beforeConnIndex = new Map(before.connections.map((c, i) => [c.id, i]));
  const currentConnIndex = new Map(currentConns.map((c, i) => [c.id, i]));
  const allConnIds = new Set<string>([...beforeConns.keys(), ...currentConnMap.keys()]);
  for (const id of allConnIds) {
    const b = beforeConns.get(id);
    const a = currentConnMap.get(id);
    if (!itemEquals(b, a)) {
      connectionChanges.push({
        id,
        before: b ? deepClone(b) : undefined,
        after: a ? deepClone(a) : undefined,
        beforeIndex: beforeConnIndex.get(id),
        afterIndex: currentConnIndex.get(id),
      });
    }
  }

  return { nodeChanges, connectionChanges };
}

/** Apply an op onto the live graph, producing a NEW full snapshot to restore. */
function applyOp(
  nodes: FlowNode[],
  connections: FlowConnection[],
  op: HistoryOp,
  reverse: boolean,
): HistorySnapshot {
  const nodeMap = new Map<string, FlowNode>(nodes.map((n) => [n.id, n]));
  const connMap = new Map<string, FlowConnection>(connections.map((c) => [c.id, c]));

  for (const ch of op.nodeChanges) {
    const val = reverse ? ch.before : ch.after;
    if (val === undefined) nodeMap.delete(ch.id);
    else nodeMap.set(ch.id, val);
  }
  for (const ch of op.connectionChanges) {
    const val = reverse ? ch.before : ch.after;
    if (val === undefined) connMap.delete(ch.id);
    else connMap.set(ch.id, val);
  }

  // Preserve the original ordering of surviving items; restored/added ones go back to their index.
  const placeInOrder = <T extends { id: string }>(
    live: T[],
    map: Map<string, T>,
    changes: Array<{
      id: string;
      before?: T;
      after?: T;
      beforeIndex?: number;
      afterIndex?: number;
    }>,
  ): T[] => {
    const result: T[] = [];
    for (const item of live) if (map.has(item.id)) result.push(map.get(item.id)!);
    const inserts = changes
      .map((ch) => ({
        item: (reverse ? ch.before : ch.after) as T | undefined,
        index: reverse ? ch.beforeIndex : ch.afterIndex,
      }))
      .filter((e): e is { item: T; index: number | undefined } => !!e.item)
      .filter((e) => !live.some((n) => n.id === e.item.id))
      .sort((a, b) => (a.index ?? Number.MAX_SAFE_INTEGER) - (b.index ?? Number.MAX_SAFE_INTEGER));
    for (const e of inserts) {
      result.splice(Math.min(e.index ?? result.length, result.length), 0, e.item);
    }
    return result;
  };

  const orderedNodes = placeInOrder(nodes, nodeMap, op.nodeChanges);

  const orderedConns = placeInOrder(connections, connMap, op.connectionChanges);

  return {
    nodes: deepClone(orderedNodes),
    connections: deepClone(orderedConns),
  };
}

export function useHistory(
  nodes: Ref<FlowNode[]>,
  connections: Ref<FlowConnection[]>,
  options?: UseHistoryOptions,
) {
  const maxDepth = options?.maxDepth ?? 50;
  const past = ref<HistoryOp[]>([]);
  const future = ref<HistoryOp[]>([]);
  /** The state captured by the most recent pushState, awaiting its "after" diff. */
  const pendingBefore = shallowRef<SnapshotRef | null>(null);

  /** Finalize any pending op (freeing the transient snapshot) into the past stack. */
  function flushPending() {
    if (!pendingBefore.value) return;
    const op = buildOp(pendingBefore.value, nodes.value, connections.value);
    pendingBefore.value = null;
    if (op.nodeChanges.length === 0 && op.connectionChanges.length === 0) {
      return; // no actual change — drop the no-op transition
    }
    past.value = [...past.value.slice(-(maxDepth - 1)), op];
  }

  const canUndo = computed(() => past.value.length > 0 || pendingBefore.value !== null);
  const canRedo = computed(() => future.value.length > 0);

  /** Push current state to history before a mutation */
  function pushState() {
    flushPending();
    pendingBefore.value = {
      nodes: deepClone(nodes.value),
      connections: deepClone(connections.value),
    };
    future.value = [];
  }

  /** Get the undo snapshot (returns null if can't undo) */
  function undo(): HistorySnapshot | null {
    flushPending();
    if (!canUndo.value) return null;
    const op = past.value[past.value.length - 1];
    if (!op) return null;
    past.value = past.value.slice(0, -1);
    const snapshot = applyOp(nodes.value, connections.value, op, true);
    future.value = [...future.value, op];
    return snapshot;
  }

  /** Get the redo snapshot (returns null if can't redo) */
  function redo(): HistorySnapshot | null {
    if (!canRedo.value) return null;
    const op = future.value[future.value.length - 1];
    if (!op) return null;
    future.value = future.value.slice(0, -1);
    const snapshot = applyOp(nodes.value, connections.value, op, false);
    past.value = [...past.value.slice(-(maxDepth - 1)), op];
    return snapshot;
  }

  function clear() {
    pendingBefore.value = null;
    past.value = [];
    future.value = [];
  }

  return {
    canUndo,
    canRedo,
    pushState,
    undo,
    redo,
    clear,
    historyLength: computed(() => past.value.length),
  };
}
