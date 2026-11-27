import { ref, computed, type Ref } from "vue";
import type { FlowNode, FlowConnection } from "./types";
import {
  getNodeWidth,
  getNodeHeight,
  getNodeX,
  getNodeY,
  getNodeCenter as getCenter,
} from "./utils";

export interface CreateConnectionState {
  /** Whether user is currently dragging to create a connection */
  active: boolean;
  /** Source node ID */
  fromNodeId: string | null;
  /** Source edge point (x, y) in SVG coordinates */
  fromX: number;
  fromY: number;
  /** Current mouse position in SVG coordinates */
  currentX: number;
  currentY: number;
}

export interface UseCreateConnectionOptions {
  /** Called when a new connection should be created */
  onConnectionCreate?: (from: string, to: string) => void;
  /** Whether creating connections is allowed */
  enabled?: boolean;
}

export function useCreateConnection(
  nodes: Ref<FlowNode[]>,
  connections: Ref<FlowConnection[]>,
  options?: UseCreateConnectionOptions,
) {
  const state = ref<CreateConnectionState>({
    active: false,
    fromNodeId: null,
    fromX: 0,
    fromY: 0,
    currentX: 0,
    currentY: 0,
  });

  const enabled = computed(() => options?.enabled !== false);

  /** Get the closest edge point of a node from a given point */
  function getClosestEdgePoint(
    node: FlowNode,
    fromX: number,
    fromY: number,
  ): { x: number; y: number } {
    const w = getNodeWidth(node);
    const h = getNodeHeight(node);
    // 坐标与尺寸同源归一：坏坐标让起笔点变 NaN，连线预览是一段 `d="M NaN NaN L …"`，
    // 浏览器丢弃整条路径 ⇒ 用户拖拽时看不到任何反馈，且释放后创建的连线端点也是 NaN。
    const x = getNodeX(node);
    const y = getNodeY(node);
    const cx = x + w / 2;
    const cy = y + h / 2;
    const dx = fromX - cx;
    const dy = fromY - cy;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    if (absDx / w > absDy / h) {
      return { x: dx > 0 ? x + w : x, y: cy };
    }
    return { x: cx, y: dy > 0 ? y + h : y };
  }

  /** Get the center of a node */
  function getNodeCenter(node: FlowNode): { x: number; y: number } {
    return getCenter(node);
  }

  /** Start dragging from a node */
  function startCreate(fromNodeId: string, startX: number, startY: number) {
    if (!enabled.value) return;
    state.value = {
      active: true,
      fromNodeId,
      fromX: startX,
      fromY: startY,
      currentX: startX,
      currentY: startY,
    };
  }

  /** Update mouse position during drag */
  function updateCreatePosition(currentX: number, currentY: number) {
    if (!state.value.active) return;
    state.value.currentX = currentX;
    state.value.currentY = currentY;
  }

  /** Complete the connection creation (drop on target node) */
  function completeCreate(targetNodeId: string | null): FlowConnection | null {
    if (!state.value.active || !state.value.fromNodeId || !targetNodeId) {
      cancelCreate();
      return null;
    }

    if (state.value.fromNodeId === targetNodeId) {
      cancelCreate();
      return null;
    }

    // Prevent self-loops, duplicates, and reverse duplicates
    const exists = connections.value.some(
      (c) => c.from === state.value.fromNodeId && c.to === targetNodeId,
    );
    const reverseExists = connections.value.some(
      (c) => c.from === targetNodeId && c.to === state.value.fromNodeId,
    );
    if (exists || reverseExists) {
      cancelCreate();
      return null;
    }

    const from = state.value.fromNodeId;
    const to = targetNodeId;
    options?.onConnectionCreate?.(from, to);

    const newConn: FlowConnection = {
      id: `conn-${from}-${to}-${Date.now()}`,
      from,
      to,
    };

    cancelCreate();
    return newConn;
  }

  /** Cancel the connection creation */
  function cancelCreate() {
    state.value = {
      active: false,
      fromNodeId: null,
      fromX: 0,
      fromY: 0,
      currentX: 0,
      currentY: 0,
    };
  }

  /** The temporary connection path for rendering */
  const tempConnectionPath = computed(() => {
    if (!state.value.active) return "";
    const fromNode = nodes.value.find((n) => n.id === state.value.fromNodeId);
    if (!fromNode) return "";

    const edge = getClosestEdgePoint(fromNode, state.value.currentX, state.value.currentY);
    const midX = (edge.x + state.value.currentX) / 2;

    return `M ${edge.x} ${edge.y} C ${midX} ${edge.y}, ${midX} ${state.value.currentY}, ${state.value.currentX} ${state.value.currentY}`;
  });

  return {
    state,
    tempConnectionPath,
    startCreate,
    updateCreatePosition,
    completeCreate,
    cancelCreate,
    getNodeCenter,
    getClosestEdgePoint,
  };
}
