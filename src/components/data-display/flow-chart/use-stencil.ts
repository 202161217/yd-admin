import { ref, computed, type Ref } from "vue";
import type { FlowNode, StencilNode, NodeType } from "./types";
import { clientToWorld, IDENTITY_TRANSFORM } from "./utils";
import type { WorldTransform } from "./utils";

export interface StencilState {
  /** Currently dragged template (null when not dragging) */
  draggingTemplate: StencilNode | null;
  /** Drop position in world coordinates (the space node x/y live in) */
  dropX: number;
  dropY: number;
  /** Whether a drag is in progress */
  active: boolean;
}

export interface UseStencilOptions {
  /** Called when a node is dropped on the canvas. Return the new node or null to cancel. */
  onNodeCreate?: (template: StencilNode, x: number, y: number) => FlowNode | null;
  /** ID generator for new nodes (default: template.id + timestamp) */
  idGenerator?: (template: StencilNode) => string;
}

/**
 * Stencil composable — provides drag-and-drop node templates onto the canvas.
 *
 * Usage:
 * 1. Render stencil groups/nodes in a sidebar panel
 * 2. Call `handleDragStart(template, event)` on mousedown/touchstart on a template
 * 3. Call `handleDragMove(event)` on mousemove/touchmove on the document
 * 4. Call `handleDragEnd(svgRef, event)` on mouseup/touchend
 * 5. The composable calls `onNodeCreate` with the drop position
 */
export function useStencil(nodes: Ref<FlowNode[]>, options?: UseStencilOptions) {
  /** Instance-level counter for unique IDs across multiple flow chart instances */
  let instanceIdCounter = 0;

  const state = ref<StencilState>({
    draggingTemplate: null,
    dropX: 0,
    dropY: 0,
    active: false,
  });

  const isDragging = computed(() => state.value.active);

  /**
   * Start dragging a template from the stencil panel.
   */
  function handleDragStart(template: StencilNode, e: MouseEvent | TouchEvent) {
    e.preventDefault();
    state.value = {
      draggingTemplate: template,
      dropX: 0,
      dropY: 0,
      active: true,
    };
  }

  /**
   * Update drop position during drag.
   * Converts screen coordinates to world coordinates (node x/y space), accounting for
   * the inner pan/zoom group — pass the current transform when the canvas is zoomed/panned.
   */
  function handleDragMove(
    e: MouseEvent | TouchEvent,
    svgElement?: SVGSVGElement | null,
    transform: WorldTransform = IDENTITY_TRANSFORM,
  ) {
    if (!state.value.active) return;

    const clientX = "touches" in e ? (e.touches[0]?.clientX ?? 0) : e.clientX;
    const clientY = "touches" in e ? (e.touches[0]?.clientY ?? 0) : e.clientY;

    if (svgElement) {
      const worldPt = clientToWorld(svgElement, clientX, clientY, transform);
      state.value.dropX = worldPt.x;
      state.value.dropY = worldPt.y;
      return;
    }

    // Fallback: use client coordinates directly
    state.value.dropX = clientX;
    state.value.dropY = clientY;
  }

  /**
   * Complete the drag — create a node at the drop position.
   */
  function handleDragEnd(): FlowNode | null {
    if (!state.value.active || !state.value.draggingTemplate) {
      cancelDrag();
      return null;
    }

    const template = state.value.draggingTemplate;
    const x = state.value.dropX;
    const y = state.value.dropY;

    // Generate node ID
    const id = options?.idGenerator
      ? options.idGenerator(template)
      : `${template.id}_${++instanceIdCounter}_${Date.now()}`;

    // Create the new node
    const newNode: FlowNode = {
      id,
      label: template.label,
      type: (template.type as NodeType) ?? "rect",
      x,
      y,
      width: template.width,
      height: template.height,
      radius: template.radius,
      color: template.color,
      icon: template.icon,
      gatewayType: template.gatewayType,
      data: template.data ? { ...template.data } : undefined,
    };

    // Let the consumer decide whether to accept
    const result = options?.onNodeCreate ? options.onNodeCreate(template, x, y) : newNode;

    if (result) {
      nodes.value = [...nodes.value, result];
    }

    cancelDrag();
    return result;
  }

  /**
   * Cancel the current drag operation.
   */
  function cancelDrag() {
    state.value = {
      draggingTemplate: null,
      dropX: 0,
      dropY: 0,
      active: false,
    };
  }

  return {
    state,
    isDragging,
    handleDragStart,
    handleDragMove,
    handleDragEnd,
    cancelDrag,
  };
}
