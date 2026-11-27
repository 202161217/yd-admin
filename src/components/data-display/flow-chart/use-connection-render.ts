import { computed, toValue, type MaybeRefOrGetter, type Ref, type ComputedRef } from "vue";
import type { FlowNode, FlowConnection, GatewayType, LayoutDirection } from "./types";
import { parsePathToSegments, detectCrossings, addJumpsToPath } from "./use-jumpover";
import { manhattanRoute, type ManhattanObstacle } from "./use-manhattan-router";
import { getNodeWidth, getNodeHeight, getNodeX, getNodeY, finiteOr } from "./utils";

export interface ConnectionRenderOptions {
  activeRoutingStyle: Ref<"bezier" | "orthogonal" | "straight" | "manhattan">;
  bezierRouteData: ComputedRef<
    Array<{ path: string; labelX: number; labelY: number; exitX: number; exitY: number }>
  >;
  /**
   * 分层布局的 rank 表（来自 useLayout 的 layoutResult.rankMap）。
   * 提供后，L 形路由的端口选择跟随布局主轴：前向边从源节点尾部出、目标节点头部入，
   * 与自动布局的层级方向一致；同 rank 或缺失 rank 的边回退到几何启发式。
   */
  rankMap?: ComputedRef<ReadonlyMap<string, number>> | Ref<ReadonlyMap<string, number>>;
  /** rank 表对应的布局主轴方向（默认 TB，可传 ref / getter 以跟随布局切换） */
  layoutDirection?: MaybeRefOrGetter<LayoutDirection>;
}

export interface ConnectionRenderReturn {
  nodeMap: ComputedRef<Map<string, FlowNode>>;
  connectionRenderData: ComputedRef<
    Array<{ path: string; labelX: number; labelY: number; exitX: number; exitY: number }>
  >;
  branchFromNodes: ComputedRef<Set<string>>;
  diamondPointsMap: ComputedRef<Record<string, string>>;
}

export function gatewaySymbolPath(gw: GatewayType, w: number, h: number): string {
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 4;
  switch (gw) {
    case "and":
      return `M ${cx - r} ${cy} L ${cx + r} ${cy} M ${cx} ${cy - r} L ${cx} ${cy + r}`;
    case "or":
      return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx} ${cy + r} A ${r} ${r} 0 1 1 ${cx} ${cy - r}`;
    case "xor":
    default:
      return `M ${cx - r * 0.7} ${cy - r * 0.7} L ${cx + r * 0.7} ${cy + r * 0.7} M ${cx + r * 0.7} ${cy - r * 0.7} L ${cx - r * 0.7} ${cy + r * 0.7}`;
  }
}

export function useConnectionRender(
  displayNodes: ComputedRef<FlowNode[]>,
  displayConnections: ComputedRef<FlowConnection[]>,
  connectionsRef: ComputedRef<FlowConnection[]> | Ref<FlowConnection[]>,
  /** 连线来源：允许活引用（ref / getter）或数组快照 */
  propsConnections: MaybeRefOrGetter<FlowConnection[]>,
  options: ConnectionRenderOptions,
): ConnectionRenderReturn {
  /** Node map for connection lookups */
  const nodeMap = computed(() => {
    const map = new Map<string, FlowNode>();
    displayNodes.value.forEach((node) => map.set(node.id, node));
    return map;
  });

  /** Cached connection path & label data — branch-aware routing with configurable style */
  const connectionRenderData = computed(() => {
    let baseData: Array<{
      path: string;
      labelX: number;
      labelY: number;
      exitX: number;
      exitY: number;
    }>;

    // Use bezier route data when routing style is bezier (default)
    if (options.activeRoutingStyle.value === "bezier") {
      // Filter bezierRouteData to only include visible connections
      const visibleIds = new Set(displayConnections.value.map((c) => c.id));
      baseData = options.bezierRouteData.value.filter((_, i) => {
        const conn = connectionsRef.value[i];
        return conn ? visibleIds.has(conn.id) : false;
      });
    } else {
      // For orthogonal/straight, fall back to original L-shaped routing
      const outCount = new Map<string, number>();
      const outIdx = new Map<string, number>();
      for (const conn of displayConnections.value) {
        outCount.set(conn.from, (outCount.get(conn.from) || 0) + 1);
      }

      baseData = displayConnections.value.map((conn) => {
        const from = nodeMap.value.get(conn.from);
        const to = nodeMap.value.get(conn.to);
        if (!from || !to) return { path: "", labelX: 0, labelY: 0, exitX: 0, exitY: 0 };

        // `node.width || 120` 兜不住 `Infinity`（truthy）与负数：实测连线端点算成
        // `M 0 30` / `M -30 30`，而节点经 getNodeWidth 归一后仍按 120 宽绘制 —— 端点飞出节点。
        // 坐标同理：`from.x` 的 NaN 让整条路径变 `M NaN NaN`，浏览器丢弃后连线整体消失。
        const fromW = getNodeWidth(from);
        const fromH = getNodeHeight(from);
        const toW = getNodeWidth(to);
        const toH = getNodeHeight(to);
        const fromX = getNodeX(from);
        const fromY = getNodeY(from);
        const toX = getNodeX(to);
        const toY = getNodeY(to);

        const fromCx = fromX + fromW / 2;
        const fromCy = fromY + fromH / 2;
        const toCx = toX + toW / 2;
        const toCy = toY + toH / 2;

        const dx = toCx - fromCx;
        const dy = toCy - fromCy;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);

        const branchIdx = outIdx.get(conn.from) || 0;
        outIdx.set(conn.from, branchIdx + 1);

        const primaryHorizontal = absDx > absDy;
        const useHorizontal = branchIdx % 2 === 0 ? primaryHorizontal : !primaryHorizontal;

        // Rank-aware port selection（B2）：有分层 rank 信息时，首条分支严格跟随布局主轴，
        // 其余分支交替让位；同 rank / 缺 rank 的边回退到几何启发式（useHorizontal）。
        const rankMap = options.rankMap?.value;
        const layoutDir = toValue(options.layoutDirection) ?? "TB";
        const fromRank = rankMap?.get(conn.from);
        const toRank = rankMap?.get(conn.to);
        const rankHorizontal = layoutDir === "LR" || layoutDir === "RL";
        const useHorizontalFinal =
          rankMap && fromRank !== undefined && toRank !== undefined && fromRank !== toRank
            ? branchIdx % 2 === 0
              ? rankHorizontal
              : !rankHorizontal
            : useHorizontal;

        let exitX: number, exitY: number, entryX: number, entryY: number;
        let midX: number, midY: number;

        if (useHorizontalFinal) {
          exitX = dx >= 0 ? fromX + fromW : fromX;
          exitY = fromCy;
          entryX = dx >= 0 ? toX : toX + toW;
          entryY = toCy;
          midX = entryX;
          midY = exitY;
        } else {
          exitX = fromCx;
          exitY = dy >= 0 ? fromY + fromH : fromY;
          entryX = toCx;
          entryY = dy >= 0 ? toY : toY + toH;
          midX = exitX;
          midY = entryY;
        }

        // For straight connections
        if (options.activeRoutingStyle.value === "straight") {
          return {
            path: `M ${exitX} ${exitY} L ${entryX} ${entryY}`,
            labelX: (exitX + entryX) / 2,
            labelY: (exitY + entryY) / 2 - 10,
            exitX,
            exitY,
          };
        }

        // Manhattan: obstacle-avoiding orthogonal route via A*
        if (options.activeRoutingStyle.value === "manhattan") {
          const fromRect = { x: fromX, y: fromY, width: fromW, height: fromH };
          const toRect = { x: toX, y: toY, width: toW, height: toH };
          const obstacles: ManhattanObstacle[] = [];
          for (const other of nodeMap.value.values()) {
            if (other.id === conn.from || other.id === conn.to) continue;
            obstacles.push({
              // 障碍坐标同样归一：坏坐标让障碍框整块变 NaN，A* 判定「无碰撞」直接穿过去。
              x: getNodeX(other),
              y: getNodeY(other),
              width: getNodeWidth(other),
              height: getNodeHeight(other),
            });
          }
          const route = manhattanRoute(fromRect, toRect, obstacles, {
            gridSize: 10,
            obstaclePadding: 8,
          });
          if (route) {
            return {
              path: route.path,
              labelX: (exitX + entryX) / 2,
              labelY: (exitY + entryY) / 2 - 10,
              exitX,
              exitY,
            };
          }
          // Fall through to L-shape if routing fails
        }

        // Orthogonal (default L-shape)
        return {
          path: `M ${exitX} ${exitY} L ${midX} ${midY} L ${entryX} ${entryY}`,
          labelX: midX,
          labelY: midY - 10,
          exitX,
          exitY,
        };
      });
    }

    // Apply jumpover modifications
    const hasJumpover = displayConnections.value.some((c) => c.jumpover);
    if (!hasJumpover) {
      return baseData;
    }

    // Build segment data for jumpover detection
    const connectionSegments = displayConnections.value.map((conn, i) => ({
      connectionId: conn.id,
      segments: parsePathToSegments(baseData[i]?.path || ""),
      jumpover: conn.jumpover,
    }));

    // Detect crossings
    const crossingsMap = detectCrossings(connectionSegments);

    // Apply jumps to paths
    return baseData.map((data, i) => {
      const conn = displayConnections.value[i];
      if (!conn?.jumpover) return data;

      const crossings = crossingsMap.get(conn.id) || [];
      if (crossings.length === 0) return data;

      const connData = connectionSegments[i];
      if (!connData || connData.segments.length === 0) return data;

      const style = conn.jumpover === true ? "smooth" : conn.jumpover;
      const modifiedPath = addJumpsToPath(data.path, crossings, connData.segments, style, 8);

      return { ...data, path: modifiedPath };
    });
  });

  /** Nodes that have multiple outgoing connections — show branch markers */
  const branchFromNodes = computed(() => {
    const count = new Map<string, number>();
    for (const conn of toValue(propsConnections)) {
      count.set(conn.from, (count.get(conn.from) || 0) + 1);
    }
    return new Set([...count.entries()].filter(([, c]) => c > 1).map(([id]) => id));
  });

  /** Cached diamond / gateway node points map */
  const diamondPointsMap = computed(() => {
    const map: Record<string, string> = {};
    for (const node of displayNodes.value) {
      if (node.type === "diamond" || node.type === "gateway") {
        // 只拦脏值，不动默认尺寸：多边形的可视尺寸必须与 flow-node 的 NODE_DEFAULTS 一致。
        const fallback = node.type === "gateway" ? 60 : 80;
        const width = finiteOr(node.width, fallback);
        const height = finiteOr(node.height, fallback);
        map[node.id] =
          `${width / 2},0 ${width},${height / 2} ${width / 2},${height} 0,${height / 2}`;
      }
    }
    return map;
  });

  return {
    nodeMap,
    connectionRenderData,
    branchFromNodes,
    diamondPointsMap,
  };
}
