import type { KgEntity, KgLayoutConfig, KgPositions, KgRelation } from "./types";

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
  const config = { ...DEFAULT_CONFIG, ...rawConfig };
  const count = Math.max(entities.length, 1);
  const radius = Math.sqrt(count) * 30;

  const nodes: SimNode[] = entities.map((e, i) => {
    const init = initial?.[e.id];
    const angle = (i / count) * Math.PI * 2;
    return {
      id: e.id,
      x: init?.x ?? config.width / 2 + Math.cos(angle) * radius,
      y: init?.y ?? config.height / 2 + Math.sin(angle) * radius,
      vx: 0,
      vy: 0,
      fixed: config.preserveExisting && init != null,
    };
  });

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const links: SimLink[] = relations
    .filter((r) => nodeById.has(r.source) && nodeById.has(r.target))
    .map((r) => ({ source: r.source, target: r.target, weight: r.weight ?? 1 }));

  const useBH = config.barnesHut && nodes.length > 200;
  const alphaDecay = 1 - Math.pow(config.alphaThreshold, 1 / config.maxIterations);
  let alpha = 1;

  for (let iter = 0; iter < config.maxIterations; iter++) {
    if (useBH) {
      applyRepulsionBarnesHut(nodes, config.chargeStrength * alpha);
    } else {
      applyRepulsionNaive(nodes, config.chargeStrength * alpha);
    }

    // Hooke 引力
    for (const l of links) {
      const s = nodeById.get(l.source)!;
      const t = nodeById.get(l.target)!;
      const dx = t.x - s.x;
      const dy = t.y - s.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const k = ((dist - config.linkDistance) / dist) * l.weight * alpha;
      s.vx += dx * k * 0.5;
      s.vy += dy * k * 0.5;
      t.vx -= dx * k * 0.5;
      t.vy -= dy * k * 0.5;
    }

    // 中心重力
    for (const n of nodes) {
      n.vx += (config.width / 2 - n.x) * config.centerGravity * alpha;
      n.vy += (config.height / 2 - n.y) * config.centerGravity * alpha;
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
  insertQuad(q.children![idx]!, node);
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
