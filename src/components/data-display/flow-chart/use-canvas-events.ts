import { computed, toValue, type MaybeRefOrGetter, type Ref } from "vue";
import type { FlowNode } from "./types";
import {
  clientToSvg,
  IDENTITY_TRANSFORM,
  svgRootToWorld,
  getNodeWidth,
  getNodeHeight,
  getNodeX,
  getNodeY,
  type WorldTransform,
} from "./utils";

/**
 * Canvas-level mouse event handlers: pan, wheel zoom, rubber band selection,
 * double-click reset, and connection creation target highlight.
 *
 * Extracted from flow-chart.vue to reduce main component size.
 */
export interface CanvasEventsOptions {
  // Refs
  svgRef: Ref<SVGSVGElement | null>;
  zoom: Ref<number>;
  panX: Ref<number>;
  panY: Ref<number>;
  isPanning: Ref<boolean>;
  panStartX: Ref<number>;
  panStartY: Ref<number>;
  selectionBox: Ref<{ startX: number; startY: number; endX: number; endY: number } | null>;
  isSelectionBoxActive: Ref<boolean>;
  connectionTargetNodeId: Ref<string | null>;
  displayNodes: Ref<FlowNode[]>;
  // Props（事件回调中读取，一律支持响应式传入：ComputedRef / getter / 字面量）
  readonly: MaybeRefOrGetter<boolean>;
  editable: MaybeRefOrGetter<boolean>;
  pannable: MaybeRefOrGetter<boolean>;
  autoFit: MaybeRefOrGetter<boolean>;
  /**
   * 当前 pan/zoom：框选命中测试需把根空间的选区框换算到世界坐标。缺省按恒等变换处理。
   * autoFit 模式下变换 `<g>` 不带 transform，调用方须传 IDENTITY_TRANSFORM。
   */
  worldTransform?: MaybeRefOrGetter<WorldTransform>;
  zoomable: MaybeRefOrGetter<boolean>;
  minZoom: MaybeRefOrGetter<number>;
  maxZoom: MaybeRefOrGetter<number>;
  // Callbacks
  clearSelection: () => void;
  selectNodes: (ids: string[], ctrlKey: boolean) => void;
  updateConnectionPosition: (x: number, y: number) => void;
  isConnectionActive: () => boolean;
}

export interface CanvasEventsReturn {
  handleWheel: (e: WheelEvent) => void;
  handleSvgMouseDown: (e: MouseEvent) => void;
  handleSvgMouseMove: (e: MouseEvent) => void;
  handleSvgMouseUp: () => void;
  handleSvgDblClick: (e: MouseEvent) => void;
  handleTouchStart: (e: TouchEvent) => void;
  handleTouchMove: (e: TouchEvent) => void;
  handleTouchEnd: (e: TouchEvent) => void;
}

export function useCanvasEvents(opts: CanvasEventsOptions): CanvasEventsReturn {
  const {
    svgRef,
    zoom,
    panX,
    panY,
    isPanning,
    panStartX,
    panStartY,
    selectionBox,
    isSelectionBoxActive,
    displayNodes,
    clearSelection,
    selectNodes,
  } = opts;
  // 以下开关/阈值均在事件回调中读取，需保持响应式（历史上曾因传入 ComputedRef 被恒真判定）
  const editable = computed(() => toValue(opts.editable));
  const pannable = computed(() => toValue(opts.pannable));
  const zoomable = computed(() => toValue(opts.zoomable));
  const readonly = computed(() => toValue(opts.readonly));
  const autoFit = computed(() => toValue(opts.autoFit));
  const minZoom = computed(() => toValue(opts.minZoom));
  const maxZoom = computed(() => toValue(opts.maxZoom));

  // Touch gesture state
  let touchStartDistance = 0;
  let touchStartZoom = 1;
  let touchStartPanX = 0;
  let touchStartPanY = 0;
  let touchStartMidX = 0;
  let touchStartMidY = 0;
  let isTouchPanning = false;

  /**
   * 事件坐标 → SVG 根用户空间（选区框记录/渲染所在空间）。
   * 无 CTM 环境（happy-dom）回退 rect 平移，与 utils 的 clientToWorld 同规则。
   */
  function eventToSvgRoot(e: MouseEvent): { x: number; y: number } {
    const svgEl = svgRef.value;
    if (!svgEl) return { x: e.clientX, y: e.clientY };
    const root = clientToSvg(svgEl, e.clientX, e.clientY);
    if (root) return root;
    const rect = svgEl.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function getTouchDistance(t1: Touch, t2: Touch): number {
    const dx = t1.clientX - t2.clientX;
    const dy = t1.clientY - t2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function getTouchMidpoint(t1: Touch, t2: Touch, rect: DOMRect): { x: number; y: number } {
    return {
      x: (t1.clientX + t2.clientX) / 2 - rect.left,
      y: (t1.clientY + t2.clientY) / 2 - rect.top,
    };
  }

  function handleWheel(e: WheelEvent) {
    if (!zoomable.value || autoFit.value) return;
    // 不能靠模板 `.prevent`：修饰符在调用处理器之前就无条件 preventDefault，
    // 会让上面这条守卫失效（不可缩放时仍吞掉页面滚动/手势缩放）。
    e.preventDefault();
    const rect = (e.currentTarget as SVGElement).getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY > 0 ? 1 / 1.15 : 1.15;
    const newZoom = Math.max(minZoom.value, Math.min(maxZoom.value, zoom.value * factor));
    // Zoom toward mouse position
    panX.value = mx - (mx - panX.value) * (newZoom / zoom.value);
    panY.value = my - (my - panY.value) * (newZoom / zoom.value);
    zoom.value = newZoom;
  }

  function handleSvgMouseDown(e: MouseEvent) {
    if (readonly.value) return;

    // Middle-click always pans
    if (e.button === 1) {
      isPanning.value = true;
      panStartX.value = e.clientX - panX.value;
      panStartY.value = e.clientY - panY.value;
      return;
    }

    // Only handle left-click for other actions
    if (e.button !== 0) return;

    // Check if clicking on a node
    const target = e.target as HTMLElement;
    const isNode = target.closest("[data-node-id]");

    if (!isNode && pannable.value && !autoFit.value) {
      // Start panning if shift is held, otherwise start selection box
      if (e.shiftKey) {
        isPanning.value = true;
        panStartX.value = e.clientX - panX.value;
        panStartY.value = e.clientY - panY.value;
      } else if (editable.value) {
        // 选区框在 SVG 根空间记录并渲染：无 svg 元素时既无从换算也无从绘制，直接跳过
        if (!svgRef.value) return;
        // Start rubber band selection
        const start = eventToSvgRoot(e);
        selectionBox.value = {
          startX: start.x,
          startY: start.y,
          endX: start.x,
          endY: start.y,
        };
        isSelectionBoxActive.value = true;

        // Clear selection unless Ctrl is held
        if (!e.ctrlKey && !e.metaKey) {
          clearSelection();
        }
      } else {
        isPanning.value = true;
        panStartX.value = e.clientX - panX.value;
        panStartY.value = e.clientY - panY.value;
      }
    }
  }

  function handleSvgMouseMove(e: MouseEvent) {
    if (isPanning.value) {
      panX.value = e.clientX - panStartX.value;
      panY.value = e.clientY - panStartY.value;
    }

    // Update rubber band selection
    if (isSelectionBoxActive.value && selectionBox.value && svgRef.value) {
      const end = eventToSvgRoot(e);
      selectionBox.value.endX = end.x;
      selectionBox.value.endY = end.y;
    }
  }

  function handleSvgMouseUp() {
    isPanning.value = false;

    // Complete rubber band selection
    if (isSelectionBoxActive.value && selectionBox.value && editable.value) {
      const box = selectionBox.value;
      const rootMinX = Math.min(box.startX, box.endX);
      const rootMaxX = Math.max(box.startX, box.endX);
      const rootMinY = Math.min(box.startY, box.endY);
      const rootMaxY = Math.max(box.startY, box.endY);

      // Only select if the box has meaningful size (not a click)
      if (rootMaxX - rootMinX > 5 || rootMaxY - rootMinY > 5) {
        // 选区框记录在 SVG 根空间，节点坐标在世界空间：换算后再做包含判定
        const t = toValue(opts.worldTransform) ?? IDENTITY_TRANSFORM;
        const min = svgRootToWorld(rootMinX, rootMinY, t);
        const max = svgRootToWorld(rootMaxX, rootMaxY, t);

        // Find nodes within the selection box
        const selectedIds: string[] = [];
        for (const node of displayNodes.value) {
          // `node.width || 120` 兜不住 `Infinity` / 负数 → 命中区中心偏出节点，框选失灵。
          // 坐标同理：`node.x` 为 NaN 时两个 `>=` / `<=` 比较恒 false ⇒ 该节点永远框不中。
          const w = getNodeWidth(node);
          const h = getNodeHeight(node);
          const nodeCx = getNodeX(node) + w / 2;
          const nodeCy = getNodeY(node) + h / 2;

          if (nodeCx >= min.x && nodeCx <= max.x && nodeCy >= min.y && nodeCy <= max.y) {
            selectedIds.push(node.id);
          }
        }

        if (selectedIds.length > 0) {
          selectNodes(selectedIds, false);
        }
      }

      selectionBox.value = null;
      isSelectionBoxActive.value = false;
    }
  }

  /** Double-click on canvas (not on a node) resets zoom to 100% */
  function handleSvgDblClick(e: MouseEvent) {
    const target = e.target as HTMLElement;
    if (target.closest("[data-node-id]")) return;
    zoom.value = 1;
    panX.value = 0;
    panY.value = 0;
  }

  /** Touch start: single finger pan or two finger pinch start */
  function handleTouchStart(e: TouchEvent) {
    if (readonly.value || autoFit.value) return;
    // 平移与缩放是两个独立开关：pannable=false 时仍应允许双指捏合缩放
    if (!pannable.value && !zoomable.value) return;

    const touches = e.touches;
    const svgEl = svgRef.value;
    if (!svgEl) return;

    if (touches.length === 1 && pannable.value) {
      // Single finger: start pan
      isTouchPanning = true;
      panStartX.value = touches[0]!.clientX - panX.value;
      panStartY.value = touches[0]!.clientY - panY.value;
    } else if (touches.length === 2 && zoomable.value) {
      // Two finger: start pinch zoom
      isTouchPanning = false;
      const rect = svgEl.getBoundingClientRect();
      // 起始间距过小 ⇒ 本次手势不进入 pinch。
      //
      // 两指落在同一点（或移动端把触点量化到同一像素）时起始距离是 0，
      // `currentDistance / 0` 得到 `Infinity`，经 `Math.min(maxZoom, Infinity)`
      // 直接跳到缩放上限 —— 用户只是把双指放开，视图却瞬间放大到最大。
      // 也不能简单地把基数夹到 1px：从 1px 张开到 200px 仍是 200 倍，同样打满上限。
      // 正确的语义是「起点不可信 ⇒ 这次手势只平移、不缩放」，由 `touchStartDistance = 0`
      // 作为哨兵值，`handleTouchMove` 见到 0 就跳过缩放分支。
      touchStartDistance = getTouchDistance(touches[0]!, touches[1]!);
      touchStartZoom = zoom.value;
      touchStartPanX = panX.value;
      touchStartPanY = panY.value;
      const mid = getTouchMidpoint(touches[0]!, touches[1]!, rect);
      touchStartMidX = mid.x;
      touchStartMidY = mid.y;
    }
  }

  /** Touch move: pan or pinch zoom */
  function handleTouchMove(e: TouchEvent) {
    if (readonly.value || autoFit.value) return;
    e.preventDefault();

    const touches = e.touches;
    const svgEl = svgRef.value;

    if (touches.length === 1 && isTouchPanning) {
      // Single finger pan
      panX.value = touches[0]!.clientX - panStartX.value;
      panY.value = touches[0]!.clientY - panStartY.value;
    } else if (touches.length === 2 && svgEl && zoomable.value) {
      // 起始间距不可信（两指同点按下）⇒ 本次手势只平移，不缩放。
      // 见 `handleTouchStart` 的说明：此处除零会得到 `Infinity`，直接打满缩放上限。
      if (touchStartDistance <= 0) return;
      // Pinch zoom
      const rect = svgEl.getBoundingClientRect();
      const currentDistance = getTouchDistance(touches[0]!, touches[1]!);
      const scale = currentDistance / touchStartDistance;
      const newZoom = Math.max(minZoom.value, Math.min(maxZoom.value, touchStartZoom * scale));

      // Zoom toward pinch midpoint
      const mid = getTouchMidpoint(touches[0]!, touches[1]!, rect);
      panX.value = mid.x - (touchStartMidX - touchStartPanX) * (newZoom / touchStartZoom);
      panY.value = mid.y - (touchStartMidY - touchStartPanY) * (newZoom / touchStartZoom);
      zoom.value = newZoom;
    }
  }

  /** Touch end: stop pan/pinch */
  function handleTouchEnd(e: TouchEvent) {
    if (e.touches.length === 0) {
      isTouchPanning = false;
    } else if (e.touches.length === 1 && pannable.value) {
      // Switched from pinch to single finger pan
      isTouchPanning = true;
      panStartX.value = e.touches[0]!.clientX - panX.value;
      panStartY.value = e.touches[0]!.clientY - panY.value;
    }
  }

  return {
    handleWheel,
    handleSvgMouseDown,
    handleSvgMouseMove,
    handleSvgMouseUp,
    handleSvgDblClick,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  };
}
