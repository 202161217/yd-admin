import { ref } from "vue";
import type { WorldTransform } from "./utils";
import { computeFitToView, type BoundingBox, IDENTITY_TRANSFORM } from "./utils";

/**
 * 视口缩放/平移管理（Vue composable）
 *
 * 变换仅作用于内层 <g>（pan/zoom group），SVG 根自身不含变换；
 * 坐标换算时必须传入本 transform，不能传 IDENTITY_TRANSFORM。
 */

export interface UseViewportOptions {
  minZoom?: number;
  maxZoom?: number;
}

export function useViewport(options: UseViewportOptions = {}) {
  const minZoom = options.minZoom ?? 0.1;
  const maxZoom = options.maxZoom ?? 8;

  const transform = ref<WorldTransform>({ ...IDENTITY_TRANSFORM });
  const viewSize = ref({ width: 0, height: 0 });

  function setViewSize(width: number, height: number): void {
    viewSize.value = { width, height };
  }

  function clampScale(scale: number): number {
    return Math.min(maxZoom, Math.max(minZoom, scale));
  }

  /** 以视口内某点为锚点缩放 */
  function zoomBy(factor: number, anchorX?: number, anchorY?: number): void {
    const ax = anchorX ?? viewSize.value.width / 2;
    const ay = anchorY ?? viewSize.value.height / 2;
    const prev = transform.value;
    const nextScale = clampScale(prev.scale * factor);
    const realFactor = nextScale / prev.scale;
    // 锚点世界坐标保持不变
    transform.value = {
      scale: nextScale,
      x: ax - (ax - prev.x) * realFactor,
      y: ay - (ay - prev.y) * realFactor,
    };
  }

  function zoomIn(): void {
    zoomBy(1.2);
  }

  function zoomOut(): void {
    zoomBy(1 / 1.2);
  }

  function resetZoom(): void {
    transform.value = { ...IDENTITY_TRANSFORM };
  }

  function panBy(dx: number, dy: number): void {
    transform.value = {
      ...transform.value,
      x: transform.value.x + dx,
      y: transform.value.y + dy,
    };
  }

  /** 适配包围盒到视口 */
  function fitView(box: BoundingBox | null, padding = 40): void {
    const { width, height } = viewSize.value;
    transform.value = computeFitToView(box, width, height, padding);
  }

  /** 将某世界坐标居中到视口（focus 用） */
  function centerOn(worldX: number, worldY: number, targetScale?: number): void {
    const { width, height } = viewSize.value;
    const scale = targetScale ? clampScale(targetScale) : transform.value.scale;
    transform.value = {
      scale,
      x: width / 2 - worldX * scale,
      y: height / 2 - worldY * scale,
    };
  }

  return {
    transform,
    viewSize,
    setViewSize,
    zoomBy,
    zoomIn,
    zoomOut,
    resetZoom,
    panBy,
    fitView,
    centerOn,
  };
}

/** 视口 composable 返回值类型（供布局/交互模块复用） */
export type UseViewportReturn = ReturnType<typeof useViewport>;
