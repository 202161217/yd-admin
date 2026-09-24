import { ref, watch, nextTick, type Ref, onUnmounted } from "vue";

/**
 * Masonry layout options
 */
export interface UseMenuMasonryOptions {
  /** Container element ref */
  containerRef: Ref<HTMLElement | null>;
  /** Number of columns, default 4 */
  columnCount?: number | Ref<number>;
  /** Gap between columns (px), default 16 */
  columnGap?: number;
  /** Gap between rows (px), default 16 */
  rowGap?: number;
  /** Item count to trigger recalculation */
  itemCount: Ref<number>;
}

/**
 * Position for a single masonry item
 */
export interface MasonryPosition {
  top: number;
  left: number;
  width: number;
}

/**
 * Masonry layout composable
 *
 * Calculates optimal positions for items to minimize column height differences.
 * Each item is placed in the shortest column, resulting in balanced column heights.
 *
 * @example
 * ```vue
 * <script setup>
 * const containerRef = ref(null)
 * const itemCount = computed(() => groups.length)
 *
 * const { positions, containerHeight, recalculate } = useMenuMasonry({
 *   containerRef,
 *   columnCount: 4,
 *   columnGap: 16,
 *   rowGap: 16,
 *   itemCount,
 * })
 * </script>
 *
 * <template>
 *   <div ref="containerRef" class="masonry-container" :style="{ height: containerHeight + 'px' }">
 *     <div
 *       v-for="(group, index) in groups"
 *       :key="group.key"
 *       class="masonry-item"
 *       :style="positions[index]"
 *     >
 *       <!-- group content -->
 *     </div>
 *   </div>
 * </template>
 * ```
 */
export function useMenuMasonry(options: UseMenuMasonryOptions) {
  const { containerRef, columnGap = 16, rowGap = 16, itemCount } = options;
  const columnCountRaw = options.columnCount ?? 4;
  // Unwrap Ref<number> or use number directly
  const getColumnCount = (): number =>
    typeof columnCountRaw === "object" && "value" in columnCountRaw
      ? columnCountRaw.value
      : (columnCountRaw as number);

  // State
  const positions = ref<MasonryPosition[]>([]);
  const containerHeight = ref(0);
  let resizeObserver: ResizeObserver | null = null;

  /**
   * Calculate masonry positions based on item heights
   */
  function calculatePositions(): void {
    const container = containerRef.value;
    if (!container || itemCount.value === 0) {
      positions.value = [];
      containerHeight.value = 0;
      return;
    }

    // Get all masonry items
    const items = container.querySelectorAll<HTMLElement>(".yd-menu__dropdown-group");
    if (items.length === 0) {
      positions.value = [];
      containerHeight.value = 0;
      return;
    }

    // Calculate column width
    const cols = getColumnCount();
    const containerWidth = container.clientWidth;
    const availableWidth = containerWidth - (cols - 1) * columnGap;
    const columnWidth = Math.floor(availableWidth / cols);

    // Initialize column heights
    const columnHeights = Array.from({ length: cols }).fill(0) as number[];

    // Calculate positions
    const newPositions: MasonryPosition[] = [];

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item) continue;

      // Find the shortest column
      const minHeight = Math.min(...columnHeights);
      const shortestColumnIndex = columnHeights.indexOf(minHeight);

      // Calculate position
      const top = minHeight;
      const left = shortestColumnIndex * (columnWidth + columnGap);

      // Update column height
      const currentHeight = columnHeights[shortestColumnIndex];
      if (currentHeight !== undefined) {
        columnHeights[shortestColumnIndex] = currentHeight + item.offsetHeight + rowGap;
      }

      newPositions.push({
        top,
        left,
        width: columnWidth,
      });
    }

    positions.value = newPositions;
    containerHeight.value = Math.max(...columnHeights);
  }

  /**
   * Recalculate positions (can be called externally)
   */
  function recalculate(): void {
    void nextTick(() => {
      calculatePositions();
    });
  }

  /**
   * Setup ResizeObserver
   */
  function setupObserver(): void {
    const container = containerRef.value;
    if (!container) return;

    // Observe container resize
    resizeObserver = new ResizeObserver(() => {
      calculatePositions();
    });
    resizeObserver.observe(container);
  }

  /**
   * Cleanup
   */
  function cleanup(): void {
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
  }

  // Watch for item count changes
  watch(itemCount, () => {
    void nextTick(() => {
      calculatePositions();
    });
  });

  // Setup observer on mount
  void nextTick(() => {
    setupObserver();
    calculatePositions();
  });

  // Cleanup on unmount
  onUnmounted(() => {
    cleanup();
  });

  return {
    /** Positions for each item */
    positions,
    /** Total container height */
    containerHeight,
    /** Manually trigger recalculation */
    recalculate,
  };
}
