import { ref, type Ref } from "vue";
import type { KgPoint, KgPositions } from "./types";
import { clientToWorld, entitiesInRect, type WorldTransform } from "./utils";

/**
 * 拖拽圈选（marquee multi-select）
 *
 * 在画布空白处按住拖拽画出矩形，松开时把矩形内的实体并入选中集合。
 * 支持反向拖拽（内部归一化）；按住 shift/ctrl 时为增量选择，否则替换选择。
 * 与「平移」互斥：仅在 `enabled`（multiple 模式）时生效。
 */

export interface UseMarqueeParams {
  svgRef: Ref<SVGSVGElement | null>;
  enabled: Ref<boolean>;
  transform: Ref<WorldTransform>;
  positions: Ref<KgPositions>;
  getSelectableIds: () => string[];
  /** 实体 id → 半径，用于含半径的 AABB 圈选命中（可选） */
  getRadii?: () => Map<string, number>;
  onSelect: (ids: string[], additive: boolean) => void;
}

export interface MarqueeRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function useMarquee(params: UseMarqueeParams) {
  const active = ref(false);
  const rect = ref<MarqueeRect | null>(null);
  let pointerId = -1;
  let additive = false;
  // 屏幕坐标起点：拖动距离按屏幕像素判定，不受缩放影响
  let downClientX = 0;
  let downClientY = 0;

  function worldPoint(e: PointerEvent): KgPoint | null {
    const svg = params.svgRef.value;
    if (!svg) return null;
    return clientToWorld(svg, e.clientX, e.clientY, params.transform.value);
  }

  /** 是否应该拦截本次 pointerdown（空白处 + 多选模式 + 主键） */
  function shouldStart(e: PointerEvent): boolean {
    if (!params.enabled.value) return false;
    if (e.button !== 0) return false;
    const target = e.target as Element | null;
    // 仅空白画布起圈选；实体/关系节点自带 @pointerdown.stop
    return !target?.closest?.("[data-kg-node]");
  }

  function handlePointerDown(e: PointerEvent): boolean {
    if (!shouldStart(e)) return false;
    const p = worldPoint(e);
    if (!p) return false;
    active.value = true;
    additive = e.shiftKey || e.ctrlKey || e.metaKey;
    rect.value = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
    pointerId = e.pointerId;
    downClientX = e.clientX;
    downClientY = e.clientY;
    (e.target as Element | null)?.setPointerCapture?.(e.pointerId);
    return true;
  }

  function handlePointerMove(e: PointerEvent): void {
    if (!active.value || e.pointerId !== pointerId) return;
    const p = worldPoint(e);
    if (!p || !rect.value) return;
    rect.value = { ...rect.value, x1: p.x, y1: p.y };
  }

  /**
   * 结束圈选并返回本次手势是否真的拖动过。
   *
   * 调用方据此抑制紧随 pointerup 到达的 click —— 浏览器在 pointerup 后
   * 仍会派发 click，而 `active` 此时已复位，无法用它判断「刚结束圈选」。
   */
  function handlePointerUp(e: PointerEvent): boolean {
    if (!active.value) return false;
    if (e.pointerId !== pointerId) return false;
    active.value = false;
    const current = rect.value;
    rect.value = null;
    (e.target as Element | null)?.releasePointerCapture?.(e.pointerId);

    if (!current) return false;
    const moved = Math.hypot(e.clientX - downClientX, e.clientY - downClientY) > 2;
    const ids = entitiesInRect(
      params.getSelectableIds(),
      params.positions.value,
      current,
      params.getRadii?.(),
    );
    params.onSelect(ids, additive);
    return moved;
  }

  function cancel(): void {
    active.value = false;
    rect.value = null;
    pointerId = -1;
  }

  return { active, rect, handlePointerDown, handlePointerMove, handlePointerUp, cancel };
}
