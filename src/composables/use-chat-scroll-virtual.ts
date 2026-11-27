import { ref, computed, onUnmounted, type Ref, type ComputedRef } from "vue";

/** 解析索引 → 元素，供 ResizeObserver 动态测量（消费者可返回 null） */
export type ItemResolver = (index: number) => HTMLElement | null;

/** 条目稳定标识（如消息 id）；缺省时退化为按索引缓存 */
export type VirtualItemKey = string | number;

export interface ChatScrollVirtualOptions {
  /** 消息总数 */
  count: Ref<number> | ComputedRef<number>;
  /** 滚动容器元素 */
  container: Ref<HTMLElement | null> | ComputedRef<HTMLElement | null>;
  /**
   * 与索引对齐的稳定 key 列表。提供后高度缓存按 key 存取：
   * 删除/前插导致索引位移时，已测高度仍跟随其条目，不会错位。
   */
  keys?: Ref<readonly VirtualItemKey[]> | ComputedRef<readonly VirtualItemKey[]>;
  /** 上下各预留的缓冲条数，减少快速滚动白屏 */
  overscan?: number;
  /** 未测量时的估算条目高度（px） */
  estimatedItemHeight?: number;
}

/**
 * 变高列表虚拟滚动：通过已测高度缓存 + 估算高度累加定位可见窗口。
 * - 高度缓存 Map（key → height；无 keys 时 key 即索引），仅首次渲染时测量
 * - 滚动事件用 rAF 合帧，避免高频重算
 * - 前缀和缓存仅在 count / keys / 测量结果变化时重建（O(n)），
 *   滚动定位走二分（O(log n)），长列表高频滚动不退化
 */
export function useChatScrollVirtual(options: ChatScrollVirtualOptions) {
  const { count, container, keys } = options;

  /**
   * `overscan` / `estimatedItemHeight` 参与**除法、累加与前缀和**，而它们的类型是
   * `number` —— `NaN` / `Infinity` / 负数 / `0` 全是合法 `number`。同族的
   * `use-table-virtual`（`safeRowHeight()` / `getOverscan()`）、`list.vue` /
   * `tree-select.vue` / `tree` 的 `use-tree-virtual.ts` 都做了归一，这里此前是直接
   * 解构默认值，属于同族遗漏。实测（count=100）后果分两档：
   *
   * | 输入 | totalHeight | startIndex | endIndex | 渲染 |
   * | ---- | ----------- | ---------- | -------- | ---- |
   * | `estimatedItemHeight=0` | `0` | `96` | `3` | **空列表**（start > end） |
   * | `estimatedItemHeight=-50` | `-5000` | `96` | `99` | 前缀和为负，滚动定位全错 |
   * | `estimatedItemHeight=NaN` | `NaN` | `96` | `99` | spacer 高度 `NaNpx`（非法） |
   * | `overscan=NaN` | `12000` | `NaN` | `NaN` | **空列表**（`slice(NaN, NaN)`） |
   * | `overscan=-1` | `12000` | `1` | `-1` | **空列表** |
   *
   * `estimatedItemHeight=0` 时前缀和恒为 0，二分 `indexAtOffset` 一律落到末项，
   * `startIndex` 因此变成 `count-1-overscan`，而 `endIndex` 被 `overscan` 拉到负数 ——
   * 两者交叉，`slice(start, end)` 返回空数组。**没有任何报错**。
   *
   * `overscan` 的 `0` 是合法值（关闭预渲染），故下界取 0；
   * `estimatedItemHeight` 必须是正数（它有「每项至少这么高」的语义）。
   */
  const safeOverscan = (() => {
    const v = options.overscan;
    return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 3;
  })();
  const safeEstimatedItemHeight = (() => {
    const v = options.estimatedItemHeight;
    return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 120;
  })();

  const scrollTop = ref(0);
  const viewportHeight = ref(0);
  // 高度缓存：Map 本身非响应式，用版本号驱动 computed 失效
  const heights = new Map<VirtualItemKey, number>();
  const measuredVersion = ref(0);

  function cacheKeyOf(index: number): VirtualItemKey {
    // ⚠️ `keys?.value` 的 `?.` 只保护 `keys` 本身；当 keys 不传（类型为可选）时
    // `keys.value` 是 undefined，`undefined[index]` 会抛错。必须再跟一层 `?.`。
    return keys?.value?.[index] ?? index;
  }

  function heightAt(index: number): number {
    return heights.get(cacheKeyOf(index)) ?? safeEstimatedItemHeight;
  }

  /** 前缀和：prefix[i] = 前 i 项累计高度 */
  const prefix = computed(() => {
    void measuredVersion.value;
    const n = count.value;
    const arr: number[] = [];
    let acc = 0;
    for (let i = 0; i < n; i++) {
      arr.push(acc);
      acc += heightAt(i);
    }
    arr.push(acc);
    return arr;
  });

  /** 二分：首个满足 prefix[i+1] 越过（或触及）offset 的条目索引 */
  function indexAtOffset(offset: number, orEqual: boolean): number {
    const n = count.value;
    if (n === 0) return 0;
    const p = prefix.value;
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      const bottom = p[mid + 1] as number;
      if (orEqual ? bottom >= offset : bottom > offset) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  }

  const totalHeight = computed(() => prefix.value[count.value] ?? 0);

  const startIndex = computed(() => {
    void measuredVersion.value;
    return Math.max(0, indexAtOffset(scrollTop.value, false) - safeOverscan);
  });

  const endIndex = computed(() => {
    void measuredVersion.value;
    const limit = scrollTop.value + (viewportHeight.value || 0);
    // ⚠️ 下界必须**同时**兜住 `startIndex`：`overscan` 归一后这里已不会为负，
    // 但 `count` 为 0 或极端滚动位置仍可能出现 `end < start`，而消费方
    // `slice(start, end)` 对 `end < start` 一律返回空数组 —— 静默空白。
    // `use-table-virtual` 的 `Math.max(rawEnd, start + 1)` 是同一保护。
    return Math.min(
      Math.max(0, count.value - 1),
      Math.max(startIndex.value, indexAtOffset(limit, true) + safeOverscan),
    );
  });

  const topPad = computed(() => prefix.value[startIndex.value] ?? 0);
  const bottomPad = computed(() => {
    const total = totalHeight.value;
    return Math.max(0, total - (prefix.value[endIndex.value + 1] ?? total));
  });

  let rafId = 0;
  function sync() {
    const el = container.value;
    if (el) {
      scrollTop.value = el.scrollTop;
      viewportHeight.value = el.clientHeight;
    }
  }

  function onScroll() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      sync();
    });
  }

  /** 记录单条实测高度（按 key 缓存），仅在变化时写入，避免无谓触发 */
  function measureItem(index: number, el: HTMLElement | null) {
    if (!el) return;
    const h = el.getBoundingClientRect().height;
    const key = cacheKeyOf(index);
    if (h > 0 && heights.get(key) !== h) {
      heights.set(key, h);
      measuredVersion.value++;
      sync();
    }
  }

  // ===== ResizeObserver 动态测量：条目内容变化（如流式输出/图片加载）时自动更新缓存 =====
  let observer: ResizeObserver | null = null;
  // ⚠️ 必须可重置：`WeakSet` 没有 `clear()`，而 `stopObserving()` 会丢弃旧观察器。
  // 若不复位，重启后同一批**复用的**行元素仍被记为「已观察」→ 新观察器一个都接不上
  // （实测 stop→start + refresh 后 observe 调用数为 0），动态测量静默停摆。
  let observed = new WeakSet<HTMLElement>();
  let resolveItem: ItemResolver | null = null;

  function observeElement(index: number, el: HTMLElement) {
    el.dataset.ydVirtualIndex = String(index);
    if (!observer || observed.has(el)) return;
    observed.add(el);
    observer.observe(el);
  }

  /** 绑定元素并纳入 ResizeObserver 动态测量（替代一次性 measureItem） */
  function bindItem(index: number, el: HTMLElement | null) {
    if (!el) return;
    measureItem(index, el);
    observeElement(index, el);
  }

  function ensureObserver() {
    if (observer || typeof ResizeObserver === "undefined") return;
    observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        const idx = Number(el.dataset.ydVirtualIndex);
        if (Number.isNaN(idx)) continue;
        const key = cacheKeyOf(idx);
        const h = entry.borderBoxSize?.[0]?.blockSize ?? el.getBoundingClientRect().height;
        if (h > 0 && heights.get(key) !== h) {
          heights.set(key, h);
          measuredVersion.value++;
        }
      }
      sync();
    });
  }

  /** 启动观察器（需配合 bindItem 使用；SSR / 无 ResizeObserver 时静默降级） */
  function startObserving(resolver?: ItemResolver) {
    resolveItem = resolver ?? null;
    ensureObserver();
  }

  function stopObserving() {
    observer?.disconnect();
    observer = null;
    // 旧观察器的「已观察」记录随之作废，否则重启后同一批元素会被跳过
    observed = new WeakSet<HTMLElement>();
  }

  // ===== 滚动位置记忆（按 key 存取，切会话时恢复） =====
  const savedPositions = new Map<string, number>();
  function savePosition(key: string) {
    savedPositions.set(key, container.value?.scrollTop ?? scrollTop.value);
  }
  function restorePosition(key: string): number {
    const top = savedPositions.get(key);
    const el = container.value;
    if (top !== undefined && el) {
      el.scrollTop = top;
      sync();
    }
    return top ?? 0;
  }

  function refresh() {
    if (resolveItem && startIndex.value <= endIndex.value) {
      for (let i = startIndex.value; i <= endIndex.value; i++) {
        const el = resolveItem(i);
        if (el) observeElement(i, el);
      }
    }
    sync();
  }

  onUnmounted(() => {
    if (rafId) cancelAnimationFrame(rafId);
    stopObserving();
  });

  return {
    scrollTop,
    totalHeight,
    startIndex,
    endIndex,
    topPad,
    bottomPad,
    onScroll,
    measureItem,
    bindItem,
    startObserving,
    stopObserving,
    savePosition,
    restorePosition,
    refresh,
    /** 测试用：暴露高度缓存 */
    _heights: heights,
  };
}
