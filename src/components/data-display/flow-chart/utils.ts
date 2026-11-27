import type { FlowNode, FlowPort } from "./types";

/**
 * A 2D point used for routing calculations.
 */
export interface RoutePoint {
  x: number;
  y: number;
}

/**
 * Node bounds for routing calculations.
 * Used by bezier-route, orthogonal-route, and manhattan-router.
 */
export interface NodeBounds {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

/**
 * Compute the best exit/entry points between two nodes.
 * Used by bezier-route and orthogonal-route for path generation.
 */
export function computeExitEntry(
  from: NodeBounds,
  to: NodeBounds,
): { exit: RoutePoint; entry: RoutePoint; direction: "horizontal" | "vertical" } {
  const dx = to.cx - from.cx;
  const dy = to.cy - from.cy;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  const horizontal = absDx > absDy;

  let exit: RoutePoint;
  let entry: RoutePoint;

  if (horizontal) {
    exit = {
      x: dx >= 0 ? from.x + from.width : from.x,
      y: from.cy,
    };
    entry = {
      x: dx >= 0 ? to.x : to.x + to.width,
      y: to.cy,
    };
  } else {
    exit = {
      x: from.cx,
      y: dy >= 0 ? from.y + from.height : from.y,
    };
    entry = {
      x: to.cx,
      y: dy >= 0 ? to.y : to.y + to.height,
    };
  }

  return { exit, entry, direction: horizontal ? "horizontal" : "vertical" };
}

/**
 * Convert client (screen) coordinates to SVG user-space coordinates.
 * Returns null if the SVG element has no CTM.
 *
 * ⚠️ 根用户空间 ≠ 世界坐标：pan/zoom 是 `<svg>` 内层 `<g>` 的变换，不含在
 * `<svg>` 元素自身 CTM 里。渲染图数据的交互请用下方的 {@link clientToWorld}。
 */
export function clientToSvg(
  svgEl: SVGSVGElement,
  clientX: number,
  clientY: number,
): { x: number; y: number } | null {
  const ctm = svgEl.getScreenCTM();
  if (!ctm) return null;
  const svgPoint = svgEl.createSVGPoint();
  svgPoint.x = clientX;
  svgPoint.y = clientY;
  const result = svgPoint.matrixTransform(ctm.inverse());
  return { x: result.x, y: result.y };
}

/**
 * pan/zoom 变换参数：世界坐标（节点 x/y 所在空间）↔ SVG 根用户空间。
 * root = world * zoom + pan。
 * autoFit 模式下变换 `<g>` 不带 transform（viewBox 承担适配），必须传
 * {@link IDENTITY_TRANSFORM}，否则会把未生效的 pan/zoom 值代入换算。
 */
export interface WorldTransform {
  panX: number;
  panY: number;
  zoom: number;
}

export const IDENTITY_TRANSFORM: WorldTransform = { panX: 0, panY: 0, zoom: 1 };

/** SVG 根用户空间 → 世界坐标 */
export function svgRootToWorld(x: number, y: number, t: WorldTransform): RoutePoint {
  return { x: (x - t.panX) / t.zoom, y: (y - t.panY) / t.zoom };
}

/** 世界坐标 → SVG 根用户空间 */
export function worldToSvgRoot(x: number, y: number, t: WorldTransform): RoutePoint {
  return { x: x * t.zoom + t.panX, y: y * t.zoom + t.panY };
}

/**
 * client（视口）坐标 → 世界坐标。
 * 经 SVG 根 CTM（含 viewBox 映射）再扣除 pan/zoom；无 CTM 环境（如 happy-dom）
 * 回退 getBoundingClientRect 平移（视口 1:1 假设），保证两条路径行为一致可测。
 */
export function clientToWorld(
  svgEl: SVGSVGElement,
  clientX: number,
  clientY: number,
  t: WorldTransform,
): RoutePoint {
  const root = clientToSvg(svgEl, clientX, clientY);
  if (root) return svgRootToWorld(root.x, root.y, t);
  const rect = svgEl.getBoundingClientRect();
  return svgRootToWorld(clientX - rect.left, clientY - rect.top, t);
}

/**
 * 世界坐标 → client（视口）坐标：供 fixed 定位的 HTML overlay（内联编辑框）使用。
 * 与 {@link clientToWorld} 互逆（含 rect 回退）。
 */
export function worldToClient(
  svgEl: SVGSVGElement,
  worldX: number,
  worldY: number,
  t: WorldTransform,
): RoutePoint {
  const root = worldToSvgRoot(worldX, worldY, t);
  const ctm = svgEl.getScreenCTM();
  if (ctm) {
    const svgPoint = svgEl.createSVGPoint();
    svgPoint.x = root.x;
    svgPoint.y = root.y;
    const result = svgPoint.matrixTransform(ctm);
    return { x: result.x, y: result.y };
  }
  const rect = svgEl.getBoundingClientRect();
  return { x: root.x + rect.left, y: root.y + rect.top };
}

/** Ease-out cubic: decelerating to zero velocity */
function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Animate multiple numeric properties from start to target values.
 * Uses requestAnimationFrame with ease-out cubic easing.
 *
 * @param targets - Record of property names to { start, target, set } mappings
 * @param duration - Animation duration in ms (default 300)
 * @returns A cancel function
 */
export function animatedTransition(
  targets: Record<string, { start: number; target: number; set: (v: number) => void }>,
  duration = 300,
): () => void {
  const startTime = performance.now();
  let cancelled = false;
  let rafId = 0;

  function animate(now: number) {
    if (cancelled) return;
    const elapsed = now - startTime;
    const t = Math.min(elapsed / duration, 1);
    const ease = easeOutCubic(t);
    for (const { start, target, set } of Object.values(targets)) {
      set(start + (target - start) * ease);
    }
    if (t < 1) {
      rafId = requestAnimationFrame(animate);
    }
  }

  rafId = requestAnimationFrame(animate);

  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
  };
}

/**
 * Get the container dimensions of an SVG element's parent.
 * Returns null if unavailable.
 */
export function getContainerSize(svgEl: SVGSVGElement): { width: number; height: number } | null {
  const container = svgEl.parentElement;
  if (!container) return null;
  const width = container.clientWidth;
  const height = container.clientHeight;
  if (width === 0 || height === 0) return null;
  return { width, height };
}

/**
 * Compute target zoom and pan to fit a bounding box within a container.
 * Returns null if the bbox or container is invalid.
 */
export function computeFitToView(
  bbox: { x: number; y: number; width: number; height: number },
  containerSize: { width: number; height: number },
  maxZoom: number,
  pad: number,
): { zoom: number; panX: number; panY: number } | null {
  const { width: cw, height: ch } = containerSize;
  if (cw === 0 || ch === 0 || bbox.width === 0 || bbox.height === 0) return null;
  const scaleX = (cw - pad * 2) / bbox.width;
  const scaleY = (ch - pad * 2) / bbox.height;
  const zoom = Math.min(scaleX, scaleY, maxZoom);
  const panX = (cw - bbox.width * zoom) / 2 - bbox.x * zoom;
  const panY = (ch - bbox.height * zoom) / 2 - bbox.y * zoom;
  return { zoom, panX, panY };
}

/** Default node dimensions by type */
const DEFAULTS: Record<string, { width: number; height: number }> = {
  rect: { width: 120, height: 60 },
  diamond: { width: 100, height: 40 },
  circle: { width: 60, height: 60 },
  terminal: { width: 120, height: 60 },
  gateway: { width: 60, height: 60 },
};

const FALLBACK = { width: 120, height: 60 };

/**
 * ⚠️ `node.width` / `node.height` / `node.radius` 来自消费者的 `nodes` 数据，类型是 `number`
 * —— `NaN` / `Infinity` / 负数都合法，`??` 与 `||` 都兜不住（前者放行 `NaN`，后者放行
 * `Infinity` 与负数）。实测 `width: NaN` ⇒ 节点 `rect width="NaN"`、连线端点全 `NaN`，
 * **节点与连线一起消失**且无报错。归一为「有限正数」，非法值回落类型默认值。
 * 这个 helper 是 27 处几何计算的唯一入口（连线端点、缩略图、布局、交互命中区）。
 */
export function finiteOr(raw: number | undefined, fallback: number): number {
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : fallback;
}

/**
 * 坐标归一：`x` / `y` 的合法域是**任意有限数**，负坐标完全合法（原点左上方的节点）——
 * 因此不能复用 `finiteOr` 的 `> 0` 判据，否则所有负坐标节点会被拽回默认位置。
 *
 * ⚠️ `node.x` / `node.y` 在类型上是必填 `number`，但 `NaN` / `±Infinity` 同样是合法
 * `number`，`vue-tsc` 与 prop 门禁全部放行。后果比尺寸坏值更重：`computeBoundingBox`
 * 用 `Math.min/max` 聚合，`Math.min(0, NaN)` 原样返回 `NaN` ⇒ **整个包围盒失效**
 * ⇒ 自动适配 / 缩略图 / 导出 viewBox 全为 `NaN`，整张图消失；单节点渲染则拼出
 * `transform="translate(NaN, 20)"`，浏览器丢弃整条声明、节点静默落回 (0, 0)。
 */
export function finiteCoord(raw: number | undefined, fallback: number): number {
  return typeof raw === "number" && Number.isFinite(raw) ? raw : fallback;
}

export function getNodeX(node: FlowNode): number {
  return finiteCoord(node.x, 0);
}

export function getNodeY(node: FlowNode): number {
  return finiteCoord(node.y, 0);
}

export function getNodeWidth(node: FlowNode): number {
  if (node.type === "circle") {
    return finiteOr(node.radius, 30) * 2;
  }
  const defaults = DEFAULTS[node.type ?? "rect"] ?? FALLBACK;
  return finiteOr(node.width, defaults.width);
}

export function getNodeHeight(node: FlowNode): number {
  if (node.type === "circle") {
    return finiteOr(node.radius, 30) * 2;
  }
  const defaults = DEFAULTS[node.type ?? "rect"] ?? FALLBACK;
  return finiteOr(node.height, defaults.height);
}

/**
 * Get node bounds as a NodeBounds object with center coordinates.
 * Used by bezier-route, orthogonal-route, and manhattan-router.
 */
export function getNodeBounds(node: FlowNode): NodeBounds {
  const w = getNodeWidth(node);
  const h = getNodeHeight(node);
  const x = getNodeX(node);
  const y = getNodeY(node);

  return {
    id: node.id,
    x,
    y,
    width: w,
    height: h,
    cx: x + w / 2,
    cy: y + h / 2,
  };
}

/**
 * Get center point of a node.
 */
export function getNodeCenter(node: FlowNode) {
  return {
    x: getNodeX(node) + getNodeWidth(node) / 2,
    y: getNodeY(node) + getNodeHeight(node) / 2,
  };
}

/**
 * Compute the bounding box of a set of nodes.
 * Shared by flow-chart.vue, use-export.ts, and use-minimap.ts.
 * Returns null when the node list is empty.
 */
export function computeBoundingBox(
  nodes: FlowNode[],
  padding = 0,
): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
} | null {
  if (nodes.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const node of nodes) {
    const w = getNodeWidth(node);
    const h = getNodeHeight(node);
    const x = getNodeX(node);
    const y = getNodeY(node);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  }

  return {
    minX: minX - padding,
    minY: minY - padding,
    maxX: maxX + padding,
    maxY: maxY + padding,
    width: maxX - minX + padding * 2,
    height: maxY - minY + padding * 2,
  };
}

/**
 * Layout-specific node dimensions with configurable fallback.
 * Used by use-layout.ts where default size comes from LayoutConfig.
 *
 * ⚠️ 这里是**唯一**没有走 `finiteOr` 的几何入口，后果是「布局预留的空间 ≠ 实际画出的空间」：
 * `width: 0` 让布局把该节点按 0 宽排（与相邻节点重叠），渲染层却按 `getNodeWidth` 画 120；
 * `width: NaN` / `Infinity` 更会经 `offset` 累加器污染**同层后续所有节点**的坐标。
 * 三者都不报错、不留警告 —— `vue-tsc` 认为 `number` 合法，`check-prop-drift` 只比 prop 名。
 */
export function getLayoutNodeDimensions(
  node: FlowNode,
  fallbackWidth: number,
  fallbackHeight: number,
): { width: number; height: number } {
  if (node.type === "circle") {
    const r = finiteOr(node.radius, 30);
    return { width: r * 2, height: r * 2 };
  }
  return {
    width: finiteOr(node.width, fallbackWidth),
    height: finiteOr(node.height, fallbackHeight),
  };
}

/**
 * Get port position on a node by port ID.
 * Returns the absolute {x, y} coordinates of the port.
 */
export function getPortPosition(node: FlowNode, portId: string): RoutePoint | null {
  const resolved = resolveNodePorts(node);
  const port = resolved.find((p) => p.id === portId);
  if (!port) return null;

  const w = getNodeWidth(node);
  const h = getNodeHeight(node);

  return computePortAbsolutePosition(node, port, w, h);
}

/**
 * Compute the absolute {x, y} position of a port on a node.
 * Accounts for multiple ports on the same side via index-based offset.
 */
export function computePortAbsolutePosition(
  node: FlowNode,
  port: FlowPort,
  nodeWidth: number,
  nodeHeight: number,
): RoutePoint {
  const allPorts = resolveNodePorts(node);
  const samePosition = allPorts.filter((p) => p.position === port.position);
  const index = samePosition.indexOf(port);
  const count = samePosition.length;
  const spacing = 20;

  // Center offset for multiple ports on one side
  const totalSpan = (count - 1) * spacing;
  const startOffset = -totalSpan / 2;

  const x = getNodeX(node);
  const y = getNodeY(node);

  switch (port.position) {
    case "top":
      return {
        x: x + nodeWidth / 2 + startOffset + index * spacing,
        y,
      };
    case "right":
      return {
        x: x + nodeWidth,
        y: y + nodeHeight / 2 + startOffset + index * spacing,
      };
    case "bottom":
      return {
        x: x + nodeWidth / 2 + startOffset + index * spacing,
        y: y + nodeHeight,
      };
    case "left":
      return {
        x,
        y: y + nodeHeight / 2 + startOffset + index * spacing,
      };
    default:
      return { x: x + nodeWidth / 2, y: y + nodeHeight / 2 };
  }
}

/**
 * Resolve all ports for a node — merges manual `ports` with auto-generated
 * ports from `portGroups`. Group-generated ports get IDs like `group-{groupId}-{index}`.
 */
export function resolveNodePorts(node: FlowNode): FlowPort[] {
  const result: FlowPort[] = [];

  // Add manual ports
  if (node.ports) {
    result.push(...node.ports);
  }

  // Generate ports from groups
  if (node.portGroups) {
    for (const group of node.portGroups) {
      // `count` 的类型是 `number`，`0` / 负数 / `NaN` / 小数全部合法；而循环边界
      // 直接吃它们 —— `count: 0` 生成**零个端口**（`getClosestPort` 恒 `null`，
      // 该节点再也无法从已配置端口接线，而属性面板的输入框显示 0），`NaN`
      // 同样一个都不生成，负数同理。清空 `<input type="number">` 时 `.value`
      // 是空串 → `Number("")` 是 0，这是最常见的一条入口。
      // 归一到「≥1 的整数」，回落到默认 2（与新增分组时的初值一致）。
      const raw = group.count ?? 2;
      const count = Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 2;
      const prefix = group.labelPrefix ?? group.id;
      for (let i = 0; i < count; i++) {
        result.push({
          id: `group-${group.id}-${i}`,
          position: group.position,
          label: count > 1 ? `${prefix}${i + 1}` : prefix,
          visible: true,
          shape: group.shape ?? "circle",
          group: group.id,
          maxConnections: group.maxConnections,
          canSource: group.canSource ?? true,
          canTarget: group.canTarget ?? true,
        });
      }
    }
  }

  return result;
}

/**
 * Get the closest port to a target point among a node's resolved ports.
 * Returns the port and its absolute position, or null if no ports exist.
 */
export function getClosestPort(
  node: FlowNode,
  targetX: number,
  targetY: number,
  filter?: { canSource?: boolean; canTarget?: boolean },
): { port: FlowPort; x: number; y: number } | null {
  const ports = resolveNodePorts(node);
  const w = getNodeWidth(node);
  const h = getNodeHeight(node);

  let best: { port: FlowPort; x: number; y: number; dist: number } | null = null;

  for (const port of ports) {
    if (port.visible === false) continue;
    if (filter?.canSource && port.canSource === false) continue;
    if (filter?.canTarget && port.canTarget === false) continue;

    const pos = computePortAbsolutePosition(node, port, w, h);
    const dx = pos.x - targetX;
    const dy = pos.y - targetY;
    const dist = dx * dx + dy * dy;

    if (!best || dist < best.dist) {
      best = { port, x: pos.x, y: pos.y, dist };
    }
  }

  if (!best) return null;
  return { port: best.port, x: best.x, y: best.y };
}

/**
 * Check if two ports can be connected based on their rules.
 * Returns true if the connection is allowed.
 */
export function canPortsConnect(
  sourceNode: FlowNode,
  sourcePortId: string,
  targetNode: FlowNode,
  targetPortId: string,
  existingConnections: { from: string; fromPort?: string; to: string; toPort?: string }[],
): boolean {
  // Self-connection not allowed
  if (sourceNode.id === targetNode.id) return false;

  // Get port definitions
  const sourcePorts = resolveNodePorts(sourceNode);
  const targetPorts = resolveNodePorts(targetNode);
  const sourcePort = sourcePorts.find((p) => p.id === sourcePortId);
  const targetPort = targetPorts.find((p) => p.id === targetPortId);

  if (!sourcePort || !targetPort) return false;

  // Check source/target compatibility
  if (sourcePort.canSource === false) return false;
  if (targetPort.canTarget === false) return false;

  // Check max connections on source port
  if (sourcePort.maxConnections && sourcePort.maxConnections > 0) {
    const sourceCount = existingConnections.filter(
      (c) => c.from === sourceNode.id && c.fromPort === sourcePortId,
    ).length;
    if (sourceCount >= sourcePort.maxConnections) return false;
  }

  // Check max connections on target port
  if (targetPort.maxConnections && targetPort.maxConnections > 0) {
    const targetCount = existingConnections.filter(
      (c) => c.to === targetNode.id && c.toPort === targetPortId,
    ).length;
    if (targetCount >= targetPort.maxConnections) return false;
  }

  // Check group-level max connections
  if (sourcePort.group) {
    const group = sourceNode.portGroups?.find((g) => g.id === sourcePort.group);
    if (group?.maxConnections && group.maxConnections > 0) {
      const groupPorts = sourcePorts.filter((p) => p.group === sourcePort.group);
      const groupPortIds = new Set(groupPorts.map((p) => p.id));
      const groupCount = existingConnections.filter(
        (c) => c.from === sourceNode.id && c.fromPort && groupPortIds.has(c.fromPort),
      ).length;
      if (groupCount >= group.maxConnections) return false;
    }
  }

  if (targetPort.group) {
    const group = targetNode.portGroups?.find((g) => g.id === targetPort.group);
    if (group?.maxConnections && group.maxConnections > 0) {
      const groupPorts = targetPorts.filter((p) => p.group === targetPort.group);
      const groupPortIds = new Set(groupPorts.map((p) => p.id));
      const groupCount = existingConnections.filter(
        (c) => c.to === targetNode.id && c.toPort && groupPortIds.has(c.toPort),
      ).length;
      if (groupCount >= group.maxConnections) return false;
    }
  }

  // Prevent duplicate connections between same port pair
  const duplicate = existingConnections.some(
    (c) =>
      c.from === sourceNode.id &&
      c.fromPort === sourcePortId &&
      c.to === targetNode.id &&
      c.toPort === targetPortId,
  );
  if (duplicate) return false;

  return true;
}
