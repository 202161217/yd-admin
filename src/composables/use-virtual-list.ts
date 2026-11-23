/**
 * useVirtualList —— 固定行高的轻量虚拟滚动
 *
 * 适用于「等高的长列表」（transfer 双栏、select 下拉等）。与 `use-table-virtual`
 * 的区别：后者服务于表格（行列双向、动态行高、合并单元格），本 composable 只做
 * 单列固定行高，因此实现只有几十行、无副作用、可被任意列表复用。
 *
 * 设计取舍：
 * - **固定行高**（`itemHeight`）：可变行高需要测量每个元素，代价高且会随字体/
 *   图片加载漂移。等高列表用固定值即可，且能精确算出滚动位置。
 * - **上下 overscan**：视口外多渲染几行，滚动时避免白屏。
 * - 不做滚动事件节流 —— 计算是 O(1) 的纯算术，节流反而引入延迟感。
 *
 * @example
 * ```ts
 * const { visibleItems, offsetY, totalHeight, onScroll, containerRef } = useVirtualList({
 *   items: computed(() => filteredOptions.value),
 *   itemHeight: 32,
 *   buffer: 4,
 * });
 * ```
 */
import { computed, ref } from "vue";
import type { ComputedRef, Ref } from "vue";

export interface UseVirtualListOptions<T> {
  /** 数据源（响应式） */
  items: ComputedRef<T[]> | Ref<T[]>;
  /** 每项固定高度（px） */
  itemHeight: number;
  /** 视口外上下各多渲染几项（默认 4） */
  buffer?: number;
  /** 视口高度（px）；不传则用容器实测高度 */
  viewportHeight?: number;
}

export interface UseVirtualListReturn<T> {
  /** 容器 ref（挂到滚动元素上） */
  containerRef: Ref<HTMLElement | null>;
  /** 当前应渲染的条目（带原始索引） */
  visibleItems: ComputedRef<Array<{ item: T; index: number }>>;
  /** 内容区总高度（用于撑开滚动条） */
  totalHeight: ComputedRef<number>;
  /** 可见区偏移量（translateY 用） */
  offsetY: ComputedRef<number>;
  /** 绑定到容器的 scroll 事件 */
  onScroll: () => void;
  /** 当前滚动位置（px） */
  scrollTop: Ref<number>;
  /** 滚动到指定索引（供键盘导航使用） */
  scrollToIndex: (index: number, align?: "auto" | "center") => void;
}

/**
 * ⚠️ 三个数值参数都直接参与除法/乘法，必须归一。
 *
 * - `itemHeight = 0` → `Math.floor(scrollTop / 0)` 是 `Infinity`、`Math.ceil(viewport / 0)`
 *   也是 `Infinity`，`first = Infinity - buffer` 后 `min(length, Infinity)` 得 `length`，
 *   而 `first > last` ⇒ **整块列表空白**（实测 visibleItems 为 0，无任何报错）；
 * - `itemHeight = NaN` → `totalHeight` 是 `NaN`，同样 `visibleItems` 为 0；
 * - `buffer = NaN` → `first`/`last` 全 `NaN`，`for (let i = NaN; i < NaN;)` 一次都不循环；
 * - `buffer = -1` → `first = ... + 1`，**首项被剪掉**（实测 indices 从 1 开始）；
 * - `viewportHeight = NaN` → `viewport <= 0` 为 `false`，NaN 穿透退化判断，
 *   后续所有比较都 `false` ⇒ 空列表。
 *
 * 与 `use-table-virtual` / `use-tree-virtual` / `use-chat-scroll-virtual` 同口径：
 * 行高必须为正有限数（回落 32），buffer 取非负有限整数（回落 4），viewport 非有限回 0
 * （0 触发既有的「退化为全量渲染」安全分支）。
 */
export function useVirtualList<T>(options: UseVirtualListOptions<T>): UseVirtualListReturn<T> {
  const { items } = options;
  const containerRef = ref<HTMLElement | null>(null);
  const scrollTop = ref(0);

  const safeItemHeight = computed(() => {
    const v = options.itemHeight;
    return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 32;
  });
  // 下界 0：`buffer: 0` 是合法的「关闭预渲染」，只有负数/非有限值才回落 4
  const safeBuffer = computed(() => {
    const v = options.buffer;
    return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 4;
  });

  /** 实测视口高度；显式传入时优先（便于测试与 SSR） */
  function measuredViewport(): number {
    if (options.viewportHeight != null) {
      const v = options.viewportHeight;
      return typeof v === "number" && Number.isFinite(v) ? v : 0;
    }
    return containerRef.value?.clientHeight ?? 0;
  }

  const totalHeight = computed(() => items.value.length * safeItemHeight.value);

  const visibleItems = computed<Array<{ item: T; index: number }>>(() => {
    const list = items.value;
    if (list.length === 0) return [];
    const viewport = measuredViewport();
    // 视口高度为 0（尚未挂载 / happy-dom 无布局）时退化为全量渲染，
    // 避免「什么都看不见」——这比错误裁剪安全。
    if (viewport <= 0) return list.map((item, index) => ({ item, index }));

    const h = safeItemHeight.value;
    const buf = safeBuffer.value;
    const first = Math.max(0, Math.floor(scrollTop.value / h) - buf);
    // 下界兜住 first：`last <= first` 时 `slice` 语义是空数组（整块空白）
    const last = Math.max(
      first + 1,
      Math.min(list.length, first + Math.ceil(viewport / h) + buf * 2),
    );
    const out: Array<{ item: T; index: number }> = [];
    for (let i = first; i < last; i++) {
      const item = list[i];
      if (item !== undefined) out.push({ item, index: i });
    }
    return out;
  });

  const offsetY = computed(() => {
    const first = visibleItems.value[0];
    return first ? first.index * safeItemHeight.value : 0;
  });

  function onScroll() {
    scrollTop.value = containerRef.value?.scrollTop ?? 0;
  }

  function scrollToIndex(index: number, align: "auto" | "center" = "auto") {
    const el = containerRef.value;
    if (!el) return;
    const viewport = measuredViewport();
    const h = safeItemHeight.value;
    const itemTop = index * h;
    const itemBottom = itemTop + h;

    if (align === "center") {
      el.scrollTop = itemTop - viewport / 2 + h / 2;
    } else if (itemTop < el.scrollTop) {
      el.scrollTop = itemTop;
    } else if (itemBottom > el.scrollTop + viewport) {
      el.scrollTop = itemBottom - viewport;
    }
    scrollTop.value = el.scrollTop;
  }

  return { containerRef, visibleItems, totalHeight, offsetY, onScroll, scrollTop, scrollToIndex };
}
