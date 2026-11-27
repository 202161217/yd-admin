import type { KgEntity, KgPoint, KgPositions, KgRelation, KnowledgeGraphData } from "./types";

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

/*
 * 三个数值归一器（口径与 flow-chart 的同名函数一致，但本模块独立定义 ——
 * kg 与 flow-chart 之间不存在跨类别依赖，utils.ts 是布局/视口/仿真的共同上游）。
 *
 * 为什么必须归在「读取点」而不是信任 `KgLayoutConfig` 的类型：`number` 允许
 * `NaN` / `±Infinity`，三个 prop 门禁（vue-tsc / check-prop-drift / check-prop-values）
 * 全部放行，而它们的算术后果是静默的 —— `NaN` 让整图坐标变 NaN（实体全部不渲染，
 * 控制台无报错），`Infinity` 会让 `Math.pow` / 循环边界失控。
 */

/** 尺寸类（画布宽高 / 半径 / 间距）：必须为正有限数，`0` 与负数不是「更小的尺寸」 */
export function finiteOr(raw: number | undefined, fallback: number): number {
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : fallback;
}

/** 强度 / 距离 / 重力：允许 `0` 与负数（消费者的显式选择），只挡非有限值 */
export function finiteCoord(raw: number | undefined, fallback: number): number {
  return typeof raw === "number" && Number.isFinite(raw) ? raw : fallback;
}

/** 比例类（阈值 / 衰减率）：必须落在 `[0, 1]`，越界会让 `pow` 底数失真 */
export function finiteRatio(raw: number | undefined, fallback: number): number {
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 && raw <= 1 ? raw : fallback;
}

/**
 * 图数据 id 归一（实体 + 关系的唯一汇合点）
 *
 * `KgEntity.id` / `KgRelation.id` 在类型上是必填 string，但 JS 消费者与后端回填的
 * 数据天天缺它、重它、或传数字 —— 而 id 同时是 positions 的键、`v-for :key`、
 * `find()` 的定位依据：
 * ① 缺失 ⇒ 键变成字面量 `"undefined"`，所有无 id 实体**叠在同一个坐标**上；
 * ② 重复 ⇒ `find()` 恒命中第一个（点第二条边 emit 的是第一条关系）；
 * ③ 数字 ⇒ 搜索的 `typeof e.id === "string"` 守卫恒 false，**永远搜不到**。
 *
 * 合成 id 必须是**确定性**的（与下标绑定）：`use-graph-layout` 的结构签名 watch
 * 由 id 拼成，随机 id 会让每次父级重渲染都换签名 ⇒ 布局风暴。
 * 归一后无变化时返回原引用，避免无谓的响应式失效。
 */
const AUTO_ENTITY_ID_PREFIX = "__yd_kg_auto_e_";
const AUTO_RELATION_ID_PREFIX = "__yd_kg_auto_r_";

function normalizeId(raw: unknown): string | null {
  // 任何字符串（含 `""`）都保留原样：`""` 虽然罕见，但它作为对象键是唯一的，
  // 改成合成 id 反而会让引用 `""` 的关系断链。真正的缺陷是「缺失 / 重复 / 非字符串」。
  if (typeof raw === "string") return raw;
  // `Number.isFinite` 同时挡住 NaN / ±Infinity（它们都是合法 `number`）
  if (typeof raw === "number" && Number.isFinite(raw)) return String(raw);
  return null;
}

export function normalizeGraphData(data: KnowledgeGraphData | undefined): KnowledgeGraphData {
  const entitiesIn = data?.entities ?? [];
  const relationsIn = data?.relations ?? [];
  let changed = false;

  const usedEntityIds = new Set<string>();
  const entities: KgEntity[] = [];

  const claimEntityId = (base: string): string => {
    let key = base;
    let n = 1;
    while (usedEntityIds.has(key)) key = `${base}_${n++}`;
    usedEntityIds.add(key);
    return key;
  };

  entitiesIn.forEach((entity, index) => {
    const id = normalizeId(entity.id);
    if (id !== null && !usedEntityIds.has(id)) {
      // 数字 id 归一为字符串：搜索与 positions 键都按 string 使用
      const next = entity.id === id ? entity : { ...entity, id };
      if (next !== entity) changed = true;
      usedEntityIds.add(id);
      entities.push(next);
      return;
    }
    // 缺失 / 重复：给一个确定性的合成 id（重复项保留可见，但不再与之冲突）
    const auto = claimEntityId(`${AUTO_ENTITY_ID_PREFIX}${index}`);
    changed = true;
    entities.push({ ...entity, id: auto });
  });

  const usedRelationIds = new Set<string>();
  const claimRelationId = (base: string): string => {
    let key = base;
    let n = 1;
    while (usedRelationIds.has(key)) key = `${base}_${n++}`;
    usedRelationIds.add(key);
    return key;
  };

  const relations: KgRelation[] = relationsIn.map((relation, index) => {
    let next = relation;
    // 端点与 id 用同一套归一：实体 id 是数字时被转成了字符串 `"42"`，关系写 `source: 42`
    // 若不跟着转，`positions[42]` 永远命中不到 ⇒ 这条边静默消失。这里只做类型归一，
    // 不按「实体是否真实存在」过滤 —— 悬空引用本来就不渲染，保持原样更利于消费者排查。
    const source = normalizeId(relation.source) ?? relation.source;
    const target = normalizeId(relation.target) ?? relation.target;
    if (source !== relation.source) {
      next = { ...next, source };
      changed = true;
    }
    if (target !== relation.target) {
      next = { ...next, target };
      changed = true;
    }
    const id = normalizeId(relation.id);
    if (id !== null && !usedRelationIds.has(id)) {
      usedRelationIds.add(id);
      if (next.id !== id) {
        next = { ...next, id };
        changed = true;
      }
      return next;
    }
    changed = true;
    return { ...next, id: claimRelationId(`${AUTO_RELATION_ID_PREFIX}${index}`) };
  });

  if (!changed && data) return data;
  return { schema: data?.schema, entities, relations };
}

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
    // `Math.min` / `Math.max` 对 `NaN` 原样返回 ⇒ 单个坏坐标或坏半径会污染四个
    // 累加器，`computeFitToView` 随后算出 `scale: NaN`，整图变换失效（全空白）。
    // 坐标来自布局输出、`__radius` 来自消费者 `properties`，两者都不是本模块能保证的。
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const rawR = e.properties?.__radius;
    const r = typeof rawR === "number" && Number.isFinite(rawR) && rawR >= 0 ? rawR : size / 2;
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
  // `viewWidth <= 0` 判不出 `NaN`（`NaN <= 0` 是 false），归一与下面的 scale 校验必须分开写。
  if (!box || !Number.isFinite(viewWidth) || !Number.isFinite(viewHeight)) {
    return { ...IDENTITY_TRANSFORM };
  }
  if (viewWidth <= 0 || viewHeight <= 0) {
    return { ...IDENTITY_TRANSFORM };
  }

  const contentWidth = Math.max(box.maxX - box.minX, 1);
  const contentHeight = Math.max(box.maxY - box.minY, 1);

  const scale = Math.min(
    (viewWidth - padding * 2) / contentWidth,
    (viewHeight - padding * 2) / contentHeight,
    4, // 上限，避免极少节点被放大到失真
  );

  // ⚠️ 视口小于两倍 padding 时（如 `height: 80` 配 `padding: 40`）两条边都算出 0 或负数，
  // `Math.min` 原样返回 ⇒ 拿到 `scale: 0` 或负值。这不是「更小一点的缩放」，而是三种静默故障：
  // ① `useVirtualRender` 用 `t.scale` 作除数算出 `±Infinity` 的世界坐标范围，格子循环
  //    `for (gx = -Infinity; gx <= Infinity; gx++)` 因 `-Infinity + 1 === -Infinity` **永不终止**
  //    （实测 2001 实体下进程被 `timeout` 杀掉，EXIT=124）；
  // ② 负 scale 让裁剪范围左右颠倒 ⇒ 所有实体都被判为不可见（实测可见数 0）；
  // ③ 负 scale 同时进 SVG `scale(-0.13)`，画面镜像；`zoomBy` 的 `nextScale / prev.scale`
  //    在 prev.scale 为 0 时得 Infinity ⇒ 变换永久变成 NaN，此后任何缩放都救不回来。
  // 几何上「视口塞不下内容」的正确表达是「保持原样」，不是「缩到 0」或「翻转」。
  if (!Number.isFinite(scale) || scale <= 0) {
    return { ...IDENTITY_TRANSFORM };
  }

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
