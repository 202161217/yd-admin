import { computed, ref, watch, onUnmounted } from "vue";
import type { ComputedRef, Ref } from "vue";
import type { TableRow } from "../types";

export interface TableVirtualEmit {
  (e: "scroll-end"): void;
}

export interface UseTableVirtualReturn {
  scrollContainer: Ref<HTMLElement | undefined>;
  scrollTop: Ref<number>;
  totalHeight: ComputedRef<number>;
  startIndex: ComputedRef<number>;
  visibleCount: ComputedRef<number>;
  visibleRows: ComputedRef<TableRow[]>;
  handleScroll: () => void;
}

export function useTableVirtual(
  getVirtualScroll: () => boolean,
  getRowHeight: () => number,
  getOverscan: () => number,
  getDisplayData: () => TableRow[],
  isRemote: () => boolean,
  isLoadMore: () => boolean,
  emit: TableVirtualEmit,
  getHeight?: () => string | number | undefined,
): UseTableVirtualReturn {
  const scrollContainer = ref<HTMLElement>();
  const scrollTop = ref(0);
  let rafId: number | null = null;
  const lastNonZeroHeight = ref(0);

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

  let resizeObserver: ResizeObserver | null = null;

  /** 把容器当前高度读进响应式镜像（无容器时记 0，由 visibleCount 回落 400） */
  function syncContainerHeight(): void {
    const el = scrollContainer.value;
    containerHeightRef.value = el ? el.clientHeight : 0;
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
          syncContainerHeight();
        });
        resizeObserver.observe(el);
      }
      // 无论有没有 ResizeObserver，都先同步一次当前高度
      syncContainerHeight();
    },
    { immediate: true },
  );

  const totalHeight = computed(() => {
    const current = getDisplayData().length * getRowHeight();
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
    return Math.max(0, Math.floor(scrollTop.value / getRowHeight()) - getOverscan());
  });

  const visibleCount = computed(() => {
    if (!getVirtualScroll()) return getDisplayData().length;
    // 高度取自响应式镜像（见 containerHeight）；镜像为 0 时回落 400，
    // 与「容器尚未就绪 / 不可见」的既有行为一致。
    const containerHeight = containerHeightRef.value || 400;
    return Math.ceil(containerHeight / getRowHeight()) + getOverscan() * 2;
  });

  // Cache visible rows to avoid re-slicing on every scroll frame
  let cachedStartIndex = -1;
  let cachedVisibleCount = -1;
  let cachedDataLength = -1;
  let cachedData: TableRow[] | null = null;
  let cachedResult: Array<TableRow & { __virtualIndex: number }> = [];

  const visibleRows = computed(() => {
    if (!getVirtualScroll()) return getDisplayData();
    const start = startIndex.value;
    const count = visibleCount.value;
    const data = getDisplayData();
    // Only re-slice when bounds, data length, or data reference change
    if (
      start === cachedStartIndex &&
      count === cachedVisibleCount &&
      data.length === cachedDataLength &&
      data === cachedData
    ) {
      return cachedResult;
    }
    cachedStartIndex = start;
    cachedVisibleCount = count;
    cachedDataLength = data.length;
    cachedData = data;
    cachedResult = data
      .slice(start, start + count)
      .map((row, idx) => ({ ...row, __virtualIndex: start + idx }));
    return cachedResult;
  });

  function handleScroll() {
    if (!scrollContainer.value) return;

    // Trigger load more immediately (no throttle) for responsiveness
    if (isRemote() && getVirtualScroll() && isLoadMore()) {
      const { scrollTop: st, scrollHeight, clientHeight } = scrollContainer.value;
      if (scrollHeight - st - clientHeight < 50) {
        emit("scroll-end");
      }
    }

    // Throttle scrollTop updates to once per frame
    if (rafId !== null) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      if (scrollContainer.value) {
        scrollTop.value = scrollContainer.value.scrollTop;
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
    totalHeight,
    startIndex,
    visibleCount,
    visibleRows,
    handleScroll,
  };
}
