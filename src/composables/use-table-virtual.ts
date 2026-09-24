import { computed, ref, onUnmounted } from "vue";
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
    const containerHeight = scrollContainer.value?.clientHeight || 400;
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
