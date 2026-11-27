import { ref, computed, toValue, type MaybeRefOrGetter, type Ref } from "vue";
import type { FlowNode, FlowConnection, ClipboardOptions } from "./types";
import { getNodeX, getNodeY } from "./utils";

export interface ClipboardState {
  /** Stored nodes */
  nodes: FlowNode[];
  /** Stored connections between copied nodes */
  connections: FlowConnection[];
  /** Number of items in clipboard */
  count: number;
}

/**
 * Clipboard composable — copy/paste nodes and their connections.
 *
 * Usage:
 * 1. Call `copy(selectedNodeIds)` to copy selected nodes
 * 2. Call `paste()` to create duplicates with offset positions
 * 3. Call `cut(selectedNodeIds)` to copy + delete
 * 4. Call `clear()` to empty clipboard
 */
export function useClipboard(
  nodes: Ref<FlowNode[]>,
  connections: Ref<FlowConnection[]>,
  options?: MaybeRefOrGetter<ClipboardOptions>,
) {
  /** 每次读取而非启动时快照：配置以 ref / getter 传入时需跟随 prop 变更 */
  function resolvedOptions(): Required<ClipboardOptions> {
    const { maxItems = 50, copyConnections = true, pasteOffset = 20 } = toValue(options) ?? {};
    // ⚠️ 解构默认值只兜 `undefined`。`maxItems` / `pasteOffset` 都是消费者的 `number`，
    // `NaN` / `Infinity` 合法：实测 `maxItems: NaN` ⇒ `slice(0, NaN)` 返回 `[]`，
    // **复制静默为空**（随后 `cut()` 什么也删不掉）；`pasteOffset: NaN` ⇒ 粘贴出的节点
    // `x`/`y` 全为 `NaN`，画布上再无踪影且无报错。
    return {
      maxItems:
        typeof maxItems === "number" && Number.isFinite(maxItems) && maxItems >= 0
          ? Math.floor(maxItems)
          : 50,
      copyConnections: copyConnections ?? true,
      pasteOffset:
        typeof pasteOffset === "number" && Number.isFinite(pasteOffset) ? pasteOffset : 20,
    };
  }

  /** Instance-level paste counter for unique IDs */
  let instancePasteCounter = 0;

  const state = ref<ClipboardState>({
    nodes: [],
    connections: [],
    count: 0,
  });

  const hasContent = computed(() => state.value.count > 0);

  /**
   * Copy nodes by their IDs.
   */
  function copy(nodeIds: string[]) {
    if (nodeIds.length === 0) return;

    const { maxItems, copyConnections } = resolvedOptions();
    const idSet = new Set(nodeIds);
    const copiedNodes = nodes.value
      .filter((n) => idSet.has(n.id))
      .slice(0, maxItems)
      .map((n) => JSON.parse(JSON.stringify(n)) as FlowNode);

    const copiedNodeIds = new Set(copiedNodes.map((n) => n.id));
    const copiedConnections = copyConnections
      ? connections.value
          .filter((c) => copiedNodeIds.has(c.from) && copiedNodeIds.has(c.to))
          .map((c) => JSON.parse(JSON.stringify(c)) as FlowConnection)
      : [];

    state.value = {
      nodes: copiedNodes,
      connections: copiedConnections,
      count: copiedNodes.length,
    };
  }

  /**
   * Cut nodes — copy then delete from canvas.
   */
  function cut(nodeIds: string[]) {
    copy(nodeIds);
    if (state.value.count === 0) return;

    const removedIds = new Set(state.value.nodes.map((n) => n.id));
    nodes.value = nodes.value.filter((n) => !removedIds.has(n.id));
    connections.value = connections.value.filter(
      (c) => !removedIds.has(c.from) && !removedIds.has(c.to),
    );
  }

  /**
   * Paste clipboard content with position offset.
   * Returns the new node IDs.
   */
  function paste(): string[] {
    if (state.value.count === 0) return [];

    const { pasteOffset } = resolvedOptions();
    const idMapping = new Map<string, string>();
    const newNodes: FlowNode[] = [];

    for (const node of state.value.nodes) {
      const newId = `${node.id}_paste_${Date.now()}_${++instancePasteCounter}`;
      idMapping.set(node.id, newId);
      newNodes.push({
        ...node,
        id: newId,
        // 粘贴位移的基准必须与渲染同源：源节点 `x` 为 NaN 时 `NaN + offset` 仍是 NaN，
        // 粘贴出的副本**在画布上根本不存在**（`x="NaN"` 被浏览器丢弃），而它已进
        // `nodes` 数组、会被导出与持久化 —— 用户看到的是「粘贴了但什么都没出现」。
        x: getNodeX(node) + pasteOffset,
        y: getNodeY(node) + pasteOffset,
      });
    }

    const newConnections: FlowConnection[] = [];
    for (const conn of state.value.connections) {
      const newFrom = idMapping.get(conn.from);
      const newTo = idMapping.get(conn.to);
      if (newFrom && newTo) {
        newConnections.push({
          ...conn,
          id: `${conn.id}_paste_${Date.now()}_${instancePasteCounter}`,
          from: newFrom,
          to: newTo,
        });
      }
    }

    nodes.value = [...nodes.value, ...newNodes];
    connections.value = [...connections.value, ...newConnections];

    // Update clipboard to reference pasted positions (for repeated paste)
    state.value = {
      nodes: newNodes,
      connections: newConnections,
      count: newNodes.length,
    };

    return newNodes.map((n) => n.id);
  }

  /**
   * Clear the clipboard.
   */
  function clear() {
    state.value = { nodes: [], connections: [], count: 0 };
  }

  return {
    state,
    hasContent,
    copy,
    cut,
    paste,
    clear,
  };
}
