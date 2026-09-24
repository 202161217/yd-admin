import { computed, toValue, type MaybeRefOrGetter, type Ref } from "vue";
import type { FlowNode, FlowConnection, MinimapConfig } from "./types";
import { getNodeWidth, getNodeHeight, computeBoundingBox } from "./utils";

interface MinimapViewport {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface MinimapNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  borderColor?: string;
  type?: string;
  radius?: number;
  label?: string;
}

export interface MinimapResult {
  /** Scaled nodes for minimap rendering */
  nodes: MinimapNode[];
  /** Connection paths in minimap coordinates */
  connections: Array<{ path: string; color: string }>;
  /** Viewport rectangle in minimap coordinates */
  viewport: MinimapViewport;
  /** Scale factor applied */
  scale: number;
  /** Offset to center content */
  offsetX: number;
  offsetY: number;
}

/**
 * Minimap composable for flow charts.
 * Renders a scaled-down overview with viewport indicator.
 *
 * @param nodes - Ref to the node array
 * @param connections - Ref to the connection array
 * @param viewport - Current viewport state (panX, panY, zoom, containerWidth, containerHeight)
 * @param config - Minimap configuration
 */
export function useMinimap(
  nodes: Ref<FlowNode[]>,
  connections: Ref<FlowConnection[]>,
  viewport: Ref<{
    panX: number;
    panY: number;
    zoom: number;
    containerWidth: number;
    containerHeight: number;
    autoFit?: boolean;
    contentBBox?: { x: number; y: number; width: number; height: number };
  }>,
  config: MaybeRefOrGetter<MinimapConfig> = {},
) {
  /** 每次读取而非启动时解构：minimapConfig prop 变更需即时改变尺寸/配色/拖拽开关 */
  function resolvedConfig(): Required<MinimapConfig> {
    const {
      width = 120,
      height = 90,
      // 以 var() 字符串作默认值：结果渲染进组件 DOM 内的 SVG，运行时可随主题解析
      viewportColor = "var(--yd-flow-chart-primary-light, rgba(59, 130, 246, 0.12))",
      nodeColor = "var(--yd-flow-chart-primary, #3b82f6)",
      draggable = true,
    } = toValue(config);
    return { width, height, viewportColor, nodeColor, draggable };
  }

  /**
   * Compute bounding box of all nodes (uses shared computeBoundingBox)
   */
  const contentBounds = computed(() => {
    const bb = computeBoundingBox(nodes.value, 20);
    if (!bb) return { minX: 0, minY: 0, maxX: 800, maxY: 600, width: 800, height: 600 };
    return bb;
  });

  /**
   * Compute scale factor to fit content in minimap
   */
  const scale = computed(() => {
    const { width: cw, height: ch } = contentBounds.value;
    if (cw === 0 || ch === 0) return 1;

    const { width, height } = resolvedConfig();
    const scaleX = width / cw;
    const scaleY = height / ch;
    return Math.min(scaleX, scaleY);
  });

  /**
   * Compute offset to center content
   */
  const offset = computed(() => {
    const { width: cw, height: ch } = contentBounds.value;
    const { width, height } = resolvedConfig();
    const s = scale.value;

    const scaledWidth = cw * s;
    const scaledHeight = ch * s;

    return {
      x: (width - scaledWidth) / 2,
      y: (height - scaledHeight) / 2,
    };
  });

  /**
   * Transform node coordinates to minimap coordinates
   */
  function toMinimapCoords(x: number, y: number): { x: number; y: number } {
    const { minX, minY } = contentBounds.value;
    const s = scale.value;
    const o = offset.value;

    return {
      x: (x - minX) * s + o.x,
      y: (y - minY) * s + o.y,
    };
  }

  /**
   * Pre-computed node map for connection lookups.
   * Shared across minimapNodes and minimapConnections to avoid recreation.
   */
  const nodeMap = computed(() => {
    const map = new Map<string, FlowNode>();
    for (const node of nodes.value) {
      map.set(node.id, node);
    }
    return map;
  });

  /**
   * Compute scaled nodes for minimap
   */
  const minimapNodes = computed<MinimapNode[]>(() => {
    const s = scale.value;
    const { nodeColor } = resolvedConfig();

    return nodes.value.map((node) => {
      const pos = toMinimapCoords(node.x, node.y);
      const w = getNodeWidth(node);
      const h = getNodeHeight(node);

      return {
        id: node.id,
        x: pos.x,
        y: pos.y,
        width: Math.max(w * s, 4),
        height: Math.max(h * s, 3),
        color: node.color || nodeColor,
        borderColor: node.borderColor,
        type: node.type,
        radius: node.radius ? node.radius * s : undefined,
        label: node.label,
      };
    });
  });

  /**
   * Compute scaled connection paths for minimap
   */
  const minimapConnections = computed(() => {
    return connections.value.map((conn) => {
      const from = nodeMap.value.get(conn.from);
      const to = nodeMap.value.get(conn.to);

      if (!from || !to) {
        return { path: "", color: "var(--yd-flow-chart-border, #d9d9d9)" };
      }

      const fromW = from.type === "circle" ? (from.radius || 30) * 2 : from.width || 120;
      const fromH = from.type === "circle" ? (from.radius || 30) * 2 : from.height || 60;
      const toW = to.type === "circle" ? (to.radius || 30) * 2 : to.width || 120;
      const toH = to.type === "circle" ? (to.radius || 30) * 2 : to.height || 60;

      const fromCenter = toMinimapCoords(from.x + fromW / 2, from.y + fromH / 2);
      const toCenter = toMinimapCoords(to.x + toW / 2, to.y + toH / 2);

      return {
        path: `M ${fromCenter.x} ${fromCenter.y} L ${toCenter.x} ${toCenter.y}`,
        color: conn.color || "var(--yd-flow-chart-border, #d9d9d9)",
      };
    });
  });

  /**
   * Compute viewport rectangle in minimap coordinates
   */
  const minimapViewport = computed<MinimapViewport>(() => {
    const { panX, panY, zoom, containerWidth, containerHeight, autoFit, contentBBox } =
      viewport.value;
    const { minX, minY } = contentBounds.value;
    const s = scale.value;
    const o = offset.value;

    // In autoFit mode, the SVG viewBox shows the entire content — viewport covers all
    if (autoFit && contentBBox) {
      const worldX = contentBBox.x;
      const worldY = contentBBox.y;
      const worldWidth = contentBBox.width;
      const worldHeight = contentBBox.height;

      const mapX = (worldX - minX) * s + o.x;
      const mapY = (worldY - minY) * s + o.y;
      const mapWidth = worldWidth * s;
      const mapHeight = worldHeight * s;

      return { x: mapX, y: mapY, width: mapWidth, height: mapHeight };
    }

    // Convert viewport coordinates to world coordinates
    const worldX = -panX / zoom;
    const worldY = -panY / zoom;
    const worldWidth = containerWidth / zoom;
    const worldHeight = containerHeight / zoom;

    // Convert to minimap coordinates
    const mapX = (worldX - minX) * s + o.x;
    const mapY = (worldY - minY) * s + o.y;
    const mapWidth = worldWidth * s;
    const mapHeight = worldHeight * s;

    return {
      x: mapX,
      y: mapY,
      width: mapWidth,
      height: mapHeight,
    };
  });

  /**
   * Full minimap result
   */
  const minimapResult = computed<MinimapResult>(() => ({
    nodes: minimapNodes.value,
    connections: minimapConnections.value,
    viewport: minimapViewport.value,
    scale: scale.value,
    offsetX: offset.value.x,
    offsetY: offset.value.y,
  }));

  /**
   * Handle click on minimap to pan the viewport
   * Returns the new panX/panY values
   */
  function handleMinimapClick(clickX: number, clickY: number): { panX: number; panY: number } {
    const { minX, minY } = contentBounds.value;
    const s = scale.value;
    const { zoom, containerWidth, containerHeight } = viewport.value;

    // Convert click to world coordinates
    const worldX = (clickX - offset.value.x) / s + minX;
    const worldY = (clickY - offset.value.y) / s + minY;

    // Calculate new pan to center on clicked point
    const newPanX = -(worldX * zoom - containerWidth / 2);
    const newPanY = -(worldY * zoom - containerHeight / 2);

    return { panX: newPanX, panY: newPanY };
  }

  /**
   * Handle drag on minimap viewport
   */
  function handleMinimapDrag(
    startClickX: number,
    startClickY: number,
    currentClickX: number,
    currentClickY: number,
  ): { panX: number; panY: number } {
    const s = scale.value;
    const { zoom } = viewport.value;

    // Convert delta to world coordinates
    const worldDeltaX = (currentClickX - startClickX) / s;
    const worldDeltaY = (currentClickY - startClickY) / s;

    return {
      panX: viewport.value.panX + worldDeltaX * zoom,
      panY: viewport.value.panY + worldDeltaY * zoom,
    };
  }

  return {
    minimapResult,
    minimapNodes,
    minimapConnections,
    minimapViewport,
    contentBounds,
    scale,
    offset,
    toMinimapCoords,
    handleMinimapClick,
    handleMinimapDrag,
    config: computed(() => resolvedConfig()),
  };
}
