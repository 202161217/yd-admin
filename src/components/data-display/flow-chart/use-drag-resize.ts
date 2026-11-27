import { computed, ref, toValue } from "vue";
import type { MaybeRefOrGetter, Ref, ComputedRef } from "vue";
import {
  clientToWorld,
  IDENTITY_TRANSFORM,
  getNodeX,
  getNodeY,
  getNodeWidth,
  getNodeHeight,
} from "./utils";
import type { RoutePoint, WorldTransform } from "./utils";
import type { FlowNode } from "./types";

export interface DragResizeOptions {
  svgRef: Ref<SVGSVGElement | null>;
  displayNodes: ComputedRef<FlowNode[]>;
  /** 图数据来源：允许活引用（ref / getter）或数组快照，按 id 查找需读到最新值 */
  propsNodes: MaybeRefOrGetter<FlowNode[]>;
  // Props（事件回调中读取，一律支持响应式传入：ComputedRef / getter / 字面量）
  readonly: MaybeRefOrGetter<boolean>;
  /** 编辑开关：支持响应式传入（ComputedRef / getter / boolean） */
  editable: MaybeRefOrGetter<boolean>;
  autoFit: MaybeRefOrGetter<boolean>;
  /**
   * 当前 pan/zoom（世界坐标 ↔ SVG 根空间换算用）。缺省按恒等变换处理。
   * autoFit 模式下变换 `<g>` 不带 transform，调用方须传 IDENTITY_TRANSFORM。
   */
  worldTransform?: MaybeRefOrGetter<WorldTransform>;
  connectionTargetNodeId: Ref<string | null>;
  selection: {
    selectedNodeIds: Ref<Set<string>>;
    selectNode: (id: string, ctrlKey: boolean) => void;
  };
  gridSnap: {
    enabled: Ref<boolean>;
    snapNodePosition: (x: number, y: number) => { x: number; y: number };
  };
  isGridSnapEnabled: Ref<boolean>;
  snapline: {
    computeSnapLines: (
      id: string,
      x: number,
      y: number,
      w: number,
      h: number,
    ) => { dx: number; dy: number };
    clearSnapLines: () => void;
  };
  isSnaplineEnabled: Ref<boolean>;
  createConnection: {
    state: Ref<{ active: boolean; fromNodeId: string | null }>;
    updateCreatePosition: (x: number, y: number) => void;
    completeCreate: (targetNodeId: string | null) => void;
  };
  onPushHistory: () => void;
  onPositionChange: (id: string, x: number, y: number) => void;
  onRotationChange: (id: string, rotation: number) => void;
  onNodeDragStart: (node: FlowNode) => void;
  onNodeDragEnd: (id: string, x: number, y: number) => void;
}

export function useDragResize(options: DragResizeOptions) {
  const {
    svgRef,
    displayNodes,
    propsNodes,
    selection,
    gridSnap,
    isGridSnapEnabled,
    snapline,
    isSnaplineEnabled,
    createConnection,
    connectionTargetNodeId,
    onPushHistory,
    onPositionChange,
    onRotationChange,
    onNodeDragStart,
    onNodeDragEnd,
  } = options;
  // 以下开关均在事件回调中读取，需保持响应式（与 useCanvasEvents 同规则）
  const editable = computed(() => toValue(options.editable));
  const readonly = computed(() => toValue(options.readonly));
  const autoFit = computed(() => toValue(options.autoFit));

  /** 鼠标事件 → 世界坐标（节点 x/y 所在空间）；无 svg 元素时返回 null 由调用方回退 */
  function mouseToWorld(e: MouseEvent): RoutePoint | null {
    const svgEl = svgRef.value;
    if (!svgEl) return null;
    return clientToWorld(
      svgEl,
      e.clientX,
      e.clientY,
      toValue(options.worldTransform) ?? IDENTITY_TRANSFORM,
    );
  }

  // ---- Drag state ----
  const dragNodeId = ref<string | null>(null);
  const dragNode = ref<FlowNode | null>(null); // Cached reference to avoid linear search on every mousemove
  const dragOffsetX = ref(0);
  const dragOffsetY = ref(0);
  const dragStartPositions = ref<Map<string, { x: number; y: number }>>(new Map());

  // ---- Resize state ----
  const resizeNodeId = ref<string | null>(null);
  const resizeNode = ref<FlowNode | null>(null); // Cached reference for resize
  const resizeHandle = ref<"nw" | "ne" | "sw" | "se" | "n" | "e" | "s" | "w" | null>(null);
  const resizeStartX = ref(0);
  const resizeStartY = ref(0);
  const resizeStartWidth = ref(0);
  const resizeStartHeight = ref(0);
  const resizeStartNodeX = ref(0);
  const resizeStartNodeY = ref(0);

  // ---- Rotation state ----
  const rotateNodeId = ref<string | null>(null);
  const rotateNode = ref<FlowNode | null>(null);
  const rotateStartAngle = ref(0);
  const rotateStartMouseAngle = ref(0);

  // ---- Node mousedown (start drag) ----
  function handleNodeMouseDown(e: MouseEvent, node: FlowNode) {
    if (readonly.value) return;
    if (editable.value) {
      selection.selectNode(node.id, e.ctrlKey || e.metaKey);
    }
    // Push history state BEFORE drag so undo restores position
    onPushHistory();
    dragNodeId.value = node.id;
    dragNode.value = node; // Cache reference for use in handleGlobalMouseMove

    // Record initial positions of all selected nodes for multi-node drag
    // 起点快照必须与渲染同源归一：坏坐标会让 `deltaX = newX - NaN` 变 NaN，
    // 于是「拖动一个坏节点」把同批选中的健康节点一并写到 NaN 坐标上。
    const positions = new Map<string, { x: number; y: number }>();
    if (selection.selectedNodeIds.value.size > 0) {
      for (const id of selection.selectedNodeIds.value) {
        const n = displayNodes.value.find((nd) => nd.id === id);
        if (n) positions.set(id, { x: getNodeX(n), y: getNodeY(n) });
      }
    } else {
      positions.set(node.id, { x: getNodeX(node), y: getNodeY(node) });
    }
    dragStartPositions.value = positions;

    // Store offset in world coordinates (accounting for zoom/pan)
    const worldCoords = mouseToWorld(e);
    if (worldCoords) {
      dragOffsetX.value = worldCoords.x - getNodeX(node);
      dragOffsetY.value = worldCoords.y - getNodeY(node);
    } else {
      dragOffsetX.value = e.clientX - getNodeX(node);
      dragOffsetY.value = e.clientY - getNodeY(node);
    }
    onNodeDragStart(node);
    e.stopPropagation();
  }

  // ---- Global mouse move (drag + resize + rotation + connection creation) ----
  function handleGlobalMouseMove(e: MouseEvent) {
    // Handle resize
    if (resizeNodeId.value) {
      handleResizeMove(e);
      return;
    }

    // Handle rotation
    if (rotateNodeId.value) {
      handleRotationMove(e);
      return;
    }

    if (dragNodeId.value) {
      let newX = e.clientX - dragOffsetX.value;
      let newY = e.clientY - dragOffsetY.value;

      // Convert client coords to world coords accounting for zoom/pan
      const worldCoords = mouseToWorld(e);
      if (worldCoords) {
        newX = worldCoords.x - dragOffsetX.value;
        newY = worldCoords.y - dragOffsetY.value;
      }

      // Grid snap
      if (isGridSnapEnabled.value && gridSnap.enabled.value) {
        const snapped = gridSnap.snapNodePosition(newX, newY);
        newX = snapped.x;
        newY = snapped.y;
      }

      // Snapline alignment - use world coords directly
      if (isSnaplineEnabled.value && !autoFit.value) {
        const node = dragNode.value;
        if (node) {
          // 吸附按「归一后的尺寸」算，否则 `w: Infinity` 让整批吸附目标失效。
          const w = getNodeWidth(node);
          const h = getNodeHeight(node);
          const { dx, dy } = snapline.computeSnapLines(dragNodeId.value, newX, newY, w, h);
          newX += dx;
          newY += dy;
        }
      }

      onPositionChange(dragNodeId.value, newX, newY);

      // Multi-node drag: move all selected nodes by the same delta
      if (selection.selectedNodeIds.value.size > 1) {
        const startPos = dragStartPositions.value.get(dragNodeId.value);
        if (startPos) {
          const deltaX = newX - startPos.x;
          const deltaY = newY - startPos.y;
          for (const [id, initialPos] of dragStartPositions.value) {
            if (id !== dragNodeId.value) {
              onPositionChange(id, initialPos.x + deltaX, initialPos.y + deltaY);
            }
          }
        }
      }
    }

    // Update create-connection position and highlight target
    if (createConnection.state.value.active && svgRef.value) {
      const worldCoords = mouseToWorld(e);
      if (worldCoords) {
        createConnection.updateCreatePosition(worldCoords.x, worldCoords.y);
      }

      // Highlight target node when hovering over it
      const target = (e.target as HTMLElement)?.closest("[data-node-id]");
      const targetNodeId = target?.getAttribute("data-node-id") || null;
      connectionTargetNodeId.value = targetNodeId;
    }
  }

  // ---- Global mouse up (end drag/resize/rotation/connection) ----
  function handleGlobalMouseUp(e: MouseEvent) {
    if (resizeNodeId.value) {
      handleResizeMouseUp();
    }

    if (rotateNodeId.value) {
      handleRotationMouseUp();
    }

    if (dragNodeId.value) {
      const node = toValue(propsNodes).find((n) => n.id === dragNodeId.value);
      if (node) {
        onNodeDragEnd(node.id, node.x, node.y);
      }
      dragNodeId.value = null;
      dragNode.value = null;
      dragStartPositions.value = new Map();
      snapline.clearSnapLines();
    }

    // Complete create-connection if active
    if (createConnection.state.value.active) {
      // Find the node under the cursor
      const target = (e.target as HTMLElement)?.closest("[data-node-id]");
      const targetNodeId = target?.getAttribute("data-node-id") || null;
      createConnection.completeCreate(targetNodeId);
      connectionTargetNodeId.value = null;
    }
  }

  // ---- Resize mousedown ----
  function handleResizeMouseDown(
    e: MouseEvent,
    node: FlowNode,
    handle: "nw" | "ne" | "sw" | "se" | "n" | "e" | "s" | "w",
  ) {
    if (readonly.value) return;
    e.preventDefault();
    e.stopPropagation();

    onPushHistory();
    resizeNodeId.value = node.id;
    resizeNode.value = node; // Cache reference for use in handleResizeMove
    resizeHandle.value = handle;

    const worldCoords = mouseToWorld(e);
    if (worldCoords) {
      resizeStartX.value = worldCoords.x;
      resizeStartY.value = worldCoords.y;
    }
    resizeStartWidth.value = getNodeWidth(node);
    resizeStartHeight.value = getNodeHeight(node);
    // 缩放基准与渲染同源：`node.x` 为 NaN 时，`newX = NaN + (w - newW)` 恒 NaN，
    // 每次拖拽手柄都把坏坐标写回节点（`x="NaN"` ⇒ 浏览器丢弃，节点消失）。
    resizeStartNodeX.value = getNodeX(node);
    resizeStartNodeY.value = getNodeY(node);
  }

  // ---- Resize mouse move ----
  function handleResizeMove(e: MouseEvent) {
    if (!resizeNodeId.value || !resizeHandle.value) return;

    const worldCoords = mouseToWorld(e) ?? { x: e.clientX, y: e.clientY };

    const dx = worldCoords.x - resizeStartX.value;
    const dy = worldCoords.y - resizeStartY.value;
    const node = resizeNode.value;
    if (!node) return;

    const minWidth = 40;
    const minHeight = 30;
    const handle = resizeHandle.value;

    let newX = resizeStartNodeX.value;
    let newY = resizeStartNodeY.value;
    let newW = resizeStartWidth.value;
    let newH = resizeStartHeight.value;

    // Resize from edges
    if (handle.includes("e")) newW = Math.max(minWidth, resizeStartWidth.value + dx);
    if (handle.includes("w")) {
      newW = Math.max(minWidth, resizeStartWidth.value - dx);
      newX = resizeStartNodeX.value + (resizeStartWidth.value - newW);
    }
    if (handle.includes("s")) newH = Math.max(minHeight, resizeStartHeight.value + dy);
    if (handle.includes("n")) {
      newH = Math.max(minHeight, resizeStartHeight.value - dy);
      newY = resizeStartNodeY.value + (resizeStartHeight.value - newH);
    }

    // Grid snap
    if (isGridSnapEnabled.value && gridSnap.enabled.value) {
      const snapped = gridSnap.snapNodePosition(newX, newY);
      newX = snapped.x;
      newY = snapped.y;
    }

    node.x = newX;
    node.y = newY;
    node.width = newW;
    node.height = newH;
    onPositionChange(node.id, newX, newY);
  }

  // ---- Resize mouse up ----
  function handleResizeMouseUp() {
    if (resizeNodeId.value) {
      onNodeDragEnd(resizeNodeId.value, 0, 0);
    }
    resizeNodeId.value = null;
    resizeNode.value = null;
    resizeHandle.value = null;
  }

  // ---- Rotation mousedown ----
  function handleRotationMouseDown(e: MouseEvent, node: FlowNode) {
    if (readonly.value) return;
    e.preventDefault();
    e.stopPropagation();

    onPushHistory();
    rotateNodeId.value = node.id;
    rotateNode.value = node;

    const worldCoords = mouseToWorld(e);
    if (worldCoords) {
      // 旋转中心与渲染同源：NaN 让 `atan2` 得 NaN ⇒ 起始角变 NaN，
      // 此后每一次 move 算出的角度都是 NaN（旋转静默失效）。
      const w = getNodeWidth(node);
      const h = getNodeHeight(node);
      const cx = getNodeX(node) + w / 2;
      const cy = getNodeY(node) + h / 2;
      rotateStartMouseAngle.value = Math.atan2(worldCoords.y - cy, worldCoords.x - cx);
      rotateStartAngle.value = node.rotation || 0;
    }
  }

  // ---- Rotation mouse move ----
  function handleRotationMove(e: MouseEvent) {
    if (!rotateNodeId.value || !rotateNode.value) return;

    const worldCoords = mouseToWorld(e);
    if (!worldCoords) return;

    const node = rotateNode.value;
    const w = getNodeWidth(node);
    const h = getNodeHeight(node);
    const cx = getNodeX(node) + w / 2;
    const cy = getNodeY(node) + h / 2;

    const currentAngle = Math.atan2(worldCoords.y - cy, worldCoords.x - cx);
    const deltaAngle = currentAngle - rotateStartMouseAngle.value;
    const newRotation = rotateStartAngle.value + (deltaAngle * 180) / Math.PI;

    // Normalize to 0-360
    const normalized = ((newRotation % 360) + 360) % 360;
    onRotationChange(rotateNodeId.value, normalized);
  }

  // ---- Rotation mouse up ----
  function handleRotationMouseUp() {
    if (rotateNodeId.value) {
      onNodeDragEnd(rotateNodeId.value, 0, 0);
    }
    rotateNodeId.value = null;
    rotateNode.value = null;
  }

  return {
    handleNodeMouseDown,
    handleGlobalMouseMove,
    handleGlobalMouseUp,
    handleResizeMouseDown,
    handleRotationMouseDown,
  };
}
