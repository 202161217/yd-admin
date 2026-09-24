import { computed, toValue, type MaybeRefOrGetter, type Ref } from "vue";
import type { FlowNode, FlowConnection } from "./types";
import { getNodeBounds, computeExitEntry, type RoutePoint, type NodeBounds } from "./utils";

interface RouteData {
  /** SVG path string */
  path: string;
  /** Label X position */
  labelX: number;
  /** Label Y position */
  labelY: number;
  /** Exit point from source */
  exitX: number;
  exitY: number;
  /** Entry point to target */
  entryX: number;
  entryY: number;
  /** Control points for Bezier (if applicable) */
  controlPoint1?: RoutePoint;
  controlPoint2?: RoutePoint;
}

/**
 * Generate a smooth Bezier curve path between two points
 */
function bezierPath(
  from: RoutePoint,
  to: RoutePoint,
  direction: "horizontal" | "vertical",
  curvature: number = 0.5,
): { path: string; cp1: RoutePoint; cp2: RoutePoint } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;

  let cp1: RoutePoint;
  let cp2: RoutePoint;

  if (direction === "horizontal") {
    // Control points extend horizontally
    const offset = Math.abs(dx) * curvature;
    cp1 = { x: from.x + (dx >= 0 ? offset : -offset), y: from.y };
    cp2 = { x: to.x - (dx >= 0 ? offset : -offset), y: to.y };
  } else {
    // Control points extend vertically
    const offset = Math.abs(dy) * curvature;
    cp1 = { x: from.x, y: from.y + (dy >= 0 ? offset : -offset) };
    cp2 = { x: to.x, y: to.y - (dy >= 0 ? offset : -offset) };
  }

  const path = `M ${from.x} ${from.y} C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${to.x} ${to.y}`;

  return { path, cp1, cp2 };
}

/**
 * Generate an orthogonal (L-shaped or Z-shaped) path
 */
function orthogonalPath(
  from: RoutePoint,
  to: RoutePoint,
  direction: "horizontal" | "vertical",
): string {
  if (direction === "horizontal") {
    // L-shape: horizontal then vertical
    const midX = (from.x + to.x) / 2;
    return `M ${from.x} ${from.y} L ${midX} ${from.y} L ${midX} ${to.y} L ${to.x} ${to.y}`;
  }
  // L-shape: vertical then horizontal
  const midY = (from.y + to.y) / 2;
  return `M ${from.x} ${from.y} L ${from.x} ${midY} L ${to.x} ${midY} L ${to.x} ${to.y}`;
}

/**
 * Generate a straight line path
 */
function straightPath(from: RoutePoint, to: RoutePoint): string {
  return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
}

/**
 * Bezier edge routing composable for flow charts.
 * Provides smooth curves with automatic obstacle avoidance.
 *
 * @param nodes - Ref to the node array
 * @param connections - Ref to the connection array
 * @param options - Routing options
 */
export function useBezierRoute(
  nodes: Ref<FlowNode[]>,
  connections: Ref<FlowConnection[]>,
  options: {
    /** Curvature of Bezier curves (0-1, default 0.4) */
    curvature?: number;
    /** Default connection style（可传 ref / getter：路由样式切换需即时生效） */
    defaultStyle?: MaybeRefOrGetter<"bezier" | "orthogonal" | "straight" | "manhattan">;
  } = {},
) {
  const { curvature = 0.4 } = options;
  /** 在 computed 内调用，使 routingStyle 属性能触发 routeData 重算 */
  function defaultStyle(): "bezier" | "orthogonal" | "straight" | "manhattan" {
    return toValue(options.defaultStyle) ?? "bezier";
  }

  /**
   * Build node map for quick lookup
   */
  const nodeMap = computed(() => {
    const map = new Map<string, FlowNode>();
    for (const node of nodes.value) {
      map.set(node.id, node);
    }
    return map;
  });

  /**
   * Pre-compute node bounds
   */
  const nodeBounds = computed(() => {
    const map = new Map<string, NodeBounds>();
    for (const node of nodes.value) {
      map.set(node.id, getNodeBounds(node));
    }
    return map;
  });

  /**
   * Path cache: memoize path strings by connection signature.
   * Key: "fromId:toId:style:curvature"
   * Value: computed path + label position
   * This avoids recomputing identical paths when only viewport changes.
   * Capped at 500 entries to prevent unbounded memory growth.
   */
  const PATH_CACHE_MAX = 500;
  const pathCache = new Map<string, { path: string; labelX: number; labelY: number }>();

  function getPathKey(
    conn: FlowConnection,
    fromBounds: NodeBounds,
    toBounds: NodeBounds,
    branchIdx: number,
  ): string {
    // branchIdx 必须入 key：同一 from/to 的平行连线交替出向端口，路径并不相同
    return `${conn.from}:${conn.to}:${conn.style || defaultStyle()}:${curvature}:${branchIdx}:${fromBounds.cx}:${fromBounds.cy}:${toBounds.cx}:${toBounds.cy}`;
  }

  /** Evict oldest cache entries when size exceeds cap */
  function evictPathCache(): void {
    if (pathCache.size <= PATH_CACHE_MAX) return;
    const excess = pathCache.size - PATH_CACHE_MAX;
    let evicted = 0;
    for (const key of pathCache.keys()) {
      if (evicted >= excess) break;
      pathCache.delete(key);
      evicted++;
    }
  }

  /**
   * Compute route data for all connections (with caching)
   */
  const routeData = computed<RouteData[]>(() => {
    // 每个连接在其 from 节点出向分支中的序号（决定交替出向端口）
    // 按数组位置预计算：缓存命中路径也必须拿到同一序号，不能依赖循环内的累加器
    const outSeen = new Map<string, number>();
    const branchIdxByPos = connections.value.map((conn) => {
      const idx = outSeen.get(conn.from) ?? 0;
      outSeen.set(conn.from, idx + 1);
      return idx;
    });

    return connections.value.map((conn, pos) => {
      const fromBounds = nodeBounds.value.get(conn.from);
      const toBounds = nodeBounds.value.get(conn.to);

      if (!fromBounds || !toBounds) {
        return {
          path: "",
          labelX: 0,
          labelY: 0,
          exitX: 0,
          exitY: 0,
          entryX: 0,
          entryY: 0,
        };
      }

      const branchIdx = branchIdxByPos[pos] ?? 0;

      // Check cache first
      const cacheKey = getPathKey(conn, fromBounds, toBounds, branchIdx);
      const cached = pathCache.get(cacheKey);
      if (cached) {
        // Still need to compute exit/entry for selection markers
        const { exit, entry } = computeExitEntry(fromBounds, toBounds);
        return {
          ...cached,
          exitX: exit.x,
          exitY: exit.y,
          entryX: entry.x,
          entryY: entry.y,
        };
      }

      // Compute exit/entry points
      const { exit, entry, direction } = computeExitEntry(fromBounds, toBounds);

      // Alternate direction for multiple branches from same node
      const effectiveDirection =
        branchIdx % 2 === 0 ? direction : direction === "horizontal" ? "vertical" : "horizontal";

      // Determine style for this connection
      const style = conn.style || defaultStyle();

      let path: string;
      let controlPoint1: RoutePoint | undefined;
      let controlPoint2: RoutePoint | undefined;

      switch (style) {
        case "orthogonal":
          path = orthogonalPath(exit, entry, effectiveDirection);
          break;
        case "straight":
          path = straightPath(exit, entry);
          break;
        case "bezier":
        default: {
          const result = bezierPath(exit, entry, effectiveDirection, curvature);
          path = result.path;
          controlPoint1 = result.cp1;
          controlPoint2 = result.cp2;
          break;
        }
      }

      // Compute label position (midpoint of the path)
      const labelX = (exit.x + entry.x) / 2;
      const labelY = (exit.y + entry.y) / 2 - 10;

      // Store in cache (with eviction to cap memory)
      pathCache.set(cacheKey, { path, labelX, labelY });
      evictPathCache();

      return {
        path,
        labelX,
        labelY,
        exitX: exit.x,
        exitY: exit.y,
        entryX: entry.x,
        entryY: entry.y,
        controlPoint1,
        controlPoint2,
      };
    });
  });

  /** Map from connection ID to index in routeData for O(1) lookup */
  const connectionIndexMap = computed(() => {
    const map = new Map<string, number>();
    const conns = connections.value;
    for (const [index, conn] of conns.entries()) {
      map.set(conn.id, index);
    }
    return map;
  });

  /**
   * Get route data for a specific connection (O(1) lookup via index map)
   */
  function getConnectionRoute(connectionId: string): RouteData | undefined {
    const index = connectionIndexMap.value.get(connectionId);
    return index != null ? routeData.value[index] : undefined;
  }

  /**
   * Generate path for a single connection (useful for dynamic connections)
   */
  function generatePath(
    fromNode: FlowNode,
    toNode: FlowNode,
    style?: "bezier" | "orthogonal" | "straight",
  ): RouteData {
    const fromBounds = getNodeBounds(fromNode);
    const toBounds = getNodeBounds(toNode);
    const { exit, entry, direction } = computeExitEntry(fromBounds, toBounds);
    const effectiveStyle = style || defaultStyle();

    let path: string;
    let controlPoint1: RoutePoint | undefined;
    let controlPoint2: RoutePoint | undefined;

    switch (effectiveStyle) {
      case "orthogonal":
        path = orthogonalPath(exit, entry, direction);
        break;
      case "straight":
        path = straightPath(exit, entry);
        break;
      case "bezier":
      default: {
        const result = bezierPath(exit, entry, direction, curvature);
        path = result.path;
        controlPoint1 = result.cp1;
        controlPoint2 = result.cp2;
        break;
      }
    }

    return {
      path,
      labelX: (exit.x + entry.x) / 2,
      labelY: (exit.y + entry.y) / 2 - 10,
      exitX: exit.x,
      exitY: exit.y,
      entryX: entry.x,
      entryY: entry.y,
      controlPoint1,
      controlPoint2,
    };
  }

  /**
   * Check if a point is near any connection path (for selection)
   */
  function findConnectionAtPoint(x: number, y: number, threshold: number = 5): string | null {
    for (let i = 0; i < connections.value.length; i++) {
      const route = routeData.value[i];
      if (!route || !route.path) continue;

      // Simple bounding box check first
      const minX = Math.min(route.exitX, route.entryX) - threshold;
      const maxX = Math.max(route.exitX, route.entryX) + threshold;
      const minY = Math.min(route.exitY, route.entryY) - threshold;
      const maxY = Math.max(route.exitY, route.entryY) + threshold;

      if (x >= minX && x <= maxX && y >= minY && y <= maxY) {
        const conn = connections.value[i];
        return conn?.id ?? null;
      }
    }
    return null;
  }

  return {
    routeData,
    nodeMap,
    nodeBounds,
    getConnectionRoute,
    generatePath,
    findConnectionAtPoint,
  };
}
