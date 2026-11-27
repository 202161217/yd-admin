/**
 * Manhattan-style intelligent obstacle avoidance router.
 *
 * Uses A* pathfinding on a grid to find optimal orthogonal routes
 * around obstacles, similar to AntV X6's manhattan router.
 */

import type { RoutePoint } from "./utils";

// ==================== Types ====================

interface ManhattanRouterOptions {
  /** Grid snap size in pixels (default: 10) */
  gridSize?: number;
  /** Padding around obstacles in pixels (default: 20) */
  obstaclePadding?: number;
  /** Exit direction from source node */
  startDirection?: "top" | "right" | "bottom" | "left";
  /** Entry direction to target node */
  endDirection?: "top" | "right" | "bottom" | "left";
  /** Maximum A* iterations to prevent infinite loops (default: 2000) */
  maxIterations?: number;
  /** Fallback to simple orthogonal if no path found (default: true) */
  fallback?: boolean;
}

interface ManhattanRouteResult {
  /** SVG path string */
  path: string;
  /** Waypoint coordinates */
  waypoints: RoutePoint[];
  /** Whether route was found via A* or fallback */
  direct: boolean;
}

interface GridNode {
  x: number;
  y: number;
  g: number; // cost from start
  h: number; // heuristic to end
  f: number; // total cost
  parent: GridNode | null;
}

interface ObstacleRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// ==================== Priority Queue (Binary Heap) ====================

class MinHeap {
  private data: GridNode[] = [];

  get size(): number {
    return this.data.length;
  }

  push(node: GridNode): void {
    this.data.push(node);
    this.bubbleUp(this.data.length - 1);
  }

  pop(): GridNode | undefined {
    if (this.data.length === 0) return undefined;
    const min = this.data[0];
    const last = this.data.pop();
    if (this.data.length > 0 && last) {
      this.data[0] = last;
      this.sinkDown(0);
    }
    return min;
  }

  private bubbleUp(idx: number): void {
    while (idx > 0) {
      const parentIdx = Math.floor((idx - 1) / 2);
      if (this.data[parentIdx]!.f <= this.data[idx]!.f) break;
      [this.data[parentIdx], this.data[idx]] = [this.data[idx]!, this.data[parentIdx]!];
      idx = parentIdx;
    }
  }

  private sinkDown(idx: number): void {
    const length = this.data.length;
    while (true) {
      const left = 2 * idx + 1;
      const right = 2 * idx + 2;
      let smallest = idx;

      if (left < length && this.data[left]!.f < this.data[smallest]!.f) {
        smallest = left;
      }
      if (right < length && this.data[right]!.f < this.data[smallest]!.f) {
        smallest = right;
      }
      if (smallest === idx) break;

      [this.data[smallest], this.data[idx]] = [this.data[idx]!, this.data[smallest]!];
      idx = smallest;
    }
  }
}

// ==================== Grid Utilities ====================

/**
 * 归一化数值选项。
 *
 * 这四个选项都直接参与**除法、网格键与障碍框计算**，而它们的类型是 `number` ——
 * `NaN` / `Infinity` / `0` / 负数全是合法 `number`，三道 prop 门禁与 `vue-tsc`
 * 全部放行。实测每条坏输入都会让路径**直接穿过遮挡节点**（静默，且 `padding`
 * 那两档还报 `direct: true`，看起来像「成功避开了」）：
 *
 * | 输入 | 失效机理 | 实测（有遮挡） |
 * | ---- | -------- | -------------- |
 * | `gridSize: 0 / NaN / Infinity` | `snapToGrid` 除零 → 起终点 `NaN` → 网格键全同一格 → A* 走满迭代后回退 | 穿框 |
 * | `obstaclePadding: NaN / Infinity` | 障碍框 `x/y/width/height` 全变 `NaN` → `isBlocked` 恒 false → 网格里**没有障碍** | 穿框，`direct=true` |
 * | `maxIterations: NaN / 0 / 负数` | `iterations < NaN` 恒 false → 一次都不搜 | 穿框 |
 * | `gridSize: 负数` | 方向步长反向、`Math.max(w, -10)` 保留负宽 → 路径锯齿状自交 | 不穿框但退化 |
 *
 * 回落值取各自的文档默认值 —— 限额类参数失效时必须「仍然限制」，不能放开。
 */
function normalizeOptions(options: ManhattanRouterOptions): {
  gridSize: number;
  obstaclePadding: number;
  maxIterations: number;
} {
  const rawGrid = options.gridSize ?? 10;
  const gridSize = Number.isFinite(rawGrid) && rawGrid > 0 ? rawGrid : 10;

  const rawPadding = options.obstaclePadding ?? 20;
  const obstaclePadding = Number.isFinite(rawPadding) && rawPadding >= 0 ? rawPadding : 20;

  const rawIterations = options.maxIterations ?? 2000;
  const maxIterations =
    Number.isFinite(rawIterations) && rawIterations >= 1 ? Math.floor(rawIterations) : 2000;

  return { gridSize, obstaclePadding, maxIterations };
}

/**
 * Snap a coordinate to the nearest grid point
 */
function snapToGrid(value: number, gridSize: number): number {
  return Math.round(value / gridSize) * gridSize;
}

/**
 * Create a key for grid position lookup
 */
function gridKey(x: number, y: number): string {
  return `${x},${y}`;
}

/**
 * Expand obstacle by padding and snap to grid
 */
function expandObstacle(obs: ObstacleRect, padding: number, gridSize: number): ObstacleRect {
  const expandedX = snapToGrid(obs.x - padding, gridSize);
  const expandedY = snapToGrid(obs.y - padding, gridSize);
  const expandedW = snapToGrid(obs.width + padding * 2, gridSize);
  const expandedH = snapToGrid(obs.height + padding * 2, gridSize);
  return {
    x: expandedX,
    y: expandedY,
    width: Math.max(expandedW, gridSize),
    height: Math.max(expandedH, gridSize),
  };
}

/**
 * Check if a grid cell is blocked by any obstacle
 */
function isBlocked(x: number, y: number, expandedObstacles: ObstacleRect[]): boolean {
  for (const obs of expandedObstacles) {
    if (x >= obs.x && x <= obs.x + obs.width && y >= obs.y && y <= obs.y + obs.height) {
      return true;
    }
  }
  return false;
}

// ==================== A* Pathfinding ====================

/**
 * A* pathfinding on a grid with 4-directional movement
 */
function astar(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  expandedObstacles: ObstacleRect[],
  gridSize: number,
  maxIterations: number,
): RoutePoint[] | null {
  const openSet = new MinHeap();
  const closedSet = new Set<string>();

  // Heuristic: Manhattan distance
  const heuristic = (x: number, y: number): number => {
    return Math.abs(x - endX) + Math.abs(y - endY);
  };

  // Initialize start node
  const startNode: GridNode = {
    x: startX,
    y: startY,
    g: 0,
    h: heuristic(startX, startY),
    f: heuristic(startX, startY),
    parent: null,
  };

  openSet.push(startNode);
  const gScores = new Map<string, number>();
  gScores.set(gridKey(startX, startY), 0);

  // 4-directional neighbors
  const directions = [
    { dx: 0, dy: -gridSize }, // up
    { dx: gridSize, dy: 0 }, // right
    { dx: 0, dy: gridSize }, // down
    { dx: -gridSize, dy: 0 }, // left
  ];

  let iterations = 0;

  while (openSet.size > 0 && iterations < maxIterations) {
    iterations++;
    const current = openSet.pop()!;
    const currentKey = gridKey(current.x, current.y);

    // Found the target
    if (current.x === endX && current.y === endY) {
      // Reconstruct path
      const path: RoutePoint[] = [];
      let node: GridNode | null = current;
      while (node) {
        path.unshift({ x: node.x, y: node.y });
        node = node.parent;
      }
      return path;
    }

    closedSet.add(currentKey);

    // Explore neighbors
    for (const { dx, dy } of directions) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      const neighborKey = gridKey(nx, ny);

      // Skip if already processed
      if (closedSet.has(neighborKey)) continue;

      // Skip if blocked — the goal cell is exempt: it sits on the target's
      // boundary and is intentionally reachable even though the target's own
      // obstacle rect covers it.
      if (isBlocked(nx, ny, expandedObstacles) && !(nx === endX && ny === endY)) continue;

      // Calculate cost
      const moveCost = gridSize; // uniform cost for grid movement
      const newG = current.g + moveCost;

      // Check if we found a better path
      const prevG = gScores.get(neighborKey);
      if (prevG !== undefined && newG >= prevG) continue;

      gScores.set(neighborKey, newG);
      const h = heuristic(nx, ny);

      openSet.push({
        x: nx,
        y: ny,
        g: newG,
        h,
        f: newG + h,
        parent: current,
      });
    }
  }

  return null; // No path found
}

// ==================== Path Simplification ====================

/**
 * Simplify a path by removing collinear waypoints
 */
function simplifyPath(points: RoutePoint[]): RoutePoint[] {
  if (points.length <= 2) return points;

  const result: RoutePoint[] = [points[0]!];

  for (let i = 1; i < points.length - 1; i++) {
    const prev = result[result.length - 1]!;
    const curr = points[i]!;
    const next = points[i + 1]!;

    // Check if points are collinear (same x or same y)
    const sameX = Math.abs(prev.x - curr.x) < 0.001 && Math.abs(curr.x - next.x) < 0.001;
    const sameY = Math.abs(prev.y - curr.y) < 0.001 && Math.abs(curr.y - next.y) < 0.001;

    if (!sameX && !sameY) {
      result.push(curr);
    }
  }

  result.push(points[points.length - 1]!);
  return result;
}

/**
 * Convert waypoints to SVG path string
 */
function waypointsToPath(waypoints: RoutePoint[]): string {
  if (waypoints.length === 0) return "";
  return waypoints.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
}

// ==================== Direction Helpers ====================

/**
 * Get exit point from a rectangle based on direction
 */
function getExitPoint(
  rect: { x: number; y: number; width: number; height: number },
  direction: "top" | "right" | "bottom" | "left",
): RoutePoint {
  switch (direction) {
    case "top":
      return { x: rect.x + rect.width / 2, y: rect.y };
    case "right":
      return { x: rect.x + rect.width, y: rect.y + rect.height / 2 };
    case "bottom":
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height };
    case "left":
      return { x: rect.x, y: rect.y + rect.height / 2 };
  }
}

/**
 * Determine the best exit direction based on relative positions
 */
function inferDirection(
  fromRect: { x: number; y: number; width: number; height: number },
  toRect: { x: number; y: number; width: number; height: number },
): { startDir: "top" | "right" | "bottom" | "left"; endDir: "top" | "right" | "bottom" | "left" } {
  const fromCx = fromRect.x + fromRect.width / 2;
  const fromCy = fromRect.y + fromRect.height / 2;
  const toCx = toRect.x + toRect.width / 2;
  const toCy = toRect.y + toRect.height / 2;

  const dx = toCx - fromCx;
  const dy = toCy - fromCy;

  let startDir: "top" | "right" | "bottom" | "left";
  let endDir: "top" | "right" | "bottom" | "left";

  if (Math.abs(dx) > Math.abs(dy)) {
    // Horizontal dominant
    startDir = dx >= 0 ? "right" : "left";
    endDir = dx >= 0 ? "left" : "right";
  } else {
    // Vertical dominant
    startDir = dy >= 0 ? "bottom" : "top";
    endDir = dy >= 0 ? "top" : "bottom";
  }

  return { startDir, endDir };
}

// ==================== Main Router ====================

/**
 * Manhattan-style router with intelligent obstacle avoidance.
 *
 * Uses A* pathfinding on a grid to find optimal orthogonal routes
 * that avoid all obstacles.
 *
 * @param from - Source rectangle {x, y, width, height}
 * @param to - Target rectangle {x, y, width, height}
 * @param obstacles - Array of obstacle rectangles
 * @param options - Router options
 * @returns Route result with SVG path and waypoints, or null if no path found
 */
export function manhattanRoute(
  from: { x: number; y: number; width: number; height: number },
  to: { x: number; y: number; width: number; height: number },
  obstacles: ObstacleRect[],
  options: ManhattanRouterOptions = {},
): ManhattanRouteResult | null {
  const { gridSize, obstaclePadding, maxIterations } = normalizeOptions(options);
  const { startDirection, endDirection, fallback = true } = options;

  // Determine directions
  const inferred = inferDirection(from, to);
  const startDir = startDirection ?? inferred.startDir;
  const endDir = endDirection ?? inferred.endDir;

  // Get exit/entry points
  const exitPoint = getExitPoint(from, startDir);
  const entryPoint = getExitPoint(to, endDir);

  // Snap to grid
  const startX = snapToGrid(exitPoint.x, gridSize);
  const startY = snapToGrid(exitPoint.y, gridSize);
  const endX = snapToGrid(entryPoint.x, gridSize);
  const endY = snapToGrid(entryPoint.y, gridSize);

  // Expand obstacles (other nodes) with padding for clearance
  const expandedObstacles = obstacles.map((obs) => expandObstacle(obs, obstaclePadding, gridSize));

  // Add source and target as obstacles so the path cannot cut through them —
  // but WITHOUT extra padding, so exit/entry points on their boundaries stay reachable.
  const fromObstacle = expandObstacle(from, 0, gridSize);
  const toObstacle = expandObstacle(to, 0, gridSize);

  // Start/end sit ON the source/target boundary — only OTHER obstacles can block them
  const startBlocked = isBlocked(startX, startY, expandedObstacles);
  const endBlocked = isBlocked(endX, endY, expandedObstacles);

  if (startBlocked || endBlocked) {
    if (fallback) {
      return createFallbackPath(exitPoint, entryPoint);
    }
    return null;
  }

  // Run A* pathfinding (the goal cell is exempt from the blocked check in astar)
  const rawPath = astar(
    startX,
    startY,
    endX,
    endY,
    [...expandedObstacles, fromObstacle, toObstacle],
    gridSize,
    maxIterations,
  );

  if (rawPath) {
    // Simplify and return
    const simplified = simplifyPath(rawPath);
    return {
      path: waypointsToPath(simplified),
      waypoints: simplified,
      direct: true,
    };
  }

  // Fallback: simple orthogonal path
  if (fallback) {
    return createFallbackPath(exitPoint, entryPoint);
  }

  return null;
}

/**
 * Create a simple orthogonal fallback path
 */
function createFallbackPath(from: RoutePoint, to: RoutePoint): ManhattanRouteResult {
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;

  let waypoints: RoutePoint[];

  if (Math.abs(from.x - to.x) > Math.abs(from.y - to.y)) {
    // Horizontal dominant
    waypoints = [from, { x: midX, y: from.y }, { x: midX, y: to.y }, to];
  } else {
    // Vertical dominant
    waypoints = [from, { x: from.x, y: midY }, { x: to.x, y: midY }, to];
  }

  return {
    path: waypointsToPath(waypoints),
    waypoints,
    direct: false,
  };
}

/**
 * Batch compute routes for multiple connections.
 * Pre-computes expanded obstacles for efficiency.
 */
export function manhattanRouteBatch(
  connections: Array<{
    from: { x: number; y: number; width: number; height: number };
    to: { x: number; y: number; width: number; height: number };
  }>,
  obstacles: ObstacleRect[],
  options: ManhattanRouterOptions = {},
): (ManhattanRouteResult | null)[] {
  const { gridSize, obstaclePadding, maxIterations } = normalizeOptions(options);
  const { fallback = true } = options;

  // Pre-compute expanded obstacles once
  const expandedObstacles = obstacles.map((obs) => expandObstacle(obs, obstaclePadding, gridSize));

  return connections.map((conn) => {
    const inferred = inferDirection(conn.from, conn.to);
    const startDir = options.startDirection ?? inferred.startDir;
    const endDir = options.endDirection ?? inferred.endDir;

    const exitPoint = getExitPoint(conn.from, startDir);
    const entryPoint = getExitPoint(conn.to, endDir);

    const startX = snapToGrid(exitPoint.x, gridSize);
    const startY = snapToGrid(exitPoint.y, gridSize);
    const endX = snapToGrid(entryPoint.x, gridSize);
    const endY = snapToGrid(entryPoint.y, gridSize);

    // Start/end sit ON the source/target boundary — only OTHER obstacles can block them
    if (isBlocked(startX, startY, expandedObstacles) || isBlocked(endX, endY, expandedObstacles)) {
      if (fallback) return createFallbackPath(exitPoint, entryPoint);
      return null;
    }

    // Source and target as unpadded obstacles prevent cut-through paths
    const rawPath = astar(
      startX,
      startY,
      endX,
      endY,
      [
        ...expandedObstacles,
        expandObstacle(conn.from, 0, gridSize),
        expandObstacle(conn.to, 0, gridSize),
      ],
      gridSize,
      maxIterations,
    );

    if (rawPath) {
      const simplified = simplifyPath(rawPath);
      return {
        path: waypointsToPath(simplified),
        waypoints: simplified,
        direct: true,
      };
    }

    if (fallback) return createFallbackPath(exitPoint, entryPoint);
    return null;
  });
}

export type { ManhattanRouterOptions, ManhattanRouteResult, ObstacleRect as ManhattanObstacle };
