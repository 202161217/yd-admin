import { computed, type Ref } from "vue";
import type { FlowNode, FlowConnection, LayoutDirection } from "./types";
import {
  getNodeWidth,
  getNodeHeight,
  getNodeBounds,
  computeExitEntry,
  type RoutePoint,
  type NodeBounds,
} from "./utils";
import { manhattanRoute } from "./use-manhattan-router";

interface OrthogonalSegment {
  start: RoutePoint;
  end: RoutePoint;
}

interface OrthogonalRouteResult {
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
  /** All segments for hit testing */
  segments: OrthogonalSegment[];
  /** Intermediate waypoints */
  waypoints: RoutePoint[];
}

interface Obstacle {
  x: number;
  y: number;
  width: number;
  height: number;
  padding: number;
}

/**
 * Create obstacle from node bounds with padding
 */
/**
 * Rank-aware exit/entry port selection driven by the layered layout's ranks.
 * When a caller provides a `rankMap` (e.g. from `useLayout`'s result), edges
 * follow the layout main axis — they exit on the trailing side of the source
 * and enter on the leading side of the target, matching the auto-layout's rank
 * ordering. Falls back to geometric selection when both nodes share a rank.
 */
function computeRankAwareExitEntry(
  from: NodeBounds,
  to: NodeBounds,
  fromRank: number,
  toRank: number,
  direction: LayoutDirection,
): { exit: RoutePoint; entry: RoutePoint; direction: "horizontal" | "vertical" } {
  if (fromRank === toRank) return computeExitEntry(from, to);
  const forward = fromRank < toRank;

  if (direction === "LR" || direction === "RL") {
    const exit: RoutePoint = forward
      ? { x: from.x + from.width, y: from.cy }
      : { x: from.x, y: from.cy };
    const entry: RoutePoint = forward ? { x: to.x, y: to.cy } : { x: to.x + to.width, y: to.cy };
    return { exit, entry, direction: "horizontal" };
  }

  const exit: RoutePoint = forward
    ? { x: from.cx, y: from.y + from.height }
    : { x: from.cx, y: from.y };
  const entry: RoutePoint = forward ? { x: to.cx, y: to.y } : { x: to.cx, y: to.y + to.height };
  return { exit, entry, direction: "vertical" };
}

function nodeToObstacle(node: FlowNode, padding: number = 8): Obstacle {
  const w = getNodeWidth(node);
  const h = getNodeHeight(node);
  return {
    x: node.x - padding,
    y: node.y - padding,
    width: w + padding * 2,
    height: h + padding * 2,
    padding,
  };
}

/**
 * Check if a horizontal or vertical segment intersects an obstacle
 */
function segmentIntersectsObstacle(seg: OrthogonalSegment, obstacle: Obstacle): boolean {
  const { start, end } = seg;

  // Horizontal segment
  if (Math.abs(start.y - end.y) < 0.001) {
    const y = start.y;
    const minX = Math.min(start.x, end.x);
    const maxX = Math.max(start.x, end.x);
    return (
      y >= obstacle.y &&
      y <= obstacle.y + obstacle.height &&
      maxX >= obstacle.x &&
      minX <= obstacle.x + obstacle.width
    );
  }

  // Vertical segment
  if (Math.abs(start.x - end.x) < 0.001) {
    const x = start.x;
    const minY = Math.min(start.y, end.y);
    const maxY = Math.max(start.y, end.y);
    return (
      x >= obstacle.x &&
      x <= obstacle.x + obstacle.width &&
      maxY >= obstacle.y &&
      minY <= obstacle.y + obstacle.height
    );
  }

  return false;
}

/**
 * Generate orthogonal path segments between two points
 * Returns an array of segments for hit testing and SVG rendering
 */
function generateOrthogonalSegments(
  from: RoutePoint,
  to: RoutePoint,
  direction: "horizontal" | "vertical",
): OrthogonalSegment[] {
  const segments: OrthogonalSegment[] = [];

  if (direction === "horizontal") {
    // Horizontal first, then vertical
    const midX = (from.x + to.x) / 2;
    segments.push({ start: from, end: { x: midX, y: from.y } });
    segments.push({ start: { x: midX, y: from.y }, end: { x: midX, y: to.y } });
    segments.push({ start: { x: midX, y: to.y }, end: to });
  } else {
    // Vertical first, then horizontal
    const midY = (from.y + to.y) / 2;
    segments.push({ start: from, end: { x: from.x, y: midY } });
    segments.push({ start: { x: from.x, y: midY }, end: { x: to.x, y: midY } });
    segments.push({ start: { x: to.x, y: midY }, end: to });
  }

  return segments;
}

/**
 * Generate orthogonal path segments with obstacle avoidance
 * Uses a simple A*-like approach: try direct path, if blocked, route around obstacles
 */
function generateOrthogonalPathAvoiding(
  from: RoutePoint,
  to: RoutePoint,
  direction: "horizontal" | "vertical",
  obstacles: Obstacle[],
  _maxAttempts: number = 3,
): OrthogonalSegment[] {
  // Try direct orthogonal path first
  const directSegments = generateOrthogonalSegments(from, to, direction);

  // Check if direct path hits any obstacle
  const hasCollision = directSegments.some((seg) =>
    obstacles.some((obs) => segmentIntersectsObstacle(seg, obs)),
  );

  if (!hasCollision) {
    return directSegments;
  }

  // Simple avoidance: try the alternate direction
  const altDirection = direction === "horizontal" ? "vertical" : "horizontal";
  const altSegments = generateOrthogonalSegments(from, to, altDirection);

  const altCollision = altSegments.some((seg) =>
    obstacles.some((obs) => segmentIntersectsObstacle(seg, obs)),
  );

  if (!altCollision) {
    return altSegments;
  }

  // If both directions collide, try a 3-segment route with offset
  // This creates an S-shape or Z-shape path
  const offset = 30;
  const segments: OrthogonalSegment[] = [];

  if (direction === "horizontal") {
    // Route around: go up/down first, then horizontal, then down/up
    const firstTurn = to.y > from.y ? from.y - offset : from.y + offset;
    segments.push({ start: from, end: { x: from.x, y: firstTurn } });
    segments.push({ start: { x: from.x, y: firstTurn }, end: { x: to.x, y: firstTurn } });
    segments.push({ start: { x: to.x, y: firstTurn }, end: to });
  } else {
    // Route around: go left/right first, then vertical, then right/left
    const firstTurn = to.x > from.x ? from.x - offset : from.x + offset;
    segments.push({ start: from, end: { x: firstTurn, y: from.y } });
    segments.push({ start: { x: firstTurn, y: from.y }, end: { x: firstTurn, y: to.y } });
    segments.push({ start: { x: firstTurn, y: to.y }, end: to });
  }

  // Check if this path works
  const newCollision = segments.some((seg) =>
    obstacles.some((obs) => segmentIntersectsObstacle(seg, obs)),
  );

  if (!newCollision) {
    return segments;
  }

  // Fallback: use the simple direct path (will overlap obstacles)
  return directSegments;
}

/**
 * Convert segments to SVG path string
 */
function segmentsToPath(segments: OrthogonalSegment[]): string {
  if (segments.length === 0) return "";

  const firstSeg = segments[0];
  if (!firstSeg) return "";
  const points = [firstSeg.start];
  for (const seg of segments) {
    points.push(seg.end);
  }

  return points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
}

/**
 * Enhanced orthogonal edge routing composable with obstacle avoidance.
 *
 * @param nodes - Ref to the node array
 * @param connections - Ref to the connection array
 * @param options - Routing options
 */
export function useOrthogonalRoute(
  nodes: Ref<FlowNode[]>,
  connections: Ref<FlowConnection[]>,
  options: {
    /** Padding around obstacles (default 8) */
    obstaclePadding?: number;
    /** Default connection style */
    defaultStyle?: "orthogonal" | "bezier" | "straight" | "manhattan";
    /** (Optional) Layered rank map — enables rank-aware port selection. */
    rankMap?: ReadonlyMap<string, number>;
    /** Layout direction for rank-aware port selection (used with `rankMap`). */
    direction?: LayoutDirection;
  } = {},
) {
  const {
    obstaclePadding = 8,
    defaultStyle = "orthogonal",
    rankMap,
    direction: layoutDirection = "TB",
  } = options;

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
   * Map from connection ID to index in routeData for O(1) lookup.
   * Prevents O(n) findIndex scan on every getConnectionRoute call.
   */
  const connectionIndexMap = computed(() => {
    const map = new Map<string, number>();
    const conns = connections.value;
    for (const [index, conn] of conns.entries()) {
      map.set(conn.id, index);
    }
    return map;
  });

  /**
   * Pre-compute obstacles (all nodes as obstacles)
   */
  const obstacles = computed(() => {
    return nodes.value.map((node) => nodeToObstacle(node, obstaclePadding));
  });

  /**
   * Path cache: memoize path strings by connection signature.
   * Key: "fromId:toId:style:fromCx:fromCy:toCx:toCy"
   * Value: full route result (path, label, exit/entry, segments, waypoints)
   * This avoids recomputing identical paths when only viewport changes.
   * Capped at 500 entries to prevent unbounded memory growth.
   */
  const PATH_CACHE_MAX = 500;
  const pathCache = new Map<string, OrthogonalRouteResult>();

  function getPathKey(
    conn: FlowConnection,
    fromBounds: NodeBounds,
    toBounds: NodeBounds,
    branchIdx: number,
    fromRank?: number,
    toRank?: number,
  ): string {
    const fr = fromRank ?? "R";
    const tr = toRank ?? "R";
    return `${conn.from}:${conn.to}:${conn.style || defaultStyle}:${branchIdx}:${fr}:${tr}:${fromBounds.cx}:${fromBounds.cy}:${toBounds.cx}:${toBounds.cy}`;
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
  const routeData = computed<OrthogonalRouteResult[]>(() => {
    // Track branch indices for exit alternation
    const outCount = new Map<string, number>();
    const outIdx = new Map<string, number>();

    for (const conn of connections.value) {
      outCount.set(conn.from, (outCount.get(conn.from) || 0) + 1);
    }

    return connections.value.map((conn) => {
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
          segments: [],
          waypoints: [],
        };
      }

      // Get branch index for exit alternation
      const branchIdx = outIdx.get(conn.from) || 0;
      outIdx.set(conn.from, branchIdx + 1);

      // Rank-aware port selection when layered rank info is available.
      const fromRank = rankMap?.get(conn.from);
      const toRank = rankMap?.get(conn.to);

      // Check cache first
      const cacheKey = getPathKey(conn, fromBounds, toBounds, branchIdx, fromRank, toRank);
      const cached = pathCache.get(cacheKey);
      if (cached) {
        return cached;
      }

      // Compute exit/entry points
      const { exit, entry, direction } =
        rankMap && fromRank !== undefined && toRank !== undefined
          ? computeRankAwareExitEntry(fromBounds, toBounds, fromRank, toRank, layoutDirection)
          : computeExitEntry(fromBounds, toBounds);

      // Alternate direction for multiple branches from same node
      const effectiveDirection =
        branchIdx % 2 === 0 ? direction : direction === "horizontal" ? "vertical" : "horizontal";

      // Determine style for this connection
      const style = conn.style || defaultStyle;

      let path: string;
      let segments: OrthogonalSegment[] = [];
      const waypoints: RoutePoint[] = [exit];

      switch (style) {
        case "orthogonal":
          segments = generateOrthogonalPathAvoiding(
            exit,
            entry,
            effectiveDirection,
            obstacles.value,
          );
          path = segmentsToPath(segments);
          // Extract waypoints from segments
          for (const seg of segments) {
            waypoints.push(seg.end);
          }
          break;

        case "straight": {
          // Simple straight line
          segments = [{ start: exit, end: entry }];
          path = `M ${exit.x} ${exit.y} L ${entry.x} ${entry.y}`;
          waypoints.push(entry);
          break;
        }

        case "manhattan": {
          // Manhattan-style A* pathfinding with intelligent obstacle avoidance
          const fromBounds = nodeBounds.value.get(conn.from);
          const toBounds = nodeBounds.value.get(conn.to);
          if (fromBounds && toBounds) {
            const result = manhattanRoute(
              {
                x: fromBounds.x,
                y: fromBounds.y,
                width: fromBounds.width,
                height: fromBounds.height,
              },
              { x: toBounds.x, y: toBounds.y, width: toBounds.width, height: toBounds.height },
              obstacles.value.map((o) => ({ x: o.x, y: o.y, width: o.width, height: o.height })),
              { gridSize: 10, obstaclePadding: 8 },
            );
            if (result) {
              path = result.path;
              waypoints.push(...result.waypoints.slice(1));
              // Convert waypoints to segments for hit testing
              for (let i = 0; i < result.waypoints.length - 1; i++) {
                segments.push({
                  start: result.waypoints[i]!,
                  end: result.waypoints[i + 1]!,
                });
              }
              break;
            }
          }
          // Fallback to orthogonal if manhattan fails
          segments = generateOrthogonalPathAvoiding(
            exit,
            entry,
            effectiveDirection,
            obstacles.value,
          );
          path = segmentsToPath(segments);
          for (const seg of segments) {
            waypoints.push(seg.end);
          }
          break;
        }

        case "bezier":
        default: {
          // Simple Bezier without obstacle avoidance (for comparison)
          const dx = entry.x - exit.x;
          const dy = entry.y - exit.y;
          const curvature = 0.4;

          let cp1: RoutePoint;
          let cp2: RoutePoint;

          if (effectiveDirection === "horizontal") {
            const offset = Math.abs(dx) * curvature;
            cp1 = { x: exit.x + (dx >= 0 ? offset : -offset), y: exit.y };
            cp2 = { x: entry.x - (dx >= 0 ? offset : -offset), y: entry.y };
          } else {
            const offset = Math.abs(dy) * curvature;
            cp1 = { x: exit.x, y: exit.y + (dy >= 0 ? offset : -offset) };
            cp2 = { x: entry.x, y: entry.y - (dy >= 0 ? offset : -offset) };
          }

          path = `M ${exit.x} ${exit.y} C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${entry.x} ${entry.y}`;
          waypoints.push(cp1, cp2, entry);
          break;
        }
      }

      // Compute label position (midpoint of the path)
      const labelX = (exit.x + entry.x) / 2;
      const labelY = (exit.y + entry.y) / 2 - 10;

      const result: OrthogonalRouteResult = {
        path,
        labelX,
        labelY,
        exitX: exit.x,
        exitY: exit.y,
        entryX: entry.x,
        entryY: entry.y,
        segments,
        waypoints,
      };

      // Store in cache (with eviction to cap memory)
      pathCache.set(cacheKey, result);
      evictPathCache();

      return result;
    });
  });

  /**
   * Get route data for a specific connection (O(1) lookup via index map)
   */
  function getConnectionRoute(connectionId: string): OrthogonalRouteResult | undefined {
    const index = connectionIndexMap.value.get(connectionId);
    return index != null ? routeData.value[index] : undefined;
  }

  /**
   * Generate path for a single connection
   */
  function generatePath(
    fromNode: FlowNode,
    toNode: FlowNode,
    style?: "orthogonal" | "bezier" | "straight" | "manhattan",
  ): OrthogonalRouteResult {
    const fromBounds = getNodeBounds(fromNode);
    const toBounds = getNodeBounds(toNode);
    const fromRank = rankMap?.get(fromNode.id);
    const toRank = rankMap?.get(toNode.id);
    const { exit, entry, direction } =
      rankMap && fromRank !== undefined && toRank !== undefined
        ? computeRankAwareExitEntry(fromBounds, toBounds, fromRank, toRank, layoutDirection)
        : computeExitEntry(fromBounds, toBounds);
    const effectiveStyle = style || defaultStyle;

    let path: string;
    let segments: OrthogonalSegment[] = [];
    const waypoints: RoutePoint[] = [exit];

    switch (effectiveStyle) {
      case "orthogonal":
        segments = generateOrthogonalPathAvoiding(exit, entry, direction, obstacles.value);
        path = segmentsToPath(segments);
        for (const seg of segments) {
          waypoints.push(seg.end);
        }
        break;

      case "straight":
        segments = [{ start: exit, end: entry }];
        path = `M ${exit.x} ${exit.y} L ${entry.x} ${entry.y}`;
        waypoints.push(entry);
        break;

      case "manhattan": {
        // Manhattan-style A* pathfinding with intelligent obstacle avoidance
        const result = manhattanRoute(
          { x: fromBounds.x, y: fromBounds.y, width: fromBounds.width, height: fromBounds.height },
          { x: toBounds.x, y: toBounds.y, width: toBounds.width, height: toBounds.height },
          obstacles.value.map((o) => ({ x: o.x, y: o.y, width: o.width, height: o.height })),
          { gridSize: 10, obstaclePadding: 8 },
        );
        if (result) {
          path = result.path;
          waypoints.push(...result.waypoints.slice(1));
          for (let i = 0; i < result.waypoints.length - 1; i++) {
            segments.push({
              start: result.waypoints[i]!,
              end: result.waypoints[i + 1]!,
            });
          }
          break;
        }
        // Fallback to orthogonal if manhattan fails
        segments = generateOrthogonalPathAvoiding(exit, entry, direction, obstacles.value);
        path = segmentsToPath(segments);
        for (const seg of segments) {
          waypoints.push(seg.end);
        }
        break;
      }

      case "bezier":
      default: {
        const dx = entry.x - exit.x;
        const dy = entry.y - exit.y;
        const curvature = 0.4;
        let cp1: RoutePoint;
        let cp2: RoutePoint;

        if (direction === "horizontal") {
          const offset = Math.abs(dx) * curvature;
          cp1 = { x: exit.x + (dx >= 0 ? offset : -offset), y: exit.y };
          cp2 = { x: entry.x - (dx >= 0 ? offset : -offset), y: entry.y };
        } else {
          const offset = Math.abs(dy) * curvature;
          cp1 = { x: exit.x, y: exit.y + (dy >= 0 ? offset : -offset) };
          cp2 = { x: entry.x, y: entry.y - (dy >= 0 ? offset : -offset) };
        }

        path = `M ${exit.x} ${exit.y} C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${entry.x} ${entry.y}`;
        waypoints.push(cp1, cp2, entry);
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
      segments,
      waypoints,
    };
  }

  /**
   * Check if a point is near any connection path (for selection)
   */
  function findConnectionAtPoint(x: number, y: number, threshold: number = 5): string | null {
    for (let i = 0; i < connections.value.length; i++) {
      const route = routeData.value[i];
      if (!route || !route.path) continue;

      // Check against all segments
      for (const seg of route.segments) {
        const { start, end } = seg;

        // Distance from point to line segment
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const lenSq = dx * dx + dy * dy;

        if (lenSq === 0) {
          // Degenerate segment (point)
          const dist = Math.sqrt((x - start.x) ** 2 + (y - start.y) ** 2);
          if (dist <= threshold) {
            return connections.value[i]?.id ?? null;
          }
          continue;
        }

        let t = ((x - start.x) * dx + (y - start.y) * dy) / lenSq;
        t = Math.max(0, Math.min(1, t));

        const projX = start.x + t * dx;
        const projY = start.y + t * dy;
        const dist = Math.sqrt((x - projX) ** 2 + (y - projY) ** 2);

        if (dist <= threshold) {
          return connections.value[i]?.id ?? null;
        }
      }
    }
    return null;
  }

  /**
   * Check if a connection passes through an obstacle
   */
  function connectionHasCollision(connectionId: string): boolean {
    const route = getConnectionRoute(connectionId);
    if (!route) return false;

    return route.segments.some((seg) =>
      obstacles.value.some((obs) => segmentIntersectsObstacle(seg, obs)),
    );
  }

  /**
   * Get all connections that collide with obstacles
   */
  function getCollidingConnections(): string[] {
    const colliding: string[] = [];
    for (const conn of connections.value) {
      if (connectionHasCollision(conn.id)) {
        colliding.push(conn.id);
      }
    }
    return colliding;
  }

  return {
    routeData,
    nodeMap,
    nodeBounds,
    obstacles,
    getConnectionRoute,
    generatePath,
    findConnectionAtPoint,
    connectionHasCollision,
    getCollidingConnections,
  };
}
