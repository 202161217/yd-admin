import { ref, toValue, type MaybeRefOrGetter, type Ref } from "vue";
import type { FlowNode, FlowConnection } from "./types";
import type { ContextMenuItem } from "../../feedback/context-menu/types";
import { useI18nSafe } from "../../../composables/use-i18n.js";

interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  targetType: "node" | "connection" | "canvas";
  targetId: string | null;
  items: ContextMenuItem[];
}

/**
 * Callback options for context menu actions.
 * Pass these to wire actual behavior into the composable.
 */
export interface ContextMenuCallbacks {
  /** Copy selected nodes */
  onCopy?: (targetId: string) => void;
  /** Paste nodes */
  onPaste?: (targetId: string) => void;
  /** Delete target (node or connection) */
  onDelete?: (targetType: "node" | "connection", targetId: string) => void;
  /** Bring node to front */
  onBringToFront?: (targetId: string) => void;
  /** Send node to back */
  onSendToBack?: (targetId: string) => void;
  /** Edit label of node or connection */
  onEditLabel?: (targetType: "node" | "connection", targetId: string) => void;
  /** Select all nodes */
  onSelectAll?: () => void;
  /** Fit view to content */
  onFitView?: () => void;
  /** Zoom in */
  onZoomIn?: () => void;
  /** Zoom out */
  onZoomOut?: () => void;
  /** Reset zoom to 100% */
  onResetZoom?: () => void;
}

/**
 * Context menu composable for flow charts.
 * Provides right-click menus for nodes, connections, and canvas.
 * Actions are dispatched via callbacks — no CustomEvent needed.
 *
 * @param nodes - Ref to the node array
 * @param connections - Ref to the connection array
 * @param options - Context menu configuration
 */
export function useContextMenu(
  nodes: Ref<FlowNode[]>,
  connections: Ref<FlowConnection[]>,
  options: {
    /** Custom node menu items (merged with defaults，可传 ref / getter 以动态替换) */
    nodeMenuItems?: MaybeRefOrGetter<ContextMenuItem[]>;
    /** Custom connection menu items */
    connectionMenuItems?: MaybeRefOrGetter<ContextMenuItem[]>;
    /** Custom canvas menu items */
    canvasMenuItems?: MaybeRefOrGetter<ContextMenuItem[]>;
    /** Whether the chart is readonly */
    readonly?: MaybeRefOrGetter<boolean>;
    /** Callback handlers for menu actions */
    callbacks?: ContextMenuCallbacks;
  } = {},
) {
  const {
    nodeMenuItems = [],
    connectionMenuItems = [],
    canvasMenuItems = [],
    readonly = false,
    callbacks = {},
  } = options;

  const { t } = useI18nSafe();

  const state = ref<ContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
    targetType: "canvas",
    targetId: null,
    items: [],
  });

  /**
   * Default node context menu items（打开时构造，标签随当前语言解析）
   */
  function defaultNodeItems(): ContextMenuItem[] {
    return [
      { key: "copy", label: t("flowChart.copy"), icon: "copy", shortcut: "Ctrl+C" },
      { key: "paste", label: t("flowChart.paste"), icon: "paste", shortcut: "Ctrl+V" },
      { separator: true, label: "" },
      { key: "delete", label: t("flowChart.delete"), icon: "delete", shortcut: "Delete" },
      { separator: true, label: "" },
      { key: "bringToFront", label: t("flowChart.bringToFront"), icon: "bringToFront" },
      { key: "sendToBack", label: t("flowChart.sendToBack"), icon: "sendToBack" },
    ];
  }

  /**
   * Default connection context menu items（打开时构造）
   */
  function defaultConnectionItems(): ContextMenuItem[] {
    return [
      { key: "editLabel", label: t("flowChart.editLabel"), icon: "edit" },
      { separator: true, label: "" },
      { key: "delete", label: t("flowChart.deleteConnection"), icon: "delete" },
    ];
  }

  /**
   * Default canvas context menu items（打开时构造）
   */
  function defaultCanvasItems(): ContextMenuItem[] {
    return [
      { key: "selectAll", label: t("flowChart.selectAll"), icon: "selectAll", shortcut: "Ctrl+A" },
      { key: "fitView", label: t("flowChart.fitView"), icon: "fitView" },
      { separator: true, label: "" },
      { key: "zoomIn", label: t("flowChart.zoomIn"), icon: "zoomIn", shortcut: "Ctrl++" },
      { key: "zoomOut", label: t("flowChart.zoomOut"), icon: "zoomOut", shortcut: "Ctrl+-" },
      {
        key: "resetZoom",
        label: t("flowChart.resetZoom"),
        icon: "resetZoom",
        shortcut: "Ctrl+0",
      },
    ];
  }

  /**
   * Merge default items with custom items
   */
  function mergeItems(defaults: ContextMenuItem[], custom: ContextMenuItem[]): ContextMenuItem[] {
    if (custom.length === 0) return defaults;
    return [...defaults, { separator: true, label: "" }, ...custom];
  }

  /**
   * Show context menu for a node
   */
  function showNodeMenu(nodeId: string, x: number, y: number) {
    if (toValue(readonly)) return;

    const items = mergeItems(defaultNodeItems(), toValue(nodeMenuItems));

    // Disable delete if only one node
    const finalItems = items.map((item) => {
      if (item.key === "delete" && nodes.value.length <= 1) {
        return { ...item, disabled: true };
      }
      return item;
    });

    state.value = {
      visible: true,
      x,
      y,
      targetType: "node",
      targetId: nodeId,
      items: finalItems,
    };
  }

  /**
   * Show context menu for a connection
   */
  function showConnectionMenu(connectionId: string, x: number, y: number) {
    if (toValue(readonly)) return;

    const items = mergeItems(defaultConnectionItems(), toValue(connectionMenuItems));

    state.value = {
      visible: true,
      x,
      y,
      targetType: "connection",
      targetId: connectionId,
      items,
    };
  }

  /**
   * Show context menu for the canvas
   */
  function showCanvasMenu(x: number, y: number) {
    if (toValue(readonly)) return;
    const items = mergeItems(defaultCanvasItems(), toValue(canvasMenuItems));

    state.value = {
      visible: true,
      x,
      y,
      targetType: "canvas",
      targetId: null,
      items,
    };
  }

  /**
   * Hide context menu
   */
  function hideMenu() {
    state.value.visible = false;
  }

  /**
   * Handle menu item selection — dispatches to callbacks
   */
  function handleSelect(item: ContextMenuItem) {
    if (!item.key) return;

    const { targetType, targetId } = state.value;

    // Dispatch action via callbacks
    switch (item.key) {
      case "copy":
        if (targetId) callbacks.onCopy?.(targetId);
        break;
      case "paste":
        if (targetId) callbacks.onPaste?.(targetId);
        break;
      case "delete":
        if (targetId) callbacks.onDelete?.(targetType as "node" | "connection", targetId);
        break;
      case "bringToFront":
        if (targetId) callbacks.onBringToFront?.(targetId);
        break;
      case "sendToBack":
        if (targetId) callbacks.onSendToBack?.(targetId);
        break;
      case "editLabel":
        if (targetId) callbacks.onEditLabel?.(targetType as "node" | "connection", targetId);
        break;
      case "selectAll":
        callbacks.onSelectAll?.();
        break;
      case "fitView":
        callbacks.onFitView?.();
        break;
      case "zoomIn":
        callbacks.onZoomIn?.();
        break;
      case "zoomOut":
        callbacks.onZoomOut?.();
        break;
      case "resetZoom":
        callbacks.onResetZoom?.();
        break;
    }

    hideMenu();
  }

  return {
    state,
    showNodeMenu,
    showConnectionMenu,
    showCanvasMenu,
    hideMenu,
    handleSelect,
  };
}
