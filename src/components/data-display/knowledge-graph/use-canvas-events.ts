import { ref, type Ref } from "vue";
import type { UseViewportReturn } from "./use-viewport";

/**
 * 画布交互：滚轮缩放、拖拽平移、空白点击
 *
 * 平移仅在点击空白背景时生效（实体节点的点击会 stop 冒泡）。
 */

export interface UseCanvasEventsParams {
  svgRef: Ref<SVGSVGElement | null>;
  viewport: UseViewportReturn;
  zoomable: Ref<boolean>;
  pannable: Ref<boolean>;
  onCanvasClick?: () => void;
}

export function useCanvasEvents(params: UseCanvasEventsParams) {
  const dragging = ref(false);
  let lastX = 0;
  let lastY = 0;

  // 触摸手势状态（与 pointer 事件分开，避免移动端冲突）
  let touchPanX = 0;
  let touchPanY = 0;
  let pinchPrevDist = 0;
  let pinchPrevMidX = 0;
  let pinchPrevMidY = 0;

  function handleWheel(e: WheelEvent): void {
    if (!params.zoomable.value) return;
    e.preventDefault();
    const svg = params.svgRef.value;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const ax = e.clientX - (rect.left || 0);
    const ay = e.clientY - (rect.top || 0);
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    params.viewport.zoomBy(factor, ax, ay);
  }

  function handlePointerDown(e: PointerEvent): void {
    // 触摸手势由专门的 touch 处理器接管，避免与单指平移/捏合冲突。
    if (e.pointerType === "touch") return;
    if (!params.pannable.value) return;
    dragging.value = true;
    lastX = e.clientX;
    lastY = e.clientY;
    const target = e.target as Element | null;
    target?.setPointerCapture?.(e.pointerId);
  }

  function handlePointerMove(e: PointerEvent): void {
    if (!dragging.value) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    params.viewport.panBy(dx, dy);
  }

  function handlePointerUp(e: PointerEvent): void {
    dragging.value = false;
    const target = e.target as Element | null;
    target?.releasePointerCapture?.(e.pointerId);
  }

  /**
   * pointercancel：系统手势（滚动/触摸板/笔中断）会取消指针序列，
   * pointerup 不会到来 —— 不复位则 dragging 卡在 true，
   * 后续任意 pointermove（未按键）都会持续平移画布。
   */
  function handlePointerCancel(e: PointerEvent): void {
    if (!dragging.value) return;
    dragging.value = false;
    const target = e.target as Element | null;
    target?.releasePointerCapture?.(e.pointerId);
  }

  function handleCanvasClick(): void {
    params.onCanvasClick?.();
  }

  // ── 触摸手势：单指平移、双指捏合缩放 + 双指平移 ──────────────
  function touchLocalAt(e: TouchEvent, i: number): { x: number; y: number } {
    const svg = params.svgRef.value;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const t = e.touches[i];
    if (!t) return { x: 0, y: 0 };
    return { x: t.clientX - (rect.left || 0), y: t.clientY - (rect.top || 0) };
  }

  function handleTouchStart(e: TouchEvent): void {
    if (e.touches.length === 1) {
      const p = touchLocalAt(e, 0);
      touchPanX = p.x;
      touchPanY = p.y;
    } else if (e.touches.length >= 2) {
      const a = touchLocalAt(e, 0);
      const b = touchLocalAt(e, 1);
      // 起始间距为 0（两指落在同一像素）时不能用 `|| 1` 把基数伪造为 1px：
      // 随后张开到 200px 就是 200 倍因子，`Math.min(maxZoom, 200)` 直接打满上限。
      // 0 在这里是「基准不可信」的哨兵，由 `handleTouchMove` 跳过缩放分支。
      pinchPrevDist = Math.hypot(a.x - b.x, a.y - b.y);
      pinchPrevMidX = (a.x + b.x) / 2;
      pinchPrevMidY = (a.y + b.y) / 2;
    }
  }

  function handleTouchMove(e: TouchEvent): void {
    if (!params.zoomable.value && !params.pannable.value) return;
    e.preventDefault(); // 阻止浏览器原生滚动/缩放，接管手势
    if (e.touches.length === 1 && params.pannable.value) {
      const p = touchLocalAt(e, 0);
      params.viewport.panBy(p.x - touchPanX, p.y - touchPanY);
      touchPanX = p.x;
      touchPanY = p.y;
    } else if (e.touches.length >= 2) {
      const a = touchLocalAt(e, 0);
      const b = touchLocalAt(e, 1);
      // 与 `handleTouchStart` 同口径：`dist` 为 0 表示这一帧两指仍重合，没有可信比例。
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      if (params.pannable.value) {
        params.viewport.panBy(midX - pinchPrevMidX, midY - pinchPrevMidY);
      }
      // `pinchPrevDist` 为 0（起始两指重合）或 `dist` 为 0（本帧仍重合）时
      // `dist / pinchPrevDist` 是 0/0 或 x/0，经 `Math.min(maxZoom, …)` 会落到
      // 上限或 NaN —— 本次手势的缩放必须整体跳过，只保留平移。
      if (params.zoomable.value && pinchPrevDist > 0 && dist > 0) {
        // zoomBy 锚点为 svg 局部屏幕坐标（相对 svg 左上角）
        params.viewport.zoomBy(dist / pinchPrevDist, midX, midY);
      }
      // 基准只接受可信值：本帧仍重合时保留 0，让下一帧继续走「只平移」分支，
      // 直到两指真正分开出现第一个正距离。
      pinchPrevDist = dist;
      pinchPrevMidX = midX;
      pinchPrevMidY = midY;
    }
  }

  function handleTouchEnd(e: TouchEvent): void {
    if (e.touches.length === 0) {
      pinchPrevDist = 0;
    } else if (e.touches.length === 1) {
      // 双指松开回到单指：重置平移基准，避免跳变
      const p = touchLocalAt(e, 0);
      touchPanX = p.x;
      touchPanY = p.y;
      pinchPrevDist = 0;
    }
  }

  return {
    dragging,
    handleWheel,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    handleCanvasClick,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  };
}
