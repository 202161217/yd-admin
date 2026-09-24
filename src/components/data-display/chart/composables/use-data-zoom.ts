/**
 * DataZoom 缩放组合式（bar / line 图表）
 *
 * 支持：
 * - 鼠标框选缩放
 * - 程序化范围控制
 * - 重置
 */

import { ref, computed, type Ref } from "vue";

export interface DataZoomOptions {
  /** 最小可见数据量 */
  minSpan?: number;
  /** 最大可见数据量 */
  maxSpan?: number;
  /** 数据总量（响应式） */
  totalCount?: Ref<number>;
}

export function useDataZoom(options?: DataZoomOptions) {
  const totalCount = options?.totalCount ?? ref(0);

  const startIndex = ref(0);
  const endIndex = ref(totalCount.value);
  const isDragging = ref(false);
  const dragStartPx = ref(0);
  const dragEndPx = ref(0);

  const minSpan = options?.minSpan ?? 2;

  /** 当前可见范围 */
  const visibleRange = computed(() => ({
    start: Math.max(0, Math.min(startIndex.value, endIndex.value)),
    end: Math.min(totalCount.value, Math.max(startIndex.value, endIndex.value)),
  }));

  /** 是否处于缩放状态 */
  const isZoomed = computed(() => startIndex.value > 0 || endIndex.value < totalCount.value);

  /** 可见数据数量 */
  const visibleCount = computed(() => visibleRange.value.end - visibleRange.value.start);

  /** 拖动选择区域（像素） */
  const dragRect = computed(() => {
    if (!isDragging.value) return null;
    return {
      x: Math.min(dragStartPx.value, dragEndPx.value),
      width: Math.abs(dragEndPx.value - dragStartPx.value),
    };
  });

  function getDragRect() {
    return dragRect.value;
  }

  function zoomTo(start: number, end: number) {
    const span = Math.max(minSpan, end - start);
    const clampedEnd = Math.min(totalCount.value, start + span);
    const clampedStart = Math.max(0, clampedEnd - span);
    startIndex.value = clampedStart;
    endIndex.value = clampedEnd;
  }

  function reset() {
    startIndex.value = 0;
    endIndex.value = totalCount.value;
  }

  // ====== 鼠标拖拽刷选 ======

  function brushStart(xPx: number) {
    isDragging.value = true;
    dragStartPx.value = xPx;
    dragEndPx.value = xPx;
  }

  function brushMove(xPx: number) {
    if (!isDragging.value) return;
    dragEndPx.value = xPx;
  }

  function brushEnd(chartWidth: number) {
    if (!isDragging.value) return;
    isDragging.value = false;

    const minX = Math.min(dragStartPx.value, dragEndPx.value);
    const maxX = Math.max(dragStartPx.value, dragEndPx.value);
    const spanPx = maxX - minX;

    // 小于 20px 的拖动视为点击，不缩放
    if (spanPx < 20) return;

    const ratioStart = minX / chartWidth;
    const ratioEnd = maxX / chartWidth;
    const s = Math.round(ratioStart * totalCount.value);
    const e = Math.round(ratioEnd * totalCount.value);
    zoomTo(s, e);
  }

  return {
    /** 缩放起始索引 */
    startIndex,
    /** 缩放结束索引 */
    endIndex,
    /** 计算后的可见范围 */
    visibleRange,
    /** 可见数据量 */
    visibleCount,
    /** 是否处于缩放激活状态 */
    isZoomed,
    /** 正在拖拽选择的像素覆盖 */
    dragRect,
    getDragRect,
    /** 程序化缩放到指定范围 */
    zoomTo,
    /** 重置缩放 */
    reset,
    /** 开始拖拽刷选 */
    brushStart,
    /** 拖拽移动 */
    brushMove,
    /** 结束拖拽刷选 */
    brushEnd,
  };
}
