import { computed, ref, toValue, type MaybeRefOrGetter, type Ref } from "vue";

export interface UseGridSnapOptions {
  /** Grid size in pixels (default: 20) */
  gridSize?: number;
  /** Whether grid snap is enabled */
  enabled?: boolean;
}

export function useGridSnap(options?: MaybeRefOrGetter<UseGridSnapOptions>) {
  /**
   * `gridSize` 直接参与 `Math.round(value / gridSize) * gridSize`，类型却是 `number` ——
   * `0` / `NaN` / `Infinity` 全是合法 `number`，`vue-tsc` 与 prop 门禁全部放行。
   * 实测这三档都让 `snapToGrid` 返回 `NaN`，而返回值在 `use-drag-resize` 里**直接写回
   * `node.x` / `node.y`** —— 拖动一次节点就永久失去坐标（渲染时 `x="NaN"`，节点消失），
   * 无任何报错。回落默认值 20，与「限额失效时仍须限制」同一判据。
   */
  const gridSize = computed(() => {
    const raw = toValue(options)?.gridSize ?? 20;
    return Number.isFinite(raw) && raw > 0 ? raw : 20;
  });
  /** enabled 交由调用侧持有并同步（工具栏切换是运行时覆盖），故只在启动时取初值 */
  const enabled: Ref<boolean> = ref(toValue(options)?.enabled ?? true);

  /** Snap a single value to the nearest grid point */
  function snapToGrid(value: number): number {
    if (!enabled.value) return value;
    return Math.round(value / gridSize.value) * gridSize.value;
  }

  /** Snap a node position to the grid */
  function snapNodePosition(x: number, y: number): { x: number; y: number } {
    return {
      x: snapToGrid(x),
      y: snapToGrid(y),
    };
  }

  return {
    gridSize,
    enabled,
    snapToGrid,
    snapNodePosition,
  };
}
