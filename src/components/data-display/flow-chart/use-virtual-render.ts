import { computed, shallowRef, toValue, type ComputedRef, type Ref } from "vue";
import type { FlowNode, FlowConnection, VirtualRenderConfig } from "./types";
import { getNodeBounds } from "./utils";

export interface ViewportBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  zoom: number;
}

export type { VirtualRenderConfig };

export interface VirtualRenderResult {
  /** Nodes visible in the viewport (after virtual filtering) */
  visibleNodes: ComputedRef<FlowNode[]>;
  /** Connections whose endpoints are both in the visible node set */
  visibleConnections: ComputedRef<FlowConnection[]>;
  /** Total node count before filtering */
  totalNodes: ComputedRef<number>;
  /** Whether virtual rendering is active */
  isActive: ComputedRef<boolean>;
  /** Spatial index cell size（响应式：gridSize 可为 ref / getter） */
  cellSize: ComputedRef<number>;
  /** Mark spatial grid as needing rebuild (call when nodes change, NOT on pan/zoom) */
  markGridDirty: () => void;
}

/**
 * Virtual rendering composable — only renders nodes & connections within the viewport + buffer.
 * Uses spatial grid indexing for O(1) lookups when node count is large.
 *
 * Performance profile:
 * - <200 nodes: virtual rendering disabled, returns all nodes/connections
 * - 200-500 nodes: viewport filtering only (no spatial index)
 * - 500+ nodes: viewport filtering + spatial grid index
 *
 * Connection filtering: only connections where BOTH endpoints are visible nodes are returned.
 * This prevents rendering thousands of off-screen connection paths.
 *
 * @param nodes - Ref to the full node array
 * @param connections - Ref to the full connection array
 * @param viewport - Ref to current viewport bounds (pan/zoom/container)
 * @param config - Optional virtual rendering config
 */
export function useVirtualRender(
  nodes: Ref<FlowNode[]>,
  connections: Ref<FlowConnection[]>,
  viewport: Ref<ViewportBounds>,
  config?: VirtualRenderConfig,
): VirtualRenderResult {
  /**
   * 配置项归一化。
   *
   * `buffer` / `threshold` / `gridSize` 的类型都是 `number`，`NaN` / `Infinity` /
   * `0` / 负数全部合法，组件侧又是公开 prop `virtualRenderConfig`。实测三档后果：
   *
   * | 输入 | 后果 |
   * | ---- | ---- |
   * | `gridSize: 0` | `Math.floor(x / 0)` → `±Infinity` → `for (c = -Infinity; c <= Infinity; c++)` **死循环**（`-Infinity + 1` 仍是 `-Infinity`） |
   * | `buffer: NaN` | `expandedViewport` 全 `NaN` → 与任何节点都不相交 → **可见节点 0 个**（画布空白） |
   * | `threshold: NaN` | `nodes.length >= NaN` 恒 false → 虚拟渲染静默关闭 |
   *
   * 回落值取文档默认（200 / 200 / 300）；`threshold` 的 `0` 是合法值（总是启用）。
   */
  function finiteOr(raw: number | undefined, fallback: number, allowZero: boolean): number {
    if (raw === undefined) return fallback;
    if (!Number.isFinite(raw)) return fallback;
    if (allowZero) return raw >= 0 ? raw : fallback;
    return raw > 0 ? raw : fallback;
  }

  const buffer = computed(() => finiteOr(toValue(config?.buffer), 200, true));
  const threshold = computed(() => finiteOr(toValue(config?.threshold), 200, true));
  const useSpatialIndex = computed(() => toValue(config?.spatialIndex) ?? true);
  const cellSize = computed(() => finiteOr(toValue(config?.gridSize), 300, false));

  // Dirty flag: skip grid rebuild during rapid viewport-only changes (pan/zoom)
  const gridDirty = shallowRef(true);

  // Cached grid reference — use shallowRef to avoid deep reactivity on Map
  const cachedGrid = shallowRef<{ cellSize: number; grid: Map<string, FlowNode[]> } | null>(null);

  /** Build spatial grid index for fast viewport queries — only when dirty */
  const spatialGrid = computed(() => {
    if (!useSpatialIndex.value || nodes.value.length < 500) return null;

    // Only rebuild when nodes actually changed (gridDirty is set externally)
    // 或分格尺寸变了：缓存的桶结构按旧 cellSize 划分，尺寸变更后必须重排
    const size = cellSize.value;
    if (!gridDirty.value && cachedGrid.value?.cellSize === size) return cachedGrid.value.grid;

    const grid = new Map<string, FlowNode[]>();
    for (const node of nodes.value) {
      const bounds = getNodeBounds(node);
      const startCol = Math.floor(bounds.x / size);
      const endCol = Math.floor((bounds.x + bounds.width) / size);
      const startRow = Math.floor(bounds.y / size);
      const endRow = Math.floor((bounds.y + bounds.height) / size);

      for (let r = startRow; r <= endRow; r++) {
        for (let c = startCol; c <= endCol; c++) {
          const key = `${c}:${r}`;
          let cell = grid.get(key);
          if (!cell) {
            cell = [];
            grid.set(key, cell);
          }
          cell.push(node);
        }
      }
    }

    gridDirty.value = false;
    cachedGrid.value = { cellSize: size, grid };
    return grid;
  });

  /** Mark grid as needing rebuild (call when nodes change, NOT on pan/zoom) */
  function markGridDirty() {
    gridDirty.value = true;
  }

  /** Viewport bounds expanded by buffer */
  const expandedViewport = computed(() => {
    const vp = viewport.value;
    return {
      x: vp.x - buffer.value,
      y: vp.y - buffer.value,
      width: vp.width + buffer.value * 2,
      height: vp.height + buffer.value * 2,
    };
  });

  /** Whether virtual rendering should be active */
  const isActive = computed(() => nodes.value.length >= threshold.value);

  /** Filtered visible nodes */
  const visibleNodes = computed(() => {
    const allNodes = nodes.value;

    // Below threshold: return all nodes (no virtual rendering)
    if (!isActive.value) return allNodes;

    const evp = expandedViewport.value;

    // If spatial grid is available, query cells overlapping the viewport
    const grid = spatialGrid.value;
    if (grid) {
      const startCol = Math.floor(evp.x / cellSize.value);
      const endCol = Math.floor((evp.x + evp.width) / cellSize.value);
      const startRow = Math.floor(evp.y / cellSize.value);
      const endRow = Math.floor((evp.y + evp.height) / cellSize.value);

      const seen = new Set<string>();
      const result: FlowNode[] = [];

      for (let r = startRow; r <= endRow; r++) {
        for (let c = startCol; c <= endCol; c++) {
          const cell = grid.get(`${c}:${r}`);
          if (cell) {
            for (const node of cell) {
              if (!seen.has(node.id)) {
                seen.add(node.id);
                result.push(node);
              }
            }
          }
        }
      }
      return result;
    }

    // Fallback: linear scan with bounds check
    return allNodes.filter((node) => {
      const bounds = getNodeBounds(node);
      return (
        bounds.x + bounds.width > evp.x &&
        bounds.x < evp.x + evp.width &&
        bounds.y + bounds.height > evp.y &&
        bounds.y < evp.y + evp.height
      );
    });
  });

  /** Set of visible node IDs for O(1) connection filtering */
  const visibleNodeIds = computed(() => {
    const ids = new Set<string>();
    for (const node of visibleNodes.value) {
      ids.add(node.id);
    }
    return ids;
  });

  /** Filtered visible connections — only where both endpoints are visible */
  const visibleConnections = computed(() => {
    if (!isActive.value) return connections.value;

    const ids = visibleNodeIds.value;
    return connections.value.filter((conn) => ids.has(conn.from) && ids.has(conn.to));
  });

  return {
    visibleNodes,
    visibleConnections,
    totalNodes: computed(() => nodes.value.length),
    isActive,
    cellSize,
    markGridDirty,
  };
}
