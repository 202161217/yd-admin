import { computed, ref, toValue, type MaybeRefOrGetter, type Ref } from "vue";

export interface UseGridSnapOptions {
  /** Grid size in pixels (default: 20) */
  gridSize?: number;
  /** Whether grid snap is enabled */
  enabled?: boolean;
}

export function useGridSnap(options?: MaybeRefOrGetter<UseGridSnapOptions>) {
  /** gridSize 每次读取：配置以 ref / getter 传入时需跟随 prop 变更 */
  const gridSize = computed(() => toValue(options)?.gridSize ?? 20);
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
