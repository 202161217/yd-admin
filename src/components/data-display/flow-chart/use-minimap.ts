import { computed, toValue, type MaybeRefOrGetter, type Ref } from "vue";
import type { FlowNode, FlowConnection, MinimapConfig } from "./types";
import {
  getNodeWidth,
  getNodeHeight,
  getNodeX,
  getNodeY,
  finiteOr,
  computeBoundingBox,
} from "./utils";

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
    // `withDefaults` 只兜 `undefined`：消费者显式传 `:minimap-config="null"` 时
    // `toValue(config)` 返回 `null`，解构直接抛 `Cannot read properties of null` ——
    // 缩略图（进而整个 flow-chart）挂载即崩。`null` 按「全部取默认值」处理。
    const raw = toValue(config);
    const source = raw && typeof raw === "object" ? raw : {};
    const {
      width: rawWidth = 120,
      height: rawHeight = 90,
      // 以 var() 字符串作默认值：结果渲染进组件 DOM 内的 SVG，运行时可随主题解析
      viewportColor = "var(--yd-flow-chart-primary-light, rgba(59, 130, 246, 0.12))",
      nodeColor = "var(--yd-flow-chart-primary, #3b82f6)",
      draggable = true,
    } = source;
    // 尺寸同时进 `scale` 的除法与 SVG 宽高属性：解构默认值只兜 `undefined`，
    // `NaN` 让 `scale` 与所有缩略图坐标变 NaN（方块/连线被整条丢弃、缩略图空白）、
    // `0` 让 `scale` 归零、负值让缩略图镜像。归一后 `scale` 的分子恒为有限正数。
    return {
      width: finiteOr(rawWidth, 120),
      height: finiteOr(rawHeight, 90),
      viewportColor,
      nodeColor,
      draggable,
    };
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
      // 坐标与尺寸同源归一：缩略图里的方块位置若为 NaN，SVG `x`/`y` 属性被丢弃
      // ⇒ 该节点在缩略图上落回左上角，与画布里的实际位置完全不符。
      const pos = toMinimapCoords(getNodeX(node), getNodeY(node));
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
        radius: node.radius ? finiteOr(node.radius, 30) * s : undefined,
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

      // `getNodeWidth` / `getNodeHeight` 的 circle 分支本就是 `finiteOr(radius, 30) * 2`，
      // 手写一遍相同的三目只会让 `radius: Infinity` 从 `||` 漏过去。
      const fromW = getNodeWidth(from);
      const fromH = getNodeHeight(from);
      const toW = getNodeWidth(to);
      const toH = getNodeHeight(to);

      // `from.width || 120` 兜不住 `Infinity`，而中心点用裸 `from.x` 则在坏坐标下变 NaN
      // ⇒ 连线路径 `M NaN NaN L …` 被整条丢弃，缩略图上只剩下孤立方块。
      const fromCenter = toMinimapCoords(getNodeX(from) + fromW / 2, getNodeY(from) + fromH / 2);
      const toCenter = toMinimapCoords(getNodeX(to) + toW / 2, getNodeY(to) + toH / 2);

      return {
        path: `M ${fromCenter.x} ${fromCenter.y} L ${toCenter.x} ${toCenter.y}`,
        color: conn.color || "var(--yd-flow-chart-border, #d9d9d9)",
      };
    });
  });

  /**
   * 视口缩放归一。
   *
   * `zoom` 在本模块里只作除数与乘数（`containerWidth / zoom`、`worldX * zoom`）。
   * `0` 让视口世界宽度变 `Infinity`、点击平移结果变 `Infinity`；`NaN` 让视口矩形与
   * 拖拽结果全为 `NaN`；`Infinity` 让视口矩形塌成 0×0（框不可见、点击平移原地不动）。
   * 三者都属「计算语境」的坏值 ⇒ 回落 1。`flow-chart.vue` 的 zoom setter 已夹紧
   * 有限正数，这里覆盖的是直接使用本 composable 的消费者。
   */
  function safeZoom(): number {
    const raw = viewport.value.zoom;
    return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : 1;
  }

  /**
   * Compute viewport rectangle in minimap coordinates
   */
  const minimapViewport = computed<MinimapViewport>(() => {
    const { panX, panY, containerWidth, containerHeight, autoFit, contentBBox } = viewport.value;
    const zoom = safeZoom();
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
    const zoom = safeZoom();
    const { containerWidth, containerHeight } = viewport.value;

    // Convert click to world coordinates
    const worldX = (clickX - offset.value.x) / s + minX;
    const worldY = (clickY - offset.value.y) / s + minY;

    // Calculate new pan to center on clicked point
    const newPanX = -(worldX * zoom - containerWidth / 2);
    const newPanY = -(worldY * zoom - containerHeight / 2);

    return { panX: newPanX, panY: newPanY };
  }

  /**
   * 拖拽基准。
   *
   * 组件在拖拽过程中会持续写回 `viewport.panX/panY`，而传进来的
   * `startClickX/Y` 始终是**拖拽起点**的坐标 —— 若每次都用当前 pan 加上
   * 「相对起点的总位移」，位移会被逐帧重复累加（实测 10/20/30px 拖动
   * 产出 3/9/18 倍位移，手感严重超灵敏）。
   *
   * 基准必须在一次手势内固定。判据用「起点坐标是否变化」：同一手势内起点
   * 恒定 ⇒ 只锚定一次；新一次拖拽换了起点 ⇒ 自动重新锚定，无需组件配对调用。
   */
  let dragBase: { startX: number; startY: number; panX: number; panY: number } | null = null;

  /**
   * Begin a drag gesture (call on mousedown).
   * 不调用也可以：`handleMinimapDrag` 会在首次调用 / 起点变化时自动锚定。
   */
  function beginMinimapDrag(startX?: number, startY?: number): void {
    dragBase = {
      startX: startX ?? Number.NaN,
      startY: startY ?? Number.NaN,
      panX: viewport.value.panX,
      panY: viewport.value.panY,
    };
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
    const zoom = safeZoom();

    if (
      !dragBase ||
      !Object.is(dragBase.startX, startClickX) ||
      !Object.is(dragBase.startY, startClickY)
    ) {
      beginMinimapDrag(startClickX, startClickY);
    }
    const base = dragBase!;

    // Convert delta to world coordinates
    const worldDeltaX = (currentClickX - startClickX) / s;
    const worldDeltaY = (currentClickY - startClickY) / s;

    return {
      panX: base.panX + worldDeltaX * zoom,
      panY: base.panY + worldDeltaY * zoom,
    };
  }

  /** End the drag gesture so the next one re-anchors on a fresh pan basis */
  function endMinimapDrag(): void {
    dragBase = null;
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
    beginMinimapDrag,
    endMinimapDrag,
    config: computed(() => resolvedConfig()),
  };
}
