import type { KgEntity, KgLayoutConfig, KgPositions, KgRelation } from "./types";
import { finiteCoord, finiteOr, finiteRatio } from "./utils";

/**
 * 力导向布局仿真（纯函数，不依赖 Vue）
 *
 * - Coulomb 斥力 + Hooke 引力 + 中心重力 + 速度衰减
 * - alpha 衰减控制收敛；小于 alphaThreshold 提前停止
 * - 节点数 > 200 时启用 Barnes-Hut 四叉树近似（O(n log n)）
 * - preserveExisting: 固定已有坐标的实体（增量布局，展开邻居场景）
 */

export interface SimNode {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fixed: boolean;
}

export interface SimLink {
  source: string;
  target: string;
  weight: number;
}

const DEFAULT_CONFIG: Required<
  Omit<KgLayoutConfig, "barnesHut" | "warmupTicks" | "preserveExisting">
> & {
  barnesHut: boolean;
  warmupTicks: number;
  preserveExisting: boolean;
} = {
  width: 800,
  height: 600,
  linkDistance: 80,
  chargeStrength: -260,
  centerGravity: 0.03,
  velocityDecay: 0.4,
  maxIterations: 300,
  alphaThreshold: 0.005,
  barnesHut: false,
  warmupTicks: 0,
  preserveExisting: false,
};

export function simulateForce(
  entities: KgEntity[],
  relations: KgRelation[],
  rawConfig: Partial<KgLayoutConfig> = {},
  initial?: KgPositions,
): KgPositions {
  // `{ ...DEFAULT_CONFIG, ...rawConfig }` 只兜 `undefined`：`KgLayoutConfig` 的数值项
  // 类型是 `number`，`NaN` / `±Infinity` 全部穿透并进入算术。实测后果分三档：
  // ① `alphaThreshold: -0.5` ⇒ `pow(负数, 1/300) = NaN` ⇒ `alphaDecay = NaN` ⇒
  //    所有节点坐标 NaN（实体全部不渲染，控制台零报错）；
  // ② `alphaThreshold: 1.5` / `velocityDecay: 2` / 负数 ⇒ 坐标飞到 1e13 ~ 1e89；
  // ③ `maxIterations: Infinity` ⇒ `pow(x, 0) = 1` ⇒ `alphaDecay = 0` ⇒ alpha 永不衰减
  //    ⇒ **正式循环永不终止**（页面冻结）。
  // 逐项归一的语义见 utils.ts 的三个函数族注释。
  const config = {
    width: finiteOr(rawConfig.width, DEFAULT_CONFIG.width),
    height: finiteOr(rawConfig.height, DEFAULT_CONFIG.height),
    linkDistance: finiteCoord(rawConfig.linkDistance, DEFAULT_CONFIG.linkDistance),
    chargeStrength: finiteCoord(rawConfig.chargeStrength, DEFAULT_CONFIG.chargeStrength),
    centerGravity: finiteCoord(rawConfig.centerGravity, DEFAULT_CONFIG.centerGravity),
    // kg 的语义是 `vx *= 1 - velocityDecay`（与 flow-chart 的 `vx *= velocityDecay`
    // 相反）：合法域是 `[0, 1]`，`1` = 立即停住、`0` = 不衰减。越界会让速度指数增长。
    velocityDecay: finiteRatio(rawConfig.velocityDecay, DEFAULT_CONFIG.velocityDecay),
    // 迭代上限同时是 `pow` 的指数分母（`pow(threshold, 1/maxIterations)`）⇒ 必须为正。
    // 实测 `maxIterations: -1` + `warmupTicks: 200` 让 `alphaDecay = 1 - pow(0.005, -1) = -199`
    // ⇒ 每轮 `alpha *= 200` ⇒ 200 轮后 alpha 溢出为 Infinity ⇒ 坐标全 NaN；
    // `Infinity` 让指数为 0 ⇒ `alphaDecay = 0` ⇒ **正式循环永不终止**（页面冻结）。
    maxIterations: finiteOr(rawConfig.maxIterations, DEFAULT_CONFIG.maxIterations),
    // 阈值同时是 `pow` 的底数与循环终止判据 ⇒ 合法域是 `(0, 1]`。`0` 会让
    // `pow(0, 1/300) = 0` ⇒ decay = 1 ⇒ 首轮后 alpha 归零（退化成「只迭代一次」）；
    // 负数 ⇒ `pow(负, 分数) = NaN`；`> 1` ⇒ decay 为负、alpha 反向增长。
    alphaThreshold:
      typeof rawConfig.alphaThreshold === "number" &&
      Number.isFinite(rawConfig.alphaThreshold) &&
      rawConfig.alphaThreshold > 0 &&
      rawConfig.alphaThreshold <= 1
        ? rawConfig.alphaThreshold
        : DEFAULT_CONFIG.alphaThreshold,
    barnesHut: rawConfig.barnesHut ?? DEFAULT_CONFIG.barnesHut,
    warmupTicks: finiteCoord(rawConfig.warmupTicks, DEFAULT_CONFIG.warmupTicks),
    preserveExisting: rawConfig.preserveExisting ?? DEFAULT_CONFIG.preserveExisting,
  };
  const count = Math.max(entities.length, 1);
  const radius = Math.sqrt(count) * 30;

  const nodes: SimNode[] = entities.map((e, i) => {
    const init = initial?.[e.id];
    const angle = (i / count) * Math.PI * 2;
    // 初值同样要归一：`preset` 布局把消费者的 `x` / `y` 原样写进 positions，
    // 随后切到 `force` 时它们又作为 `initial` 回来并因 `preserveExisting` 被
    // `fixed` 锁死 —— 一个 `NaN` 初值会让该节点**永久**停在 NaN（其余节点正常）。
    const ix = typeof init?.x === "number" && Number.isFinite(init.x) ? init.x : undefined;
    const iy = typeof init?.y === "number" && Number.isFinite(init.y) ? init.y : undefined;
    return {
      id: e.id,
      x: ix ?? config.width / 2 + Math.cos(angle) * radius,
      y: iy ?? config.height / 2 + Math.sin(angle) * radius,
      vx: 0,
      vy: 0,
      // 只有两个分量都可信时才锁定；否则该节点应参与松弛而不是钉在坏坐标上
      fixed: config.preserveExisting && ix !== undefined && iy !== undefined,
    };
  });

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const links: SimLink[] = relations
    .filter((r) => nodeById.has(r.source) && nodeById.has(r.target))
    .map((r) => ({
      source: r.source,
      target: r.target,
      // `weight` 来自消费者 `KgRelation`，`?? 1` 兜不住 `NaN` —— 一个坏权重会让
      // 该边的 `k` 变 NaN，两个端点的速度一起被污染，最终坐标 NaN（实体不渲染）。
      // 语义是「吸引力倍数」，负数会把连线变成排斥、`0` 是「无边」的合法写法。
      weight: finiteCoord(r.weight, 1),
    }));

  const useBH = config.barnesHut && nodes.length > 200;
  const alphaDecay = 1 - Math.pow(config.alphaThreshold, 1 / config.maxIterations);
  let alpha = 1;

  /** 单轮受力 + 积分（主循环与预热循环共用） */
  function stepForces(forceAlpha: number): void {
    if (useBH) {
      applyRepulsionBarnesHut(nodes, config.chargeStrength * forceAlpha);
    } else {
      applyRepulsionNaive(nodes, config.chargeStrength * forceAlpha);
    }

    // Hooke 引力
    for (const l of links) {
      const s = nodeById.get(l.source)!;
      const t = nodeById.get(l.target)!;
      const dx = t.x - s.x;
      const dy = t.y - s.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const k = ((dist - config.linkDistance) / dist) * l.weight * forceAlpha;
      s.vx += dx * k * 0.5;
      s.vy += dy * k * 0.5;
      t.vx -= dx * k * 0.5;
      t.vy -= dy * k * 0.5;
    }

    // 中心重力
    for (const n of nodes) {
      n.vx += (config.width / 2 - n.x) * config.centerGravity * forceAlpha;
      n.vy += (config.height / 2 - n.y) * config.centerGravity * forceAlpha;
    }

    // 速度积分
    for (const n of nodes) {
      if (n.fixed) {
        n.vx = 0;
        n.vy = 0;
        continue;
      }
      n.vx *= 1 - config.velocityDecay;
      n.vy *= 1 - config.velocityDecay;
      n.x += n.vx;
      n.y += n.vy;
    }
  }

  /**
   * 预热轮次：在正式迭代前先跑若干轮松弛，让节点从初始环状分布铺开。
   *
   * 布局是纯函数、一次算出终态，没有「渲染中间态」这回事，因此这里的预热
   * 是**额外迭代**：不消耗 `maxIterations` 预算，alpha 按同比例衰减。
   * 默认 0 时循环次数不变（行为与引入前逐字节一致）。
   *
   * 归一化：`warmupTicks` 是 `number`，`NaN` / `Infinity` / 负数全部合法。
   * `Infinity` 会让预热循环永不终止（页面冻结）；负数无意义。回落 0。
   */
  const warmupTicks =
    Number.isFinite(config.warmupTicks) && config.warmupTicks > 0
      ? Math.floor(config.warmupTicks)
      : 0;
  for (let iter = 0; iter < warmupTicks; iter++) {
    stepForces(alpha);
    alpha *= 1 - alphaDecay;
  }

  for (let iter = 0; iter < config.maxIterations; iter++) {
    stepForces(alpha);
    alpha *= 1 - alphaDecay;
    if (alpha < config.alphaThreshold) break;
  }

  const positions: KgPositions = {};
  for (const n of nodes) positions[n.id] = { x: n.x, y: n.y };
  return positions;
}

function applyRepulsionNaive(nodes: SimNode[], strength: number): void {
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i]!;
      const b = nodes[j]!;
      let dx = a.x - b.x;
      let dy = a.y - b.y;
      let distSq = dx * dx + dy * dy;
      if (distSq === 0) {
        dx = Math.random() - 0.5;
        dy = Math.random() - 0.5;
        distSq = dx * dx + dy * dy || 1;
      }
      const dist = Math.sqrt(distSq);
      const force = strength / distSq;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      a.vx += fx;
      a.vy += fy;
      b.vx -= fx;
      b.vy -= fy;
    }
  }
}

/* ── Barnes-Hut 四叉树近似 ─────────────────────────────────────────── */

interface QuadNode {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  cx: number;
  cy: number;
  mass: number;
  body: SimNode | null;
  children: [QuadNode | null, QuadNode | null, QuadNode | null, QuadNode | null] | null;
}

function buildQuad(x0: number, y0: number, x1: number, y1: number, body: SimNode | null): QuadNode {
  return { x0, y0, x1, y1, cx: 0, cy: 0, mass: 0, body, children: null };
}

function insertQuad(q: QuadNode, node: SimNode): void {
  if (q.mass === 0 && q.body === null && q.children === null) {
    q.body = node;
    q.cx = node.x;
    q.cy = node.y;
    q.mass = 1;
    return;
  }

  if (q.children === null) {
    // 分裂：把已有 body 下沉
    const existing = q.body;
    q.body = null;
    q.children = [null, null, null, null];
    if (existing) insertIntoChild(q, existing);
  }

  q.cx = (q.cx * q.mass + node.x) / (q.mass + 1);
  q.cy = (q.cy * q.mass + node.y) / (q.mass + 1);
  q.mass += 1;
  insertIntoChild(q, node);
}

function insertIntoChild(q: QuadNode, node: SimNode): void {
  const midX = (q.x0 + q.x1) / 2;
  const midY = (q.y0 + q.y1) / 2;
  const east = node.x >= midX ? 1 : 0;
  const south = node.y >= midY ? 1 : 0;
  const idx = south * 2 + east;
  const childX0 = east ? midX : q.x0;
  const childX1 = east ? q.x1 : midX;
  const childY0 = south ? midY : q.y0;
  const childY1 = south ? q.y1 : midY;
  if (!q.children![idx]) {
    q.children![idx] = buildQuad(childX0, childY0, childX1, childY1, null);
  }
  insertQuad(q.children![idx], node);
}

function computeForceFromQuad(
  q: QuadNode,
  node: SimNode,
  strength: number,
  theta: number,
  out: { x: number; y: number },
): void {
  if (q.mass === 0) return;
  if (q.body && q.body.id === node.id) return;

  let dx = q.cx - node.x;
  let dy = q.cy - node.y;
  let distSq = dx * dx + dy * dy;
  if (distSq === 0) {
    dx = Math.random() - 0.5;
    dy = Math.random() - 0.5;
    distSq = dx * dx + dy * dy || 1;
  }

  const width = q.x1 - q.x0;
  // s/d < theta 时把子树当作单点处理
  if (q.children === null || width / Math.sqrt(distSq) < theta) {
    const dist = Math.sqrt(distSq);
    const force = (strength * q.mass) / distSq;
    out.x += (dx / dist) * force;
    out.y += (dy / dist) * force;
    return;
  }

  for (const child of q.children) {
    if (child) computeForceFromQuad(child, node, strength, theta, out);
  }
}

function applyRepulsionBarnesHut(nodes: SimNode[], strength: number): void {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x);
    maxY = Math.max(maxY, n.y);
  }
  const size = Math.max(maxX - minX, maxY - minY, 1);
  const root = buildQuad(minX, minY, minX + size, minY + size, null);
  for (const n of nodes) insertQuad(root, n);

  const theta = 0.8;
  for (const n of nodes) {
    const out = { x: 0, y: 0 };
    computeForceFromQuad(root, n, strength, theta, out);
    n.vx += out.x;
    n.vy += out.y;
  }
}
