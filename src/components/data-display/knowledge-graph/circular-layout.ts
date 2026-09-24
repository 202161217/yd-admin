import type { KgEntity, KgRelation, KgPositions } from "./types";

/**
 * 环形 / 径向 / 同心圆布局（纯函数，不依赖 Vue）
 */

const DEFAULT_WIDTH = 800;
const DEFAULT_HEIGHT = 600;

/** 环形：所有实体均匀分布在圆周上 */
export function circularLayout(
  entities: KgEntity[],
  config: { width?: number; height?: number } = {},
): KgPositions {
  const width = config.width ?? DEFAULT_WIDTH;
  const height = config.height ?? DEFAULT_HEIGHT;
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) / 2 - 60;
  const positions: KgPositions = {};
  const n = entities.length;
  entities.forEach((e, i) => {
    const angle = (i / Math.max(n, 1)) * Math.PI * 2 - Math.PI / 2;
    positions[e.id] = {
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
    };
  });
  return positions;
}

/**
 * 径向：以 rootId 为根，按 BFS 层级向外扩展成同心环
 * rootId 缺省时取第一个实体
 */
export function radialLayout(
  entities: KgEntity[],
  relations: KgRelation[],
  rootId: string | undefined,
  config: { width?: number; height?: number } = {},
): KgPositions {
  const width = config.width ?? DEFAULT_WIDTH;
  const height = config.height ?? DEFAULT_HEIGHT;
  const cx = width / 2;
  const cy = height / 2;
  const positions: KgPositions = {};

  const adjacency = new Map<string, Set<string>>();
  for (const e of entities) adjacency.set(e.id, new Set());
  for (const r of relations) {
    adjacency.get(r.source)?.add(r.target);
    adjacency.get(r.target)?.add(r.source);
  }

  const root = rootId && adjacency.has(rootId) ? rootId : entities[0]?.id;
  if (!root) return positions;

  const levelOf = new Map<string, number>();
  levelOf.set(root, 0);
  const queue = [root];
  while (queue.length) {
    const cur = queue.shift()!;
    const lvl = levelOf.get(cur)!;
    for (const nb of adjacency.get(cur) ?? []) {
      if (!levelOf.has(nb)) {
        levelOf.set(nb, lvl + 1);
        queue.push(nb);
      }
    }
  }

  // 未连通实体归入最后一层
  let maxLevel = 0;
  for (const [, lvl] of levelOf) maxLevel = Math.max(maxLevel, lvl);

  const byLevel = new Map<number, string[]>();
  for (const e of entities) {
    const lvl = levelOf.get(e.id) ?? maxLevel + 1;
    if (!byLevel.has(lvl)) byLevel.set(lvl, []);
    byLevel.get(lvl)!.push(e.id);
  }

  const ringGap = Math.min(width, height) / 2 / (maxLevel + 2);
  for (const [lvl, ids] of byLevel) {
    if (lvl === 0) {
      positions[ids[0]!] = { x: cx, y: cy };
      continue;
    }
    const ringRadius = ringGap * lvl;
    const count = ids.length;
    ids.forEach((id, i) => {
      const angle = (i / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
      positions[id] = {
        x: cx + Math.cos(angle) * ringRadius,
        y: cy + Math.sin(angle) * ringRadius,
      };
    });
  }
  return positions;
}

/** 同心圆：按实体 type 分组，每组落在独立环上 */
export function concentricLayout(
  entities: KgEntity[],
  config: { width?: number; height?: number } = {},
): KgPositions {
  const width = config.width ?? DEFAULT_WIDTH;
  const height = config.height ?? DEFAULT_HEIGHT;
  const cx = width / 2;
  const cy = height / 2;
  const positions: KgPositions = {};

  const groups = new Map<string, KgEntity[]>();
  for (const e of entities) {
    if (!groups.has(e.type)) groups.set(e.type, []);
    groups.get(e.type)!.push(e);
  }

  const typeKeys = [...groups.keys()];
  const ringGap = Math.min(width, height) / 2 / (typeKeys.length + 1);
  typeKeys.forEach((type, gi) => {
    const group = groups.get(type)!;
    const ringRadius = ringGap * (gi + 1);
    const count = group.length;
    group.forEach((e, i) => {
      const angle = (i / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
      positions[e.id] = {
        x: cx + Math.cos(angle) * ringRadius,
        y: cy + Math.sin(angle) * ringRadius,
      };
    });
  });
  return positions;
}
