import { computed, type Ref } from "vue";
import type { FlowNode, FlowConnection, LayoutDirection } from "./types";
import {
  getNodeWidth,
  getNodeHeight,
  getNodeX,
  getNodeY,
  getNodeBounds,
  computeExitEntry,
  type RoutePoint,
  type NodeBounds,
} from "./utils";
import { manhattanRoute } from "./use-manhattan-router";
import { parsePathToSegments } from "./use-jumpover";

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
  // 坐标必须与尺寸同源归一：坏坐标会让整个障碍框变 NaN，而 `segmentIntersectsObstacle`
  // 的包围盒早退比较全是 false ⇒ 该节点从避障集合里静默消失、连线直接穿过它。
  const x = getNodeX(node);
  const y = getNodeY(node);
  return {
    x: x - padding,
    y: y - padding,
    width: w + padding * 2,
    height: h + padding * 2,
    padding,
  };
}

/**
 * Check if a segment (any direction) intersects an axis-aligned obstacle rect.
 *
 * ⚠️ 只判「水平 / 垂直」会让**任意斜线段一律返回 false** —— `straight` 风格在
 * 两节点不同高时就是斜线，`bezier` 展平后的弦同样带斜率。实测：遮挡节点正压
 * 在斜线中点上，`connectionHasCollision` 仍返回 false，避障反馈完全失效。
 * 这里用分离轴（线段的两条法线 + rect 的两条轴）判定，轴对齐退化情形
 * （线段法线与 rect 轴重合）结果与旧的闭区间判定一致。
 */
function segmentIntersectsObstacle(seg: OrthogonalSegment, obstacle: Obstacle): boolean {
  const { start, end } = seg;
  const rect = {
    minX: obstacle.x,
    maxX: obstacle.x + obstacle.width,
    minY: obstacle.y,
    maxY: obstacle.y + obstacle.height,
  };

  // 线段包围盒与 rect 不重叠 → 必然不相交
  const segMinX = Math.min(start.x, end.x);
  const segMaxX = Math.max(start.x, end.x);
  const segMinY = Math.min(start.y, end.y);
  const segMaxY = Math.max(start.y, end.y);
  if (segMaxX < rect.minX || segMinX > rect.maxX || segMaxY < rect.minY || segMinY > rect.maxY) {
    return false;
  }

  const dx = end.x - start.x;
  const dy = end.y - start.y;

  // 轴对齐线段：包围盒重叠即相交，无需再试其它轴
  if (Math.abs(dy) < 0.001 || Math.abs(dx) < 0.001) return true;

  // 斜线：包围盒已排除 x/y 两轴，只需再试线段法线这一条额外轴
  // （线段只有一条边方向，SAT 的完整轴集 = rect 两轴 + 线段法线）
  const nx = -dy;
  const ny = dx;
  const projSegStart = nx * start.x + ny * start.y;
  const projSegEnd = nx * end.x + ny * end.y;
  let projRectMin = Infinity;
  let projRectMax = -Infinity;
  for (const cx of [rect.minX, rect.maxX]) {
    for (const cy of [rect.minY, rect.maxY]) {
      const p = nx * cx + ny * cy;
      if (p < projRectMin) projRectMin = p;
      if (p > projRectMax) projRectMax = p;
    }
  }
  const segLo = Math.min(projSegStart, projSegEnd);
  const segHi = Math.max(projSegStart, projSegEnd);
  return !(segHi < projRectMin || segLo > projRectMax);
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

  // If both directions collide, try a 3-segment detour.
  //
  // ⚠️ 必须**两侧都试**且**逐级放大偏移**。旧实现只试一个方向、固定 30px：
  // 障碍正好压在中间时，30px 翻不过去（40px 高的节点 + 8px padding ⇒ 56px），
  // 于是静默回落到直穿路径 —— 画面上的表现就是「连线穿过节点」，没有任何报错。
  // 实测 a(100,100,120×60) → b(400,100,120×60)、第三节点 (200,120,100×40)：
  // 向下 30px 仍相撞，向上 30px 则可以绕开，旧实现不会去试上侧。
  const OFFSETS = [30, 60, 90, 120, 160, 200];

  function buildDetour(delta: number): OrthogonalSegment[] {
    if (direction === "horizontal") {
      // 先竖直让开、再水平、最后落回目标高度
      const firstTurn = from.y + delta;
      return [
        { start: from, end: { x: from.x, y: firstTurn } },
        { start: { x: from.x, y: firstTurn }, end: { x: to.x, y: firstTurn } },
        { start: { x: to.x, y: firstTurn }, end: to },
      ];
    }
    // 先水平让开、再竖直、最后落回目标横向位置
    const firstTurn = from.x + delta;
    return [
      { start: from, end: { x: firstTurn, y: from.y } },
      { start: { x: firstTurn, y: from.y }, end: { x: firstTurn, y: to.y } },
      { start: { x: firstTurn, y: to.y }, end: to },
    ];
  }

  for (const offset of OFFSETS) {
    for (const sign of [-1, 1]) {
      const segments = buildDetour(offset * sign);
      const collides = segments.some((seg) =>
        obstacles.some((obs) => segmentIntersectsObstacle(seg, obs)),
      );
      if (!collides) return segments;
    }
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
   * Pre-compute obstacles (all nodes as obstacles) —— 对外暴露的全量集合
   *
   * ⚠️ 这个集合**不能**直接用于某条连线的避障：它的出口/入口点恰好落在
   * from/to 自己那个已加 padding 的障碍框边界上，`segmentIntersectsObstacle`
   * 会判定「相交」，于是任何一条连线都「碰撞」。实测两节点相距 300px、
   * 中间无任何遮挡时 `connectionHasCollision` 仍是 `true`。
   * 给单条连线算路径时必须用 {@link obstaclesExcluding} 把端点自身剔掉。
   */
  const obstacles = computed(() => {
    return nodes.value.map((node) => nodeToObstacle(node, obstaclePadding));
  });

  /**
   * 某条连线的可用障碍集：剔除 from/to 自身。
   *
   * 同族的 `use-connection-render.ts` 的 manhattan 分支一直是这么做的
   * （`if (other.id === conn.from || other.id === conn.to) continue`），
   * 本文件此前漏了这一步，是同一族里唯一没跟上的一处。
   */
  const obstacleRects = computed(() => {
    const map = new Map<string, Obstacle>();
    for (const node of nodes.value) {
      map.set(node.id, nodeToObstacle(node, obstaclePadding));
    }
    return map;
  });

  function obstaclesExcluding(fromId: string, toId: string): Obstacle[] {
    const out: Obstacle[] = [];
    for (const [id, obs] of obstacleRects.value) {
      if (id === fromId || id === toId) continue;
      out.push(obs);
    }
    return out;
  }

  /**
   * Path cache: memoize path strings by connection signature.
   * Capped at 500 entries to prevent unbounded memory growth.
   *
   * ⚠️ 键必须覆盖**所有真正参与计算**的输入，只记中心点是不够的：
   * 出口/入口是 `x + width` / `y + height`，`{x:-60,y:-30,w:240,h:120}` 与
   * `{x:0,y:0,w:120,h:60}` 中心完全相同、端口却差 120px。实测宽高翻倍后
   * 仍返回上一份路径（`M 220 130 …`，正确应为 `M 280 130 …`）。
   * 同理，障碍集合变化（拖动无关节点挡住去路）也必须让键失效 ——
   * 旧键不含障碍，绕行结果被固化成直穿。这里把两者的指纹一起拼进键。
   */
  const PATH_CACHE_MAX = 500;
  const pathCache = new Map<string, OrthogonalRouteResult>();

  function getPathKey(
    conn: FlowConnection,
    fromBounds: NodeBounds,
    toBounds: NodeBounds,
    branchIdx: number,
    fromRank: number | undefined,
    toRank: number | undefined,
    obstacleKey: string,
  ): string {
    const fr = fromRank ?? "R";
    const tr = toRank ?? "R";
    const geom = (b: NodeBounds): string => `${b.x},${b.y},${b.width},${b.height}`;
    return [
      conn.from,
      conn.to,
      conn.style || defaultStyle,
      branchIdx,
      fr,
      tr,
      geom(fromBounds),
      geom(toBounds),
      obstacleKey,
    ].join(":");
  }

  /** 障碍指纹：只在有第三方节点时才需要拼进键，两节点场景退化为空串 */
  function obstacleFingerprint(rects: readonly Obstacle[]): string {
    if (rects.length === 0) return "";
    return rects.map((o) => `${o.x},${o.y},${o.width},${o.height}`).join("|");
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
      const connObstacles = obstaclesExcluding(conn.from, conn.to);
      const cacheKey = getPathKey(
        conn,
        fromBounds,
        toBounds,
        branchIdx,
        fromRank,
        toRank,
        obstacleFingerprint(connObstacles),
      );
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
          segments = generateOrthogonalPathAvoiding(exit, entry, effectiveDirection, connObstacles);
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
              connObstacles.map((o) => ({ x: o.x, y: o.y, width: o.width, height: o.height })),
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
          segments = generateOrthogonalPathAvoiding(exit, entry, effectiveDirection, connObstacles);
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
          // 曲线展平为折线填充 segments：`findConnectionAtPoint` 与
          // `connectionHasCollision` 都只读 segments，留空会让 bezier 风格
          // 的连线既点不中、也永远判为不碰撞（实测两者均失效）。
          segments = parsePathToSegments(path).map((s) => ({
            start: { x: s.x1, y: s.y1 },
            end: { x: s.x2, y: s.y2 },
          }));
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
    const connObstacles = obstaclesExcluding(fromNode.id, toNode.id);

    let path: string;
    let segments: OrthogonalSegment[] = [];
    const waypoints: RoutePoint[] = [exit];

    switch (effectiveStyle) {
      case "orthogonal":
        segments = generateOrthogonalPathAvoiding(exit, entry, direction, connObstacles);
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
          connObstacles.map((o) => ({ x: o.x, y: o.y, width: o.width, height: o.height })),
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
        segments = generateOrthogonalPathAvoiding(exit, entry, direction, connObstacles);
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
        segments = parsePathToSegments(path).map((s) => ({
          start: { x: s.x1, y: s.y1 },
          end: { x: s.x2, y: s.y2 },
        }));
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
   *
   * ⚠️ 必须用 `obstaclesExcluding` —— 端点自身的障碍框包含 padding，出口/入口
   * 点恰好落在其边界上，用全量集合判定会让**每一条**连线都报碰撞。
   */
  function connectionHasCollision(connectionId: string): boolean {
    const route = getConnectionRoute(connectionId);
    if (!route) return false;

    const conn = connections.value.find((c) => c.id === connectionId);
    const connObstacles = conn ? obstaclesExcluding(conn.from, conn.to) : obstacles.value;
    if (connObstacles.length === 0) return false;

    return route.segments.some((seg) =>
      connObstacles.some((obs) => segmentIntersectsObstacle(seg, obs)),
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
