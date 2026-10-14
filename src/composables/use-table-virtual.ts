import { computed, ref, watch, onUnmounted } from "vue";
import type { ComputedRef, Ref } from "vue";
import type { TableRow } from "../types";
import { buildRowOffsets, findRowAtOffset } from "./table-row-height";

export interface TableVirtualEmit {
  (e: "scroll-end"): void;
}

export interface UseTableVirtualReturn {
  scrollContainer: Ref<HTMLElement | undefined>;
  scrollTop: Ref<number>;
  /** 滚动容器的横向偏移（横向虚拟滚动的输入） */
  scrollLeft: Ref<number>;
  /** 滚动容器的可视宽度镜像（横向虚拟滚动的输入；未知时为 0） */
  containerWidth: Ref<number>;
  totalHeight: ComputedRef<number>;
  startIndex: ComputedRef<number>;
  visibleCount: ComputedRef<number>;
  visibleRows: ComputedRef<TableRow[]>;
  /**
   * 变高行是否**生效**（= 显式开启 `autoRowHeight` **且** 虚拟滚动已开）。
   *
   * ⚠️ 与「`autoRowHeight` 传了 `true`」不是一回事：非虚拟模式下该能力无意义
   * （行不定位、不测量），必须一并判掉，否则表体会按自适应语义去掉固定行高。
   */
  autoRowHeight: ComputedRef<boolean>;
  /**
   * 上报某行的**实测高度**（表体在行元素挂载时调用）。
   * 非自适应模式 / 非法输入一律忽略。
   */
  measureRow: (index: number, height: number) => void;
  /**
   * 某行的顶边偏移（`scrollToRow` 等需要精确跳转的场景用）。
   * 非自适应模式退化为 `index × rowHeight`，与历史行为一致。
   */
  getRowOffset: (index: number) => number;
  handleScroll: () => void;
}

/** 共享空偏移表（非自适应模式下 `rowOffsets` 恒为它，避免每次新建数组） */
const EMPTY_OFFSETS: number[] = [0];

export function useTableVirtual(
  getVirtualScroll: () => boolean,
  getRowHeight: () => number,
  getOverscan: () => number,
  getDisplayData: () => TableRow[],
  isRemote: () => boolean,
  isLoadMore: () => boolean,
  emit: TableVirtualEmit,
  getHeight?: () => string | number | undefined,
  /**
   * 变高行（`autoRowHeight`）开关。
   *
   * ⚠️ 必须是**可选的第 9 个位置参数**而不是把前面改成 options 对象：
   * 既有调用点与 `tests/use-table-virtual.test.ts` 都按位置传参，改签名会波及全部用例。
   */
  getAutoRowHeight?: () => boolean,
): UseTableVirtualReturn {
  const scrollContainer = ref<HTMLElement>();
  const scrollTop = ref(0);
  const scrollLeft = ref(0);
  let rafId: number | null = null;
  const lastNonZeroHeight = ref(0);

  /**
   * 行高除数保护：非有限值或 ≤0 时按 1 计。
   *
   * ⚠️ `0` 在这里是**合法但致命**的输入：作为除数会得到 Infinity/NaN，
   *    `startIndex` / `visibleCount` 全变 Infinity → `slice(Infinity, Infinity)`
   *    恒为空数组 → 整表白屏。钳制是 domain 约束，不是「把 0 当缺省」。
   */
  const safeRowHeight = (): number => {
    const h = getRowHeight();
    return Number.isFinite(h) && h > 0 ? h : 1;
  };

  /**
   * 容器高度的**响应式镜像**。
   *
   * ⚠️ 不能直接读 `scrollContainer.value?.clientHeight`：DOM 尺寸不是响应式的，
   * 容器 resize（窗口缩放 / 侧栏折叠 / 内容变化）后 `visibleCount` 不会重算 ——
   * 表现为「视口变大，却仍只渲染原先那么多行」。
   * 这里由 ResizeObserver 把它镜像进 ref；无 ResizeObserver 的环境
   * （SSR / happy-dom）退化为「容器就绪时读一次 clientHeight」，与既有行为一致。
   */
  const containerHeightRef = ref(0);

  /** 容器宽度的响应式镜像（与高度同源；横向虚拟滚动要用它算可视列区间） */
  const containerWidth = ref(0);

  let resizeObserver: ResizeObserver | null = null;

  /** 把容器当前尺寸读进响应式镜像（无容器时记 0，由 visibleCount 回落 400） */
  function syncContainerSize(): void {
    const el = scrollContainer.value;
    containerHeightRef.value = el ? el.clientHeight : 0;
    containerWidth.value = el ? el.clientWidth : 0;
  }

  function disconnectObserver(): void {
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
  }

  // 容器 ref 由消费方（table.vue 的 `ref="scrollContainer"`）在挂载时赋值，
  // 故用 watch 而非 onMounted：既覆盖「挂载后才就绪」，也覆盖「容器被替换」。
  watch(
    scrollContainer,
    (el) => {
      disconnectObserver();
      if (el && typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => {
          syncContainerSize();
        });
        resizeObserver.observe(el);
      }
      // 无论有没有 ResizeObserver，都先同步一次当前尺寸
      syncContainerSize();
    },
    { immediate: true },
  );

  // ── 变高行（`autoRowHeight`）────────────────────────────────────────────────
  //
  // 固定行高时「第 i 行的位置」是一行乘法；变高行时位置只能靠**前缀和**，
  // 且「滚动到 scrollTop 时从第几行开始」必须二分（上万行时线性扫描每帧跑不起）。
  // 纯函数在 `table-row-height.ts`，这里只管「实测缓存的失效」与「滚动锚定」。

  /** 生效条件 = 显式开启 **且** 虚拟滚动已开（非虚拟模式下该能力无意义） */
  const autoRowHeight = computed(() => (getAutoRowHeight?.() ?? false) && getVirtualScroll());

  /**
   * 已实测的行高，键 = **行下标**。
   *
   * ⚠️ 故意用**普通 `Map`** 而不是 `reactive` / `ref`：滚动过程中会高频写入，
   * 逐键建立依赖的收益为零，统一用下面的 `heightVersion` 做一次粗粒度失效即可。
   */
  const measured = new Map<number, number>();

  /** 实测结果变化的版本号 —— 偏移表与 `visibleRows` 靠它失效 */
  const heightVersion = ref(0);

  /** 实测缓存当前对应的数据引用；换数据（排序 / 筛选 / 翻页）时实测缓存必须作废 */
  let measuredFor: TableRow[] | null = null;

  /**
   * 让实测缓存与当前数据对齐 —— 数据引用变了就整体作废。
   *
   * ⚠️⚠️ 必须**惰性**判断，绝不能写成 `watch(() => getDisplayData(), …)`：
   * `watch` 会在**创建时立即求值**数据源，而本 composable 在 `table.vue` 里的调用点
   * （`const virtualCtx = useTableVirtual(…)`）**早于** `displayData` 的声明
   * （它要到 `useTableDataPipeline` 返回后才被解构出来）→ 直接撞 TDZ：
   * `ReferenceError: Cannot access 'displayData' before initialization`。
   * 惰性判断只在真正要算偏移量时才读它，那时数据管线早已就绪。
   */
  function syncMeasuredData(data: TableRow[]): void {
    if (data === measuredFor) return;
    measuredFor = data;
    if (measured.size === 0) return;
    // ⚠️ 数据换了，「第 3 行」已经不是同一行了 —— 不清空会让新数据沿用旧行高，
    //    表现为「排序后行高错乱且再也测不回来」。
    measured.clear();
  }

  /**
   * 偏移表记忆化：键 = (数据引用, 版本号, 行数, 回落行高) —— 全都没变就不重建（O(n)）。
   *
   * ⚠️ 键里**必须**含数据引用：`measured` 是普通 `Map`、清空它不会改任何响应式状态，
   * 若只按「版本号 + 行数 + 回落行高」做键，换数据后（行数恰好相同）会命中旧缓存，
   * 拿到上一份数据算出来的偏移表。
   */
  let offsetsCache: {
    data: TableRow[];
    version: number;
    count: number;
    fallback: number;
    result: number[];
  } | null = null;

  /**
   * 当前的行位置前缀和（非自适应模式恒为 `EMPTY_OFFSETS`）。
   *
   * ⚠️ 它**不依赖 `scrollTop`** —— 滚动时不会重算，只有「实测结果变了 / 数据变了 /
   * `rowHeight` 变了」才重建。
   */
  function currentOffsets(): number[] {
    if (!autoRowHeight.value) return EMPTY_OFFSETS;
    // 读数据引用：既取行数，也让本函数成为 `displayData` 的**响应式读者**
    // （`rowOffsets` 因此会在换数据时自动重算，不需要额外的 watch —— 见 `syncMeasuredData`）
    const data = getDisplayData();
    const count = data.length;
    syncMeasuredData(data);
    const fallback = safeRowHeight();
    const version = heightVersion.value;
    const cached = offsetsCache;
    if (
      cached &&
      cached.data === data &&
      cached.version === version &&
      cached.count === count &&
      cached.fallback === fallback
    ) {
      return cached.result;
    }
    const result = buildRowOffsets(measured, count, fallback);
    offsetsCache = { data, version, count, fallback, result };
    return result;
  }

  /** 响应式包装：让 `totalHeight` / `visibleRows` 在实测结果或数据变化时重算 */
  const rowOffsets = computed(currentOffsets);

  /**
   * 自适应模式下的可见行区间 `[start, start + count)`。
   *
   * - 上界：视口顶部所在行 → 二分；
   * - 下界：视口底部所在行 → 二分（`-1` 让「底部恰好压在行边界」时不多渲染下一行）；
   * - 再各向两侧扩 `overscan`。
   */
  const adaptiveRange = computed(() => {
    const count = getDisplayData().length;
    if (!autoRowHeight.value || count === 0) return { start: 0, count: 0 };
    const offsets = rowOffsets.value;
    const viewport = containerHeightRef.value || 400;
    const top = scrollTop.value;
    const rawStart = findRowAtOffset(offsets, top);
    const rawEnd = findRowAtOffset(offsets, Math.max(top, top + viewport - 1)) + 1;
    const start = Math.max(0, rawStart - getOverscan());
    const end = Math.min(count, Math.max(rawEnd, start + 1) + getOverscan());
    return { start, count: end - start };
  });

  const totalHeight = computed(() => {
    const current = autoRowHeight.value
      ? (rowOffsets.value[rowOffsets.value.length - 1] ?? 0)
      : getDisplayData().length * safeRowHeight();
    if (current > 0) {
      lastNonZeroHeight.value = current;
      return current;
    }
    if (lastNonZeroHeight.value > 0) return lastNonZeroHeight.value;
    const h = getHeight?.();
    if (h != null) return typeof h === "number" ? h : parseFloat(String(h)) || 0;
    return 0;
  });

  const startIndex = computed(() => {
    if (!getVirtualScroll()) return 0;
    // ⚠️ 自适应走二分；非自适应**保留原公式**（除法取整），确保逐像素一致 ——
    //    两种算法在「行高恰好整除 / 视口底部压在边界」等相位上会差 1 行，
    //    统一成二分会让既有 251 行测试里多条精确断言改数。
    if (autoRowHeight.value) return adaptiveRange.value.start;
    return Math.max(0, Math.floor(scrollTop.value / safeRowHeight()) - getOverscan());
  });

  const visibleCount = computed(() => {
    if (!getVirtualScroll()) return getDisplayData().length;
    if (autoRowHeight.value) return adaptiveRange.value.count;
    // 高度取自响应式镜像（见 containerHeight）；镜像为 0 时回落 400，
    // 与「容器尚未就绪 / 不可见」的既有行为一致。
    const containerHeight = containerHeightRef.value || 400;
    return Math.ceil(containerHeight / safeRowHeight()) + getOverscan() * 2;
  });

  // Cache visible rows to avoid re-slicing on every scroll frame
  let cachedStartIndex = -1;
  let cachedVisibleCount = -1;
  let cachedDataLength = -1;
  let cachedData: TableRow[] | null = null;
  let cachedVersion = -1;
  let cachedAdaptive = false;
  let cachedResult: TableRow[] = [];

  const visibleRows = computed(() => {
    if (!getVirtualScroll()) return getDisplayData();
    const start = startIndex.value;
    const count = visibleCount.value;
    const data = getDisplayData();
    const version = heightVersion.value;
    const adaptive = autoRowHeight.value;
    // Only re-slice when bounds, data length, or data reference change
    // （变高行还要看实测版本：行的 `top` / `height` 会随实测结果变）
    if (
      start === cachedStartIndex &&
      count === cachedVisibleCount &&
      data.length === cachedDataLength &&
      data === cachedData &&
      version === cachedVersion &&
      adaptive === cachedAdaptive
    ) {
      return cachedResult;
    }
    cachedStartIndex = start;
    cachedVisibleCount = count;
    cachedDataLength = data.length;
    cachedData = data;
    cachedVersion = version;
    cachedAdaptive = adaptive;
    const fallback = safeRowHeight();
    const offsets = adaptive ? rowOffsets.value : null;
    cachedResult = data.slice(start, start + count).map((row, idx) => {
      const i = start + idx;
      if (!offsets) {
        return {
          ...row,
          __virtualIndex: i,
          __virtualTop: i * fallback,
          __virtualHeight: fallback,
        };
      }
      return {
        ...row,
        __virtualIndex: i,
        __virtualTop: offsets[i] ?? 0,
        __virtualHeight: (offsets[i + 1] ?? 0) - (offsets[i] ?? 0),
      };
    });
    return cachedResult;
  });

  /**
   * 上报实测行高（表体在行元素挂载时调用）。
   *
   * 关键点：**滚动锚定**。测量会改变前缀和 → 视口内的内容会整体上/下跳。
   * 做法是先把「当前视口顶部那一行」在视口内的相对位置记下来，重算偏移表后把
   * `scrollTop` 补回去，让那一行**原地不动**。
   */
  function measureRow(index: number, height: number): void {
    if (!autoRowHeight.value) return;
    // ⚠️ 必须判 `> 0`：行元素刚挂载时可能还没布局（量到 0），当成真实高度会把偏移表算塌。
    if (!(height > 0)) return;
    if (index < 0 || index >= getDisplayData().length) return;
    const prev = measured.get(index);
    // ⚠️ 容差 0.5px：亚像素抖动（浏览器缩放 / 小数高度）会不断触发重算 + 重排，
    //    表现为「滚动时持续抖动」。实测值一旦稳定就必须停止。
    if (prev != null && Math.abs(prev - height) < 0.5) return;

    const before = currentOffsets();
    const anchorIndex = findRowAtOffset(before, scrollTop.value);
    const anchorDelta = scrollTop.value - (before[anchorIndex] ?? 0);

    measured.set(index, height);
    heightVersion.value += 1;

    const el = scrollContainer.value;
    if (!el) return;
    const next = (currentOffsets()[anchorIndex] ?? 0) + anchorDelta;
    if (Math.abs(next - el.scrollTop) > 0.5) {
      el.scrollTop = next;
      scrollTop.value = next;
    }
  }

  /** 某行的顶边偏移（跳转用） */
  function getRowOffset(index: number): number {
    const clamped = Math.max(0, Math.min(index, getDisplayData().length));
    if (!autoRowHeight.value) return clamped * safeRowHeight();
    return currentOffsets()[clamped] ?? 0;
  }

  function handleScroll() {
    if (!scrollContainer.value) return;

    // Throttle scroll state updates (and the load-more trigger) to once per frame.
    // ⚠️ 触底判定**必须并入这个 rAF 分支**：scroll 事件的频率高于帧率，
    //    在事件回调里立即 `emit("scroll-end")` 会让「加载更多」在一帧内连发
    //    多个请求（远端重复取数）。与 scrollTop 同频即可避免。
    if (rafId !== null) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      const el = scrollContainer.value;
      if (!el) return;
      scrollTop.value = el.scrollTop;
      scrollLeft.value = el.scrollLeft;

      // Trigger load more once per frame for responsiveness
      if (isRemote() && getVirtualScroll() && isLoadMore()) {
        const { scrollTop: st, scrollHeight, clientHeight } = el;
        if (scrollHeight - st - clientHeight < 50) {
          emit("scroll-end");
        }
      }
    });
  }

  onUnmounted(() => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    disconnectObserver();
  });

  return {
    scrollContainer,
    scrollTop,
    scrollLeft,
    containerWidth,
    totalHeight,
    startIndex,
    visibleCount,
    visibleRows,
    autoRowHeight,
    measureRow,
    getRowOffset,
    handleScroll,
  };
}
