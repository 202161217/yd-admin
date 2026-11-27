import { ref, watch, nextTick, type Ref, onUnmounted } from "vue";
import { useResizeObserver } from "./use-resize-observer";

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
 * 布局可靠性三件套（2026-11 重构）：
 * 1. **RO 观察目标跟随当前弹层容器** —— observe 是单目标替换语义，每次布局成功后
 *    对当前 container 补挂观察（弹层随 v-if 反复挂卸，此前只在菜单 setup 时 observe 过一次，
 *    目标永远为 null，观察从未生效）。
 * 2. **两遍布局** —— 首遍测量发生在卡片仍是「容器全宽」的静态流布局下，应用
 *    position/width 后下一帧复测真实列高，漂移超阈值则以新输入重排（轮数有上限防振荡）。
 * 3. **reset()** —— 弹层关闭时清空定位与快照，杜绝切换子菜单时首帧串用上一菜单的布局。
 *
 * ⚠️ containerRef 的实参来自 menu.vue 顶层 `v-for` 内的模板 ref —— Vue 会把它绑定成
 * **元素数组**（v-for ref 语义），调用方必须先归一化（见 use-menu-interactive 的
 * masonryContainer），否则 clientWidth 为 undefined、列宽为 NaN，布局静默失效。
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
  const { containerRef, itemCount } = options;
  /**
   * ⚠️ 两个 gap 与 `columnCount` 都直接参与列宽与列高累加，必须归一：
   * `columnGap=NaN` ⇒ `columnWidth` 为 `NaN` ⇒ 每个卡片的 `left`/`width` 全 `NaN`
   * （masonry 布局整块消失，控制台无报错）；`rowGap=NaN` 同理污染 `containerHeight`。
   * `?? ` 兜不住 `NaN`（它被当成有效值），所以必须显式判有限数。
   */
  const gapOf = (v: number | undefined): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 16;
  const columnGap = gapOf(options.columnGap);
  const rowGap = gapOf(options.rowGap);
  const columnCountRaw = options.columnCount ?? 4;
  // Unwrap Ref<number> or use number directly
  const getColumnCount = (): number => {
    const raw =
      typeof columnCountRaw === "object" && "value" in columnCountRaw
        ? columnCountRaw.value
        : columnCountRaw;
    return typeof raw === "number" && Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 4;
  };

  // State
  const positions = ref<MasonryPosition[]>([]);
  const containerHeight = ref(0);

  // ResizeObserver：容器尺寸变化（滚动条出现/消失、外部改宽）时走复测重排
  const resizeObserver = useResizeObserver(() => {
    requestLayoutPass();
  });

  /** RO 当前观察的元素：仅在目标变化时调用 observe，避免反复断开/重建 observer 实例 */
  let observedElement: Element | null = null;
  /** 两遍布局复测的 rAF 句柄 */
  let verifyFrame: number | null = null;
  /** 复测已执行轮数（外部触发布局时归零；上限防止测量↔重排振荡死循环） */
  let verifyRounds = 0;
  const VERIFY_MAX_ROUNDS = 2;
  /** 最近一次布局的输入快照，复测时用于判断漂移 */
  let lastHeights: number[] = [];
  let lastContainerWidth = 0;

  function ensureObserved(container: Element): void {
    if (observedElement === container) return;
    resizeObserver.observe(container);
    observedElement = container;
  }

  function cancelVerify(): void {
    if (verifyFrame !== null) {
      if (typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(verifyFrame);
      }
      verifyFrame = null;
    }
  }

  function scheduleVerify(): void {
    if (typeof requestAnimationFrame !== "function") return;
    if (verifyFrame !== null) return; // 已有待执行的复测
    verifyFrame = requestAnimationFrame(() => {
      verifyFrame = null;
      verifyLayout();
    });
  }

  /**
   * 纯函数：给定各项高度，按最短列优先放置并计算容器总高。
   * 列宽永远铺满容器宽（columns stretch），不存在右侧空列。
   */
  function computeLayout(
    itemHeights: number[],
    cols: number,
    containerWidth: number,
  ): { positions: MasonryPosition[]; height: number } {
    if (cols <= 0 || itemHeights.length === 0) return { positions: [], height: 0 };
    const availableWidth = containerWidth - (cols - 1) * columnGap;
    // `clientWidth` 在读到时为 0 不是罕见情况（`display:none`、`v-if` 弹层刚挂载的
    // 首帧、被测容器尚未布局），而 0 宽会让 columnWidth 变负数 ⇒ 每个卡片渲染出
    // `width: -4px` / `left: 4px`（浏览器丢弃非法宽度，卡片退回自然尺寸后绝对定位
    // 叠成一堆），控制台无任何报错。宁可先不布局，等 RO/rAF 拿到有效宽度再排。
    if (!(availableWidth > 0)) return { positions: [], height: 0 };
    const columnWidth = Math.floor(availableWidth / cols);
    if (!(columnWidth > 0)) return { positions: [], height: 0 };
    const columnHeights = Array.from({ length: cols }).fill(0) as number[];
    const result: MasonryPosition[] = [];
    for (const itemHeight of itemHeights) {
      const minHeight = Math.min(...columnHeights);
      const shortestColumnIndex = columnHeights.indexOf(minHeight);
      result.push({
        top: minHeight,
        left: shortestColumnIndex * (columnWidth + columnGap),
        width: columnWidth,
      });
      columnHeights[shortestColumnIndex] = minHeight + itemHeight + rowGap;
    }
    return { positions: result, height: Math.max(...columnHeights) };
  }

  /**
   * 测量容器内各卡片并写入布局（首遍与「空布局补测」共用）。
   * @param followUp 是否在写入后安排一次复测（首遍需要；复测内的补测不再自排，防自激）
   * @returns 是否产出了有效定位（容器尚不可测时为 false）
   */
  function measureAndApply(container: HTMLElement, followUp: boolean): boolean {
    const items = Array.from(container.querySelectorAll<HTMLElement>(".yd-menu__dropdown-group"));
    if (items.length === 0) {
      positions.value = [];
      containerHeight.value = 0;
      return false;
    }
    lastHeights = items.map((el) => el.offsetHeight);
    lastContainerWidth = container.clientWidth;
    const layout = computeLayout(lastHeights, getColumnCount(), lastContainerWidth);
    positions.value = layout.positions;
    containerHeight.value = layout.height;
    // 观察目标跟随当前弹层容器（弹层随 v-if 反复挂卸，元素每次都是新的）
    ensureObserved(container);
    if (followUp) requestLayoutPass();
    return layout.positions.length > 0;
  }

  /**
   * 两遍布局的第二遍：首遍测量时卡片还处于静态流布局（容器全宽），
   * 应用 position/width 后同一帧内高度可能变化，下一帧复测真实列高；
   * 高度/容器宽/列数任一漂移则以新输入重排。
   */
  function verifyLayout(): void {
    const container = containerRef.value;
    if (!container || itemCount.value === 0) return;

    // 首遍若因容器尚不可测（clientWidth=0，弹层刚挂载）产出空布局，RO 到货后必须
    // 补一次完整测量，否则下面的漂移复测会因空 positions 直接退出，布局永远停在空白。
    if (positions.value.length === 0) {
      // 仍不可测就不排后续，避免「0 宽 → 补测 → 仍 0 宽」的 rAF 自激循环
      if (measureAndApply(container, false)) requestLayoutPass();
      return;
    }

    const items = Array.from(container.querySelectorAll<HTMLElement>(".yd-menu__dropdown-group"));
    // 结构变化（组数与已布位置数不符）交给 watch(itemCount) 走完整重算，这里不处理
    if (items.length !== positions.value.length) return;

    const cols = getColumnCount();
    const containerWidth = container.clientWidth;
    const freshHeights = items.map((el) => el.offsetHeight);
    const drifted =
      freshHeights.length !== lastHeights.length ||
      freshHeights.some((h, i) => Math.abs(h - (lastHeights[i] ?? 0)) > 1) ||
      containerWidth !== lastContainerWidth;
    lastHeights = freshHeights;
    lastContainerWidth = containerWidth;

    if (drifted) {
      const layout = computeLayout(freshHeights, cols, containerWidth);
      positions.value = layout.positions;
      containerHeight.value = layout.height;
      if (verifyRounds < VERIFY_MAX_ROUNDS - 1) {
        verifyRounds += 1;
        scheduleVerify();
      }
    }
  }

  /** 外部触发布局：归零复测轮数后安排一次复测 */
  function requestLayoutPass(): void {
    verifyRounds = 0;
    scheduleVerify();
  }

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
    measureAndApply(container, true);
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
   * Reset layout state（弹层关闭时调用）：
   * 清空定位/高度与测量快照，取消待执行复测，杜绝下一菜单首帧串用旧布局。
   */
  function reset(): void {
    cancelVerify();
    verifyRounds = 0;
    lastHeights = [];
    lastContainerWidth = 0;
    positions.value = [];
    containerHeight.value = 0;
  }

  // Watch for item count changes
  watch(itemCount, () => {
    void nextTick(() => {
      calculatePositions();
    });
  });

  // Setup initial calculation on mount（此时弹层容器通常尚不存在，真正挂接在每次布局时完成）
  void nextTick(() => {
    calculatePositions();
  });

  // Cleanup on unmount
  onUnmounted(() => {
    cancelVerify();
    observedElement = null;
    resizeObserver.disconnect();
  });

  return {
    /** Positions for each item */
    positions,
    /** Total container height */
    containerHeight,
    /** Manually trigger recalculation */
    recalculate,
    /** Clear layout state (call when the popup closes) */
    reset,
  };
}
