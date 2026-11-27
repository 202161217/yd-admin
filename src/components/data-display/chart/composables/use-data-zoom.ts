/**
 * DataZoom 缩放组合式（bar / line 图表）
 *
 * 支持：
 * - 鼠标框选缩放
 * - 程序化范围控制
 * - 重置
 */

import { ref, computed, watch, type Ref } from "vue";

export interface DataZoomOptions {
  /** 最小可见数据量 */
  minSpan?: number;
  /** 数据总量（响应式） */
  totalCount?: Ref<number>;
}

export function useDataZoom(options?: DataZoomOptions) {
  const totalCount = options?.totalCount ?? ref(0);

  const startIndex = ref(0);
  /**
   * ⚠️ 初始值必须跟住 `totalCount`，否则异步数据到达后可见范围停在 `[0, 0]`。
   *
   * 图表数据几乎总是异步的（挂载时 `[]`，请求回来才有内容），而 `endIndex` 只在
   * 这里求值一次。实测 `dataZoom` 打开时挂载于空数据、随后到达 100 条 ⇒
   * `endIndex` 仍是 0、`isZoomed` 变 `true` ⇒ 消费侧的 `slice(0, 0)` 返回空数组，
   * **整张图空白**，同时「重置缩放」按钮被误显示（看起来像用户自己缩过头）。
   * 只在「未处于缩放状态」时跟随：用户刷选出的窗口不能被新数据重置。
   */
  const endIndex = ref(totalCount.value);
  // 「上一次的数据总量」——用于区分「数据变长了」与「用户刷选过」
  let previousTotal = totalCount.value;
  watch(totalCount, (next) => {
    // 未缩放（起点为 0 且终点仍贴着上一次的总量）⇒ 可见范围整体跟随新数据
    if (startIndex.value === 0 && endIndex.value === previousTotal) {
      endIndex.value = next;
    }
    previousTotal = next;
  });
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
