import { computed, type MaybeRefOrGetter, toValue, type Ref } from "vue";
import type { FlowNode, FlowConnection, LayoutConfig } from "./types";
import { finiteCoord, finiteOr, getLayoutNodeDimensions, type RoutePoint } from "./utils";

/** Prefix for generated long-edge dummy node ids (never collides with real ids). */
const DUMMY_PREFIX = "__yd_dummy_";

/**
 * A positioned virtual node created when a connection spans more than one rank.
 * Dummy nodes are internal — they are NOT included in `positionedNodes`/`nodes`,
 * but are exposed for long-edge alignment and for routers to consume as waypoints.
 */
export interface LayoutDummyNode {
  /** Generated unique id (never collides with real node ids). */
  id: string;
  /** The rank (layer) this dummy occupies. */
  rank: number;
  /** Id of the source node of the originating long connection. */
  sourceId: string;
  /** Id of the target node of the originating long connection. */
  targetId: string;
  /** Id of the originating connection. */
  connectionId: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A long connection split across intermediate ranks, exposed for routing. */
export interface DummyChain {
  from: string;
  to: string;
  /** Dummy-center waypoints in source → target order. */
  points: RoutePoint[];
}

interface LayoutResult {
  nodes: FlowNode[];
  width: number;
  height: number;
  /** Rank (layer) index of every real node id. */
  rankMap: ReadonlyMap<string, number>;
  /** Positioned long-edge dummy nodes (excluded from `nodes`). */
  dummyNodes: LayoutDummyNode[];
  /** Long-edge chains keyed by connection id (for router / port selection). */
  dummyChains: ReadonlyMap<string, DummyChain>;
}

/** An item inside a layer — a real node or a long-edge dummy node. */
interface LayerItem {
  id: string;
  rank: number;
  isDummy: boolean;
  width: number;
  height: number;
}

/**
 * Reorder a layer using the barycenter heuristic (Sugiyama "ordering" phase).
 * Nodes without a preference in the scanned adjacent rank keep their current
 * index so ordering is stable for isolated nodes.
 */
function reorderRow(
  items: LayerItem[],
  neighbors: Map<string, ReadonlyArray<string>>,
  positionOf: Map<string, number>,
): LayerItem[] {
  if (items.length <= 1) return items;
  const byId = new Map(items.map((it) => [it.id, it]));
  const sorted = items
    .map((it, idx) => {
      const nb = neighbors.get(it.id);
      let value: number;
      if (nb && nb.length > 0) {
        let sum = 0;
        let count = 0;
        for (const nid of nb) {
          const p = positionOf.get(nid);
          if (p !== undefined) {
            sum += p;
            count++;
          }
        }
        value = count > 0 ? sum / count : idx;
      } else {
        value = idx;
      }
      return { id: it.id, value };
    })
    .sort((a, b) => a.value - b.value)
    .map((e) => byId.get(e.id)!);
  return sorted;
}

/**
 * Lightweight auto-layout composable for flow charts.
 * Implements a layered graph layout algorithm (similar to Sugiyama) without external dependencies.
 *
 * @param nodes - Ref to the node array
 * @param connections - Ref to the connection array
 * @param config - Layout configuration (plain object, ref or getter)
 * @returns Computed positioned nodes and graph dimensions
 */
export function useLayout(
  nodes: Ref<FlowNode[]>,
  connections: Ref<FlowConnection[]>,
  config: MaybeRefOrGetter<LayoutConfig> = {},
) {
  /** 每次读取而非启动时解构：配置在 `layoutResult` computed 内求值才能随 prop 变化重排 */
  function resolvedConfig(): Required<LayoutConfig> {
    const {
      direction = "TB",
      nodeWidth = 120,
      nodeHeight = 60,
      rankSpacing = 80,
      nodeSpacing = 40,
      padding = 40,
    } = toValue(config);
    // 尺寸与渲染层同源：`getNodeWidth` 用 `finiteOr`（有限正数），布局若接受 0 / 负数 /
    // `NaN`，预留空间就会与实际绘制尺寸不同 ⇒ 节点静默重叠，且 `offset` 累加器会把
    // `NaN` 传播给同层后续所有节点。间距 / 边距的合法域是任意有限数（0 = 紧贴，
    // 负值 = 消费者的显式选择），因此只用 `finiteCoord` 挡非有限值。
    return {
      direction,
      nodeWidth: finiteOr(nodeWidth, 120),
      nodeHeight: finiteOr(nodeHeight, 60),
      rankSpacing: finiteCoord(rankSpacing, 80),
      nodeSpacing: finiteCoord(nodeSpacing, 40),
      padding: finiteCoord(padding, 40),
    };
  }

  /**
   * Build adjacency lists and compute node levels via topological sort
   */
  function buildGraph(
    nodeList: FlowNode[],
    connList: FlowConnection[],
  ): {
    children: Map<string, Set<string>>;
    parents: Map<string, Set<string>>;
    roots: string[];
  } {
    const children = new Map<string, Set<string>>();
    const parents = new Map<string, Set<string>>();

    // Initialize all nodes
    for (const node of nodeList) {
      if (!children.has(node.id)) children.set(node.id, new Set());
      if (!parents.has(node.id)) parents.set(node.id, new Set());
    }

    // Build edges
    for (const conn of connList) {
      children.get(conn.from)?.add(conn.to);
      parents.get(conn.to)?.add(conn.from);
    }

    // Find roots (nodes with no parents)
    const roots: string[] = [];
    for (const [id, parentSet] of parents) {
      if (parentSet.size === 0) {
        roots.push(id);
      }
    }

    return { children, parents, roots };
  }

  /**
   * Assign levels using BFS from roots
   */
  function assignLevels(
    nodeList: FlowNode[],
    graph: ReturnType<typeof buildGraph>,
  ): Map<string, number> {
    const levels = new Map<string, number>();
    const queue: Array<{ id: string; level: number }> = [];

    // Start from roots at level 0
    for (const root of graph.roots) {
      queue.push({ id: root, level: 0 });
    }

    // BFS to assign levels
    while (queue.length > 0) {
      const { id, level } = queue.shift()!;
      const currentLevel = levels.get(id) ?? -1;

      // Only update if this is a deeper level (handles diamonds merging paths)
      if (level > currentLevel) {
        levels.set(id, level);

        const children = graph.children.get(id);
        if (children) {
          for (const childId of children) {
            queue.push({ id: childId, level: level + 1 });
          }
        }
      }
    }

    // Handle disconnected nodes (assign to level 0)
    for (const node of nodeList) {
      if (!levels.has(node.id)) {
        levels.set(node.id, 0);
      }
    }

    return levels;
  }

  /**
   * Layered auto-layout (simplified Sugiyama, zero-dependency).
   *
   * Steps:
   *  1. BFS ranking (`assignLevels`).
   *  2. Long-edge splitting: connections spanning >1 rank get dummy nodes in
   *     each intermediate rank so every edge connects adjacent ranks ("proper"
   *     layering) — improves alignment and symmetry.
   *  3. Crossing minimization: barycenter ordering across down/up sweeps.
   *  4. Coordinate assignment: rank → main axis, index within rank → cross-axis,
   *     centered per rank.
   *
   * Dummy nodes are internal ONLY — they never appear in `nodes`, but are
   * exposed via `dummyNodes` / `dummyChains` so routers can consume them.
   */
  function computeLayout(nodeList: FlowNode[], connList: FlowConnection[]): LayoutResult {
    if (nodeList.length === 0) {
      return {
        nodes: [],
        width: 0,
        height: 0,
        rankMap: new Map(),
        dummyNodes: [],
        dummyChains: new Map(),
      };
    }

    const { direction, nodeWidth, nodeHeight, rankSpacing, nodeSpacing, padding } =
      resolvedConfig();

    const graph = buildGraph(nodeList, connList);
    const levels = assignLevels(nodeList, graph);

    // ── 1. Build "proper" layered graph: real nodes + long-edge dummy nodes ──
    const layers = new Map<number, LayerItem[]>();
    const realById = new Map<string, FlowNode>();
    const dummyMeta = new Map<
      string,
      { sourceId: string; targetId: string; connectionId: string }
    >();
    const dummyChainInfo: Array<{
      connectionId: string;
      from: string;
      to: string;
      dummyIds: string[];
    }> = [];

    // Real nodes first, preserving input order within each rank.
    for (const node of nodeList) {
      const rank = levels.get(node.id) ?? 0;
      const dim = getLayoutNodeDimensions(node, nodeWidth, nodeHeight);
      const item: LayerItem = {
        id: node.id,
        rank,
        isDummy: false,
        width: dim.width,
        height: dim.height,
      };
      const group = layers.get(rank) ?? [];
      group.push(item);
      layers.set(rank, group);
      realById.set(node.id, node);
    }

    // Split long (forward) edges with dummy nodes at intermediate ranks.
    for (const conn of connList) {
      const fromLevel = levels.get(conn.from);
      const toLevel = levels.get(conn.to);
      if (fromLevel === undefined || toLevel === undefined) continue;
      const gap = toLevel - fromLevel;
      if (gap <= 1) continue;
      const dummyIds: string[] = [];
      for (let k = 1; k < gap; k++) {
        const rank = fromLevel + k;
        const id = `${DUMMY_PREFIX}${conn.id}_${k}`;
        const item: LayerItem = { id, rank, isDummy: true, width: nodeWidth, height: nodeHeight };
        const group = layers.get(rank) ?? [];
        group.push(item);
        layers.set(rank, group);
        dummyMeta.set(id, { sourceId: conn.from, targetId: conn.to, connectionId: conn.id });
        dummyIds.push(id);
      }
      if (dummyIds.length > 0) {
        dummyChainInfo.push({ connectionId: conn.id, from: conn.from, to: conn.to, dummyIds });
      }
    }

    // Layered adjacency — every edge connects exactly adjacent ranks.
    const parentOf = new Map<string, string[]>();
    const childOf = new Map<string, string[]>();
    for (const items of layers.values()) {
      for (const it of items) {
        parentOf.set(it.id, []);
        childOf.set(it.id, []);
      }
    }
    const maxRank = Math.max(0, ...levels.values());
    for (const conn of connList) {
      const fromLevel = levels.get(conn.from);
      const toLevel = levels.get(conn.to);
      if (fromLevel === undefined || toLevel === undefined) continue;
      const gap = toLevel - fromLevel;
      if (gap > 1) {
        // Source → dummy1 → … → dummyN → target (each spans one rank).
        const chain: string[] = [conn.from];
        for (let k = 1; k < gap; k++) chain.push(`${DUMMY_PREFIX}${conn.id}_${k}`);
        chain.push(conn.to);
        for (let i = 0; i < chain.length - 1; i++) {
          const a = chain[i]!;
          const b = chain[i + 1]!;
          childOf.get(a)?.push(b);
          parentOf.get(b)?.push(a);
        }
      } else {
        childOf.get(conn.from)?.push(conn.to);
        parentOf.get(conn.to)?.push(conn.from);
      }
    }

    // ── 2. Crossing minimization (barycenter ordering, down + up sweeps) ──
    const order = new Map<number, LayerItem[]>();
    for (const [rank, items] of layers) order.set(rank, [...items]);

    // Down-sweep (0 → maxRank) uses parents; up-sweep (maxRank → 0) uses children.
    const DOWN_SWEEPS = 2;
    for (let pass = 0; pass < DOWN_SWEEPS; pass++) {
      for (let r = 0; r <= maxRank; r++) {
        const items = order.get(r);
        if (!items || items.length <= 1) continue;
        const prev = order.get(r - 1);
        if (!prev) continue;
        const positionOf = new Map<string, number>();
        prev.forEach((it, idx) => positionOf.set(it.id, idx));
        order.set(r, reorderRow(items, parentOf, positionOf));
      }
      for (let r = maxRank; r >= 0; r--) {
        const items = order.get(r);
        if (!items || items.length <= 1) continue;
        const next = order.get(r + 1);
        if (!next) continue;
        const positionOf = new Map<string, number>();
        next.forEach((it, idx) => positionOf.set(it.id, idx));
        order.set(r, reorderRow(items, childOf, positionOf));
      }
    }

    // ── 3. Coordinate assignment (rank → main axis, centered per rank) ──
    const positionedNodes: FlowNode[] = [];
    const dummyNodes: LayoutDummyNode[] = [];
    const rankMap = new Map<string, number>();
    const dummyChains = new Map<string, DummyChain>();
    let maxWidth = 0;
    let maxHeight = 0;

    const isHorizontal = direction === "LR" || direction === "RL";

    for (let rank = 0; rank <= maxRank; rank++) {
      const items = order.get(rank);
      if (!items || items.length === 0) continue;

      let totalSize = 0;
      const sizes: Array<{ w: number; h: number }> = [];
      for (const it of items) {
        totalSize += isHorizontal ? it.height : it.width;
        sizes.push({ w: it.width, h: it.height });
      }
      totalSize += (items.length - 1) * nodeSpacing;

      let offset = -totalSize / 2;
      for (let i = 0; i < items.length; i++) {
        const it = items[i]!;
        const size = sizes[i]!;

        let x: number;
        let y: number;
        if (isHorizontal) {
          x = rank * (nodeWidth + rankSpacing) + padding;
          y = offset;
          offset += size.h + nodeSpacing;
          if (direction === "RL") {
            x = maxRank * (nodeWidth + rankSpacing) - x + padding;
          }
        } else {
          x = offset;
          y = rank * (nodeHeight + rankSpacing) + padding;
          offset += size.w + nodeSpacing;
          if (direction === "BT") {
            y = maxRank * (nodeHeight + rankSpacing) - y + padding;
          }
        }

        maxWidth = Math.max(maxWidth, x + size.w);
        maxHeight = Math.max(maxHeight, y + size.h);

        if (it.isDummy) {
          const meta = dummyMeta.get(it.id);
          dummyNodes.push({
            id: it.id,
            rank: it.rank,
            sourceId: meta?.sourceId ?? "",
            targetId: meta?.targetId ?? "",
            connectionId: meta?.connectionId ?? "",
            x,
            y,
            width: it.width,
            height: it.height,
          });
        } else {
          const real = realById.get(it.id);
          if (real) {
            rankMap.set(it.id, it.rank);
            positionedNodes.push({ ...real, x, y });
          }
        }
      }
    }

    // Expose dummy-center waypoints per long connection for routers.
    for (const info of dummyChainInfo) {
      const points: RoutePoint[] = [];
      for (const did of info.dummyIds) {
        const d = dummyNodes.find((dn) => dn.id === did);
        if (d) points.push({ x: d.x + d.width / 2, y: d.y + d.height / 2 });
      }
      dummyChains.set(info.connectionId, { from: info.from, to: info.to, points });
    }

    return {
      nodes: positionedNodes,
      width: maxWidth + padding,
      height: maxHeight + padding,
      rankMap,
      dummyNodes,
      dummyChains,
    };
  }

  /**
   * Layout cache: geometry only, and only for structural changes.
   * Key: resolved config fingerprint + node count + per-node `id:尺寸` + per-connection `id:from:to` signatures.
   * The cached node snapshot is never returned as-is — coordinates are re-applied to the
   * current node objects (see `layoutResult`), so content edits (label/颜色/approval) repaint.
   * Plain closure variable on purpose: a ref written from inside the `layoutResult` computed
   * would mark that computed dirty on every evaluation and defeat its own result caching.
   */
  let layoutCache: { key: string; result: LayoutResult } | null = null;

  function getLayoutCacheKey(nodeList: FlowNode[], connList: FlowConnection[]): string {
    const cfg = resolvedConfig();
    // 配置指纹参与签名：方向/间距改动必须让缓存失效并整体重排
    const cfgSig = `${cfg.direction}:${cfg.nodeWidth}x${cfg.nodeHeight}:${cfg.rankSpacing}/${cfg.nodeSpacing}/${cfg.padding}`;
    // 连线 id 参与签名：dummyChains/rankMap 以连线 id 为键，只改 id 也必须重算
    const connSigs = connList.map((c) => `${c.id}:${c.from}:${c.to}`).join(",");
    if (nodeList.length === 0) return `empty|${cfgSig}|${connSigs}`;

    // Node id detects replacement; effective size detects resize (both move layout output)
    const nodeSigs = nodeList
      .map((n) => {
        const dim = getLayoutNodeDimensions(n, cfg.nodeWidth, cfg.nodeHeight);
        return `${n.id}:${dim.width}x${dim.height}`;
      })
      .join(",");

    return `${cfgSig}|${nodeList.length}:${connList.length}:${nodeSigs}:${connSigs}`;
  }

  /** 把缓存坐标套回当前节点对象，保持节点内容为最新引用 */
  function withFreshPositions(cached: LayoutResult, currentList: FlowNode[]): LayoutResult {
    const geometry = new Map(cached.nodes.map((n) => [n.id, { x: n.x, y: n.y }]));
    return {
      ...cached,
      nodes: currentList.map((n) => {
        const pos = geometry.get(n.id);
        return pos ? { ...n, x: pos.x, y: pos.y } : n;
      }),
    };
  }

  /**
   * Computed positioned nodes (with caching)
   */
  const layoutResult = computed<LayoutResult>(() => {
    const key = getLayoutCacheKey(nodes.value, connections.value);
    if (layoutCache?.key === key) {
      return withFreshPositions(layoutCache.result, nodes.value);
    }
    const result = computeLayout(nodes.value, connections.value);
    layoutCache = { key, result };
    return result;
  });

  /**
   * Positioned nodes with updated coordinates
   */
  const positionedNodes = computed(() => layoutResult.value.nodes);

  /**
   * Graph bounding box dimensions
   */
  const graphSize = computed(() => ({
    width: layoutResult.value.width,
    height: layoutResult.value.height,
  }));

  /**
   * Apply layout to nodes (returns new array with updated positions)
   */
  function applyLayout(nodeList: FlowNode[], connList: FlowConnection[]): FlowNode[] {
    const result = computeLayout(nodeList, connList);
    return result.nodes;
  }

  return {
    positionedNodes,
    graphSize,
    layoutResult,
    applyLayout,
  };
}

/**
 * Helper: Find all root nodes (no incoming connections)
 */
export function findRoots(nodes: FlowNode[], connections: FlowConnection[]): FlowNode[] {
  const hasIncoming = new Set(connections.map((c) => c.to));
  return nodes.filter((n) => !hasIncoming.has(n.id));
}

/**
 * Helper: Find all leaf nodes (no outgoing connections)
 */
export function findLeaves(nodes: FlowNode[], connections: FlowConnection[]): FlowNode[] {
  const hasOutgoing = new Set(connections.map((c) => c.from));
  return nodes.filter((n) => !hasOutgoing.has(n.id));
}

/**
 * Helper: Detect cycles in the graph (returns true if cycle exists)
 */
export function hasCycle(nodes: FlowNode[], connections: FlowConnection[]): boolean {
  const visited = new Set<string>();
  const inStack = new Set<string>();
  const adj = new Map<string, string[]>();

  for (const node of nodes) {
    adj.set(node.id, []);
  }
  for (const conn of connections) {
    adj.get(conn.from)?.push(conn.to);
  }

  function dfs(id: string): boolean {
    visited.add(id);
    inStack.add(id);

    const children = adj.get(id) ?? [];
    for (const child of children) {
      if (inStack.has(child)) return true;
      if (!visited.has(child) && dfs(child)) return true;
    }

    inStack.delete(id);
    return false;
  }

  for (const node of nodes) {
    if (!visited.has(node.id) && dfs(node.id)) {
      return true;
    }
  }

  return false;
}
