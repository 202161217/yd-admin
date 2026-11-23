import { computed, ref, type Ref } from "vue";
import type { KgEntity, KgLayoutConfig, KgPositions } from "./types";
import type { WorldTransform } from "./utils";

/**
 * 空间网格虚拟渲染（适配 KgEntity）
 *
 * 仅渲染视口范围内的实体。使用均匀网格哈希：按世界坐标将实体分桶，
 * 平移/缩放时只遍历与视口相交的少量格子，裁剪复杂度由 O(N) 降为
 * O(可见实体数 + 相交格子数)。网格仅在坐标/实体集变化时重建
 * （通过引用比对自动判定，不依赖外部手动 markGridDirty），
 * pan/zoom 期间 positions 引用不变，网格被复用，收益最大。
 */

export interface UseVirtualRenderParams {
  entities: Ref<KgEntity[]>;
  positions: Ref<KgPositions>;
  transform: Ref<WorldTransform>;
  viewSize: Ref<{ width: number; height: number }>;
  config: Ref<KgLayoutConfig>;
  /** 渲染上限，超过则启用虚拟裁剪 */
  enabled?: boolean;
  cellSize?: number;
  maxRender?: number;
  /**
   * 实体 id → 半径。用于把可见范围外扩到「最大半径」：
   * 大节点的中心可能落在远处格子，而可见部分在视口内，只查视口附近格子会把它漏掉。
   */
  getRadii?: () => Map<string, number>;
}

export function useVirtualRender(params: UseVirtualRenderParams) {
  const dirty = ref(0);

  // 非响应式缓存（在 computed 内更新不会触发额外的响应式副作用）
  let gridMap: Map<string, string[]> | null = null;
  let lastPosRef: KgPositions | null = null;
  let lastEntRef: KgEntity[] | null = null;
  let lastCs = 0;
  let lastDirty = -1;

  function buildGrid(): void {
    const list = params.entities.value;
    const pos = params.positions.value;
    const cs = params.cellSize ?? 256;
    const map = new Map<string, string[]>();
    for (const e of list) {
      const p = pos[e.id];
      if (!p) continue;
      const key = `${Math.floor(p.x / cs)}|${Math.floor(p.y / cs)}`;
      const arr = map.get(key);
      if (arr) arr.push(e.id);
      else map.set(key, [e.id]);
    }
    gridMap = map;
    lastPosRef = pos;
    lastEntRef = list;
    lastCs = cs;
    lastDirty = dirty.value;
  }

  /** 数据变化（坐标/实体集）时调用，强制下次查询重建网格 */
  function markGridDirty(): void {
    dirty.value++;
  }

  const visibleIds = computed<string[]>(() => {
    const list = params.entities.value;
    const pos = params.positions.value;
    const cs = params.cellSize ?? 256;

    // 阈值以下直接全量渲染
    if (!params.enabled && list.length < (params.maxRender ?? 2000)) {
      return list.map((e) => e.id);
    }

    // 坐标/实体集/格子尺寸/dirty 任一变化即重建网格
    if (
      !gridMap ||
      lastPosRef !== pos ||
      lastEntRef !== list ||
      lastCs !== cs ||
      lastDirty !== dirty.value
    ) {
      buildGrid();
    }

    const t = params.transform.value;
    const { width, height } = params.viewSize.value;
    const margin = 80;
    const radii = params.getRadii?.();
    // 视野外扩量至少覆盖最大半径：半径 > margin 时，节点的可见部分可能来自相邻格子
    let maxRadius = 0;
    if (radii) {
      for (const r of radii.values()) if (r > maxRadius) maxRadius = r;
    }
    const pad = Math.max(margin, maxRadius);
    const minX = (-t.x - pad) / t.scale;
    const minY = (-t.y - pad) / t.scale;
    const maxX = (width - t.x + pad) / t.scale;
    const maxY = (height - t.y + pad) / t.scale;

    // 仅遍历与视口相交的格子
    const cx0 = Math.floor(minX / cs);
    const cy0 = Math.floor(minY / cs);
    const cx1 = Math.floor(maxX / cs);
    const cy1 = Math.floor(maxY / cs);

    const result: string[] = [];
    const grid = gridMap!;
    for (let gx = cx0; gx <= cx1; gx++) {
      for (let gy = cy0; gy <= cy1; gy++) {
        const arr = grid.get(`${gx}|${gy}`);
        if (!arr) continue;
        for (const id of arr) {
          const p = pos[id];
          if (!p) continue;
          if (p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY) {
            result.push(id);
          }
        }
      }
    }
    return result;
  });

  return { visibleIds, markGridDirty };
}
