import { computed, ref, toValue, type Ref, type MaybeRefOrGetter } from "vue";
import type { FlowNode, FlowConnection } from "./types";
import type { ContextMenuItem } from "../../feedback/context-menu/types";
import { getNodeWidth, getNodeHeight, getNodeX, getNodeY } from "./utils";

/**
 * Node & connection interaction handlers: click, double-click, context menu,
 * tooltip, and port connection creation.
 *
 * Extracted from flow-chart.vue to reduce main component size.
 */
/**
 * `useConnectionRender().connectionRenderData` 的元素类型。
 *
 * 结构化对齐（不跨文件 import，避免 flow-chart 内部 composable 互相耦合）；
 * 与 `use-connection-render.ts` 里 computed 的产出字段完全一致。
 */
interface ConnectionRenderItem {
  path: string;
  labelX: number;
  labelY: number;
  exitX: number;
  exitY: number;
}

export interface NodeInteractionOptions {
  // Refs
  svgRef: Ref<SVGSVGElement | null>;
  inlineEditActive: Ref<boolean>;
  connectionRenderData: Ref<ConnectionRenderItem[]>;
  connectionsRef: Ref<FlowConnection[]>;
  // Props（事件回调中读取，一律支持响应式传入：ComputedRef / getter / 字面量）
  readonly: MaybeRefOrGetter<boolean>;
  editable: MaybeRefOrGetter<boolean>;
  connectable: MaybeRefOrGetter<boolean>;
  // Callbacks
  selectNode: (id: string, ctrlKey: boolean) => void;
  selectConnection: (id: string, ctrlKey: boolean) => void;
  startEditNode: (node: FlowNode, svgEl: SVGSVGElement | null) => void;
  startEditConnection: (
    conn: FlowConnection,
    labelX: number,
    labelY: number,
    svgEl: SVGSVGElement | null,
  ) => void;
  showNodeMenu: (id: string, x: number, y: number) => void;
  showConnectionMenu: (id: string, x: number, y: number) => void;
  showCanvasMenu: (x: number, y: number) => void;
  startCreateConnection: (nodeId: string, portX: number, portY: number) => void;
  emitNodeClick: (node: FlowNode) => void;
  emitNodeSelect: (nodeIds: string[]) => void;
  emitConnectionSelect: (connectionIds: string[]) => void;
  emitContextMenu: (
    action: string,
    targetType: "node" | "connection" | "canvas",
    targetId: string | null,
  ) => void;
  contextMenuHandleSelect: (item: ContextMenuItem) => void;
  contextMenuState: Ref<{ targetType: string; targetId: string | null }>;
  hideMenu: () => void;
  selectedNodeIds: Ref<Set<string>>;
}

export interface NodeInteractionReturn {
  handleNodeClick: (e: MouseEvent, node: FlowNode) => void;
  handleNodeDblClick: (e: MouseEvent, node: FlowNode) => void;
  handleConnectionClick: (e: MouseEvent, conn: FlowConnection) => void;
  handleConnectionDblClick: (e: MouseEvent, conn: FlowConnection) => void;
  handleNodeContextMenu: (e: MouseEvent, node: FlowNode) => void;
  handleConnectionContextMenu: (e: MouseEvent, conn: FlowConnection) => void;
  handleCanvasContextMenu: (e: MouseEvent) => void;
  handleContextMenuSelect: (item: ContextMenuItem) => void;
  handleContextMenuVisibleChange: (visible: boolean) => void;
  nodeTooltip: Ref<{ visible: boolean; x: number; y: number; node: FlowNode | null }>;
  handleNodeMouseEnter: (e: MouseEvent, node: FlowNode) => void;
  handleNodeMouseLeave: () => void;
  handlePortMouseDown: (
    e: MouseEvent,
    node: FlowNode,
    port: "top" | "right" | "bottom" | "left",
    portId?: string,
  ) => void;
}

export function useNodeInteraction(opts: NodeInteractionOptions): NodeInteractionReturn {
  const {
    svgRef,
    inlineEditActive,
    connectionRenderData,
    connectionsRef,
    selectNode,
    selectConnection,
    startEditNode,
    startEditConnection,
    showNodeMenu,
    showConnectionMenu,
    showCanvasMenu,
    startCreateConnection,
    emitNodeClick,
    emitNodeSelect,
    emitConnectionSelect,
    emitContextMenu,
    contextMenuHandleSelect,
    contextMenuState,
    hideMenu,
    selectedNodeIds,
  } = opts;
  // 编辑开关在事件回调中读取，需保持响应式（历史上曾因传入 ComputedRef 被恒真判定）
  const editable = computed(() => toValue(opts.editable));
  const readonly = computed(() => toValue(opts.readonly));
  const connectable = computed(() => toValue(opts.connectable));

  // ---- Node tooltip ----
  const nodeTooltip = ref<{ visible: boolean; x: number; y: number; node: FlowNode | null }>({
    visible: false,
    x: 0,
    y: 0,
    node: null,
  });

  function handleNodeMouseEnter(e: MouseEvent, node: FlowNode) {
    if (inlineEditActive.value) return;
    const rect = (e.currentTarget as SVGElement).getBoundingClientRect();
    nodeTooltip.value = {
      visible: true,
      x: rect.left + rect.width / 2,
      y: rect.top - 8,
      node,
    };
  }

  function handleNodeMouseLeave() {
    nodeTooltip.value.visible = false;
  }

  // ---- Click handlers ----
  function handleNodeClick(e: MouseEvent, node: FlowNode) {
    if (readonly.value) return;
    if (editable.value) {
      selectNode(node.id, e.ctrlKey || e.metaKey);
    }
    emitNodeClick(node);
    if (editable.value) {
      emitNodeSelect([...selectedNodeIds.value]);
    }
  }

  function handleNodeDblClick(e: MouseEvent, node: FlowNode) {
    if (readonly.value) return;
    startEditNode(node, svgRef.value);
  }

  function handleConnectionClick(e: MouseEvent, conn: FlowConnection) {
    if (readonly.value) return;
    if (editable.value) {
      selectConnection(conn.id, e.ctrlKey || e.metaKey);
      emitConnectionSelect([...selectedNodeIds.value]);
    }
  }

  function handleConnectionDblClick(e: MouseEvent, conn: FlowConnection) {
    if (readonly.value) return;
    const cData = connectionRenderData.value.find(
      (_c, i: number) => connectionsRef.value[i]?.id === conn.id,
    );
    if (cData) {
      startEditConnection(conn, cData.labelX, cData.labelY, svgRef.value);
    }
  }

  // ---- Context menu handlers ----
  function handleNodeContextMenu(e: MouseEvent, node: FlowNode) {
    showNodeMenu(node.id, e.clientX, e.clientY);
  }

  function handleConnectionContextMenu(e: MouseEvent, conn: FlowConnection) {
    showConnectionMenu(conn.id, e.clientX, e.clientY);
  }

  function handleCanvasContextMenu(e: MouseEvent) {
    if (readonly.value) return;
    showCanvasMenu(e.clientX, e.clientY);
  }

  function handleContextMenuSelect(item: ContextMenuItem) {
    contextMenuHandleSelect(item);
    if (item.key) {
      emitContextMenu(
        item.key,
        contextMenuState.value.targetType as "node" | "connection" | "canvas",
        contextMenuState.value.targetId,
      );
    }
  }

  function handleContextMenuVisibleChange(visible: boolean) {
    if (!visible) hideMenu();
  }

  // ---- Port connection creation ----
  function handlePortMouseDown(
    e: MouseEvent,
    node: FlowNode,
    port: "top" | "right" | "bottom" | "left",
    _portId?: string,
  ) {
    if (!editable.value || !connectable.value) return;

    const w = getNodeWidth(node);
    const h = getNodeHeight(node);
    // 端口起点同样走归一：`startCreateConnection` 的坐标会在拖拽全程被当作
    // 连线预览的固定端点，NaN 会让预览路径整条失效（`M NaN NaN`）。
    let portX = getNodeX(node);
    let portY = getNodeY(node);

    switch (port) {
      case "top":
        portX += w / 2;
        break;
      case "right":
        portX += w;
        portY += h / 2;
        break;
      case "bottom":
        portX += w / 2;
        portY += h;
        break;
      case "left":
        portY += h / 2;
        break;
    }

    startCreateConnection(node.id, portX, portY);
    e.stopPropagation();
  }

  return {
    handleNodeClick,
    handleNodeDblClick,
    handleConnectionClick,
    handleConnectionDblClick,
    handleNodeContextMenu,
    handleConnectionContextMenu,
    handleCanvasContextMenu,
    handleContextMenuSelect,
    handleContextMenuVisibleChange,
    nodeTooltip,
    handleNodeMouseEnter,
    handleNodeMouseLeave,
    handlePortMouseDown,
  };
}
