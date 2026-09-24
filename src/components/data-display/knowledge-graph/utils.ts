import type { KgEntity, KgPoint, KgPositions } from "./types";

/**
 * 视口与几何工具（纯函数，不依赖 Vue）
 *
 * clientToWorld / worldToClient 复用了 flow-chart 的坐标换算思路，
 * 并保留 happy-dom 回退分支（测试环境下 getScreenCTM 返回 null）。
 */

export interface WorldTransform {
  x: number;
  y: number;
  scale: number;
}

export const IDENTITY_TRANSFORM: WorldTransform = { x: 0, y: 0, scale: 1 };

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** 屏幕坐标 → 世界坐标 */
export function clientToWorld(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
  transform: WorldTransform,
): KgPoint {
  const ctm = svg.getScreenCTM();
  let svgX = clientX;
  let svgY = clientY;

  if (ctm) {
    // ctm 将 svg 用户坐标映射到屏幕坐标
    svgX = (clientX - ctm.e) / ctm.a;
    svgY = (clientY - ctm.f) / ctm.d;
  } else {
    // happy-dom / 无 DOM 回退：getBoundingClientRect 返回全 0
    const rect = svg.getBoundingClientRect();
    svgX = clientX - (rect.left || 0);
    svgY = clientY - (rect.top || 0);
  }

  return {
    x: (svgX - transform.x) / transform.scale,
    y: (svgY - transform.y) / transform.scale,
  };
}

/** 世界坐标 → 屏幕坐标 */
export function worldToClient(
  svg: SVGSVGElement,
  worldX: number,
  worldY: number,
  transform: WorldTransform,
): KgPoint {
  return {
    x: worldX * transform.scale + transform.x,
    y: worldY * transform.scale + transform.y,
  };
}

/** 计算所有实体在给定坐标下的包围盒（仅含存在坐标的实体） */
export function computeBoundingBox(
  entities: KgEntity[],
  positions: KgPositions,
  size = 0,
): BoundingBox | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let counted = 0;

  for (const e of entities) {
    const p = positions[e.id];
    if (!p) continue;
    const r = (e.properties?.__radius as number | undefined) ?? size / 2;
    minX = Math.min(minX, p.x - r);
    minY = Math.min(minY, p.y - r);
    maxX = Math.max(maxX, p.x + r);
    maxY = Math.max(maxY, p.y + r);
    counted++;
  }

  if (counted === 0) return null;
  return { minX, minY, maxX, maxY };
}

/**
 * 计算把包围盒适配到视口内的变换
 * @param padding 视口内边距（像素，世界坐标空间）
 */
export function computeFitToView(
  box: BoundingBox | null,
  viewWidth: number,
  viewHeight: number,
  padding = 40,
): WorldTransform {
  if (!box || viewWidth <= 0 || viewHeight <= 0) {
    return { ...IDENTITY_TRANSFORM };
  }

  const contentWidth = Math.max(box.maxX - box.minX, 1);
  const contentHeight = Math.max(box.maxY - box.minY, 1);

  const scale = Math.min(
    (viewWidth - padding * 2) / contentWidth,
    (viewHeight - padding * 2) / contentHeight,
    4, // 上限，避免极少节点被放大到失真
  );

  // 内容中心映射到视口中心
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;

  return {
    scale,
    x: viewWidth / 2 - cx * scale,
    y: viewHeight / 2 - cy * scale,
  };
}

/**
 * 圈选命中检测（纯函数）：返回矩形范围内的实体 id。
 *
 * 判定规则：实体圆心落在矩形内即算命中（矩形可反向拖拽，内部自动归一化）。
 * marquee 使用世界坐标，因此调用方需先经 clientToWorld 换算。
 */
export function entitiesInRect(
  ids: string[],
  positions: KgPositions,
  rect: { x0: number; y0: number; x1: number; y1: number },
  radii?: Map<string, number>,
): string[] {
  const minX = Math.min(rect.x0, rect.x1);
  const maxX = Math.max(rect.x0, rect.x1);
  const minY = Math.min(rect.y0, rect.y1);
  const maxY = Math.max(rect.y0, rect.y1);

  const hit: string[] = [];
  for (const id of ids) {
    const p = positions[id];
    if (!p) continue;
    // 含半径的 AABB 相交判定：部分进入矩形（圆心在外）的节点也能被选中。
    const r = radii?.get(id) ?? 0;
    if (p.x + r >= minX && p.x - r <= maxX && p.y + r >= minY && p.y - r <= maxY) {
      hit.push(id);
    }
  }
  return hit;
}

/** 实体包围盒（基于半径），用于搜索查询与命中检测 */
export function getEntityBounds(
  entity: KgEntity,
  position: KgPoint,
  size: number,
): { x: number; y: number; width: number; height: number } {
  const r = size / 2;
  return {
    x: position.x - r,
    y: position.y - r,
    width: size,
    height: size,
  };
}

/**
 * 边聚合（LOD）：把同类型对之间的边按 (sourceType → targetType) 归并，
 * 用两端的质心连线表示，线宽 ∝ 边数。用于大图缩小时降低 clutter 与绘制开销。
 */
export interface AggregatedRelation {
  id: string;
  sourceType: string;
  targetType: string;
  source: KgPoint;
  target: KgPoint;
  count: number;
  color: string;
}

export function aggregateRelations(
  data: { entities: KgEntity[]; relations: { source: string; target: string; type?: string }[] },
  positions: KgPositions,
  options?: { color?: string },
): AggregatedRelation[] {
  // 预建 id → type 映射，避免逐边 O(N) 查找（整体由 O(R×N) 降为 O(R+N)）。
  const typeById = new Map<string, string>();
  for (const e of data.entities) typeById.set(e.id, e.type);
  const typeOf = (id: string): string => typeById.get(id) ?? "";
  const groups = new Map<string, { sx: number; sy: number; tx: number; ty: number; n: number }>();

  for (const r of data.relations) {
    const s = positions[r.source];
    const t = positions[r.target];
    if (!s || !t) continue;
    const key = `${typeOf(r.source)}|${typeOf(r.target)}`;
    const g = groups.get(key) ?? { sx: 0, sy: 0, tx: 0, ty: 0, n: 0 };
    g.sx += s.x;
    g.sy += s.y;
    g.tx += t.x;
    g.ty += t.y;
    g.n += 1;
    groups.set(key, g);
  }

  const out: AggregatedRelation[] = [];
  for (const [key, g] of groups) {
    const [sourceType = "", targetType = ""] = key.split("|");
    out.push({
      id: `agg:${key}`,
      sourceType,
      targetType,
      source: { x: g.sx / g.n, y: g.sy / g.n },
      target: { x: g.tx / g.n, y: g.ty / g.n },
      count: g.n,
      color: options?.color ?? "rgba(148, 163, 184, 0.6)",
    });
  }
  return out;
}
