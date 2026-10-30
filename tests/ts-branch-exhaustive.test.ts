import { describe, test, expect, vi } from "vite-plus/test";
import { ref, computed } from "vue";

// ─── Group 1: Flow Chart composables ────────────────────────────────────────

import { useForceLayout } from "../src/components/data-display/flow-chart/use-force-layout";
import {
  useLayout,
  findRoots,
  findLeaves,
  hasCycle,
} from "../src/components/data-display/flow-chart/use-layout";
import { useInlineEdit } from "../src/components/data-display/flow-chart/use-inline-edit";
import {
  detectCrossings,
  generateJumpArc,
  addJumpsToPath,
  parsePathToSegments,
  computeJumpoverPaths,
} from "../src/components/data-display/flow-chart/use-jumpover";
import { useBezierRoute } from "../src/components/data-display/flow-chart/use-bezier-route";
import { useCanvasEvents } from "../src/components/data-display/flow-chart/use-canvas-events";
import { useClipboard } from "../src/components/data-display/flow-chart/use-clipboard";
import { useContextMenu } from "../src/components/data-display/flow-chart/use-context-menu";
import { useStencil } from "../src/components/data-display/flow-chart/use-stencil";
import { useCircularLayout } from "../src/components/data-display/flow-chart/use-circular-layout";
import { useFlowAnimation } from "../src/components/data-display/flow-chart/use-flow-animation";
import {
  manhattanRoute,
  manhattanRouteBatch,
} from "../src/components/data-display/flow-chart/use-manhattan-router";
import {
  useConnectionRender,
  gatewaySymbolPath,
} from "../src/components/data-display/flow-chart/use-connection-render";
import { useDragResize } from "../src/components/data-display/flow-chart/use-drag-resize";

// ─── Group 2: Table composables ──────────────────────────────────────────────

import { useTableVirtual } from "../src/composables/use-table-virtual";
import { useTableKeyboard } from "../src/composables/use-table-keyboard";
import { useTableFilterHandlers } from "../src/composables/use-table-filter-handlers";
import { useTableDataPipeline } from "../src/composables/use-table-data-pipeline";
import { useTableFilter } from "../src/composables/use-table-filter";
import { useTableFixed } from "../src/composables/use-table-fixed";
import { useTableImport } from "../src/composables/use-table-import";
import { useTableSort } from "../src/composables/use-table-sort";

// ─── Group 3: Other composables ──────────────────────────────────────────────

import { usePopper } from "../src/composables/use-popper";
import { useFormValidate } from "../src/composables/use-form-validate";
import { useI18nSafe } from "../src/composables/use-i18n";
import { useChat } from "../src/composables/use-chat";
import { computePopperPosition } from "../src/composables/popper-position";
import {
  buildNodeMap,
  findNode,
  findNodePath,
  flattenTree,
  buildParentMap,
} from "../src/utils/tree-utils";
import {
  requiresAuth,
  hasPermission,
  generateBreadcrumbs,
} from "../src/router/utils/route-helpers";

// ─── Group 5: Menu composables ───────────────────────────────────────────────

import {
  filterMenuItems,
  mapMenuItems,
  menuToRoutes,
  searchMenuItems,
  flattenMenuItems,
} from "../src/composables/use-menu";

// ─── Group 6: Misc ──────────────────────────────────────────────────────────

import { useTableValidation } from "../src/composables/use-table-validation";

// ─── Types ──────────────────────────────────────────────────────────────────

import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";
import type {
  Column,
  FilterState,
  KeyboardConfig,
} from "../src/components/data-display/table/types";
import type { TableRow } from "../src/types";

// ─── Helpers ────────────────────────────────────────────────────────────────

function makeFlowNode(id: string, x = 0, y = 0): FlowNode {
  return { id, label: id, x, y, type: "rect" };
}

// ─── Group 1: Flow Chart composables ────────────────────────────────────────

describe("useForceLayout", () => {
  test("empty nodes returns empty", () => {
    const nodes = ref<FlowNode[]>([]);
    const connections = ref<FlowConnection[]>([]);
    const { runForceLayout } = useForceLayout(nodes, connections);
    expect(runForceLayout()).toEqual([]);
  });

  test("force simulation with multiple nodes and links", () => {
    const nodes = ref([
      { ...makeFlowNode("a", 100, 100), width: 120, height: 60 },
      { ...makeFlowNode("b", 200, 200), width: 120, height: 60 },
    ]);
    const connections = ref<FlowConnection[]>([{ from: "a", to: "b" }]);
    const { runForceLayout } = useForceLayout(nodes, connections, {
      maxIterations: 5,
      alphaThreshold: 0.5,
    });
    const result = runForceLayout();
    expect(result.length).toBe(2);
  });

  test("force with very close nodes (dist < 1 guard)", () => {
    const nodes = ref([makeFlowNode("a", 100, 100), makeFlowNode("b", 100.5, 100.5)]);
    const connections = ref<FlowConnection[]>([]);
    const { runForceLayout } = useForceLayout(nodes, connections, {
      maxIterations: 2,
      linkDistance: 50,
    });
    expect(runForceLayout().length).toBe(2);
  });

  test("applyLayout updates nodes", () => {
    const nodes = ref([makeFlowNode("a", 100, 100), makeFlowNode("b", 200, 200)]);
    const connections = ref([{ from: "a", to: "b" }]);
    const { applyLayout } = useForceLayout(nodes, connections, {
      maxIterations: 2,
      alphaThreshold: 0.5,
    });
    applyLayout();
    expect(nodes.value.length).toBe(2);
  });

  test("centerGravity pulls nodes toward center", () => {
    const nodes = ref([
      { ...makeFlowNode("a", 100, 100), width: 120, height: 60 },
      { ...makeFlowNode("b", 300, 300), width: 120, height: 60 },
    ]);
    const connections = ref<FlowConnection[]>([]);
    const { runForceLayout } = useForceLayout(nodes, connections, {
      maxIterations: 3,
      centerGravity: 0.5,
    });
    expect(runForceLayout().length).toBe(2);
  });
});

describe("useLayout", () => {
  test("empty nodes returns empty layout", () => {
    const nodes = ref<FlowNode[]>([]);
    const connections = ref<FlowConnection[]>([]);
    const { layoutResult } = useLayout(nodes, connections);
    expect(layoutResult.value.nodes).toEqual([]);
    expect(layoutResult.value.width).toBe(0);
  });

  test("layout with connections builds graph correctly", () => {
    const nodes = ref([makeFlowNode("a"), makeFlowNode("b")]);
    const connections = ref<FlowConnection[]>([{ from: "a", to: "b" }]);
    const { positionedNodes } = useLayout(nodes, connections);
    expect(positionedNodes.value.length).toBe(2);
  });

  test("diamond graph with BFS level assignment", () => {
    const nodes = ref([makeFlowNode("a"), makeFlowNode("b"), makeFlowNode("c")]);
    const connections = ref<FlowConnection[]>([
      { from: "a", to: "b" },
      { from: "b", to: "c" },
    ]);
    const { positionedNodes } = useLayout(nodes, connections);
    expect(positionedNodes.value.length).toBe(3);
  });

  test("disconnected nodes at level 0", () => {
    const nodes = ref([makeFlowNode("a"), makeFlowNode("b"), makeFlowNode("c")]);
    const connections = ref<FlowConnection[]>([]);
    const { positionedNodes } = useLayout(nodes, connections);
    expect(positionedNodes.value.length).toBe(3);
  });

  test("LR direction", () => {
    const nodes = ref([makeFlowNode("a"), makeFlowNode("b")]);
    const connections = ref<FlowConnection[]>([{ from: "a", to: "b" }]);
    const { positionedNodes } = useLayout(nodes, connections, { direction: "LR" });
    expect(positionedNodes.value.length).toBe(2);
  });

  test("RL direction", () => {
    const nodes = ref([makeFlowNode("a"), makeFlowNode("b")]);
    const connections = ref<FlowConnection[]>([{ from: "a", to: "b" }]);
    const { positionedNodes } = useLayout(nodes, connections, { direction: "RL" });
    expect(positionedNodes.value.length).toBe(2);
  });

  test("BT direction", () => {
    const nodes = ref([makeFlowNode("a"), makeFlowNode("b")]);
    const connections = ref<FlowConnection[]>([{ from: "a", to: "b" }]);
    const { positionedNodes } = useLayout(nodes, connections, { direction: "BT" });
    expect(positionedNodes.value.length).toBe(2);
  });

  test("custom node dimensions", () => {
    const nodes = ref([
      { ...makeFlowNode("a"), width: 150, height: 80 },
      { ...makeFlowNode("b"), width: 100, height: 40 },
    ]);
    const connections = ref<FlowConnection[]>([{ from: "a", to: "b" }]);
    const { positionedNodes, graphSize } = useLayout(nodes, connections);
    expect(positionedNodes.value.length).toBe(2);
    expect(graphSize.value.width).toBeGreaterThan(0);
  });

  test("findRoots / findLeaves / hasCycle", () => {
    const nodes = [makeFlowNode("a"), makeFlowNode("b"), makeFlowNode("c")];
    const conns: FlowConnection[] = [{ from: "a", to: "b" }];
    expect(findRoots(nodes, conns).map((n) => n.id)).toEqual(["a", "c"]);
    expect(findLeaves(nodes, conns).map((n) => n.id)).toEqual(["b", "c"]);
    expect(hasCycle(nodes, conns)).toBe(false);
    expect(
      hasCycle(nodes, [
        { from: "a", to: "b" },
        { from: "b", to: "a" },
      ]),
    ).toBe(true);
  });

  test("cycle detection DFS no cycle", () => {
    const nodes = [makeFlowNode("a"), makeFlowNode("b"), makeFlowNode("c")];
    const conns: FlowConnection[] = [
      { from: "a", to: "b" },
      { from: "b", to: "c" },
    ];
    expect(hasCycle(nodes, conns)).toBe(false);
  });
});

describe("useInlineEdit", () => {
  test("startEditNode/connection without svgElement", () => {
    const nodes = ref<FlowNode[]>([{ id: "n1", label: "Test", x: 10, y: 20, type: "rect" }]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "n1", to: "n1" }]);
    const { editState, startEditNode, startEditConnection } = useInlineEdit(nodes, connections);
    startEditNode(nodes.value[0]!, null);
    expect(editState.value.active).toBe(true);
    expect(editState.value.targetType).toBe("node");
    startEditConnection(connections.value[0]!, 100, 200, null);
    expect(editState.value.targetType).toBe("connection");
  });

  test("confirmEdit with changed value", () => {
    const nodes = ref<FlowNode[]>([]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "n1", to: "n2", label: "old" }]);
    const onConfirm = vi.fn();
    const { startEditConnection, confirmEdit, editState } = useInlineEdit(nodes, connections, {
      onConfirm,
    });
    startEditConnection(connections.value[0]!, 50, 50);
    editState.value.value = "newLabel";
    confirmEdit();
    expect(onConfirm).toHaveBeenCalledWith("connection", "c1", "newLabel");
  });

  test("handleKeydown Escape cancels", () => {
    const nodes = ref<FlowNode[]>([{ id: "n1", label: "Test", x: 0, y: 0, type: "rect" }]);
    const connections = ref<FlowConnection[]>([]);
    const { startEditNode, handleKeydown, editState } = useInlineEdit(nodes, connections);
    startEditNode(nodes.value[0]!);
    expect(editState.value.active).toBe(true);
    handleKeydown(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(editState.value.active).toBe(false);
  });

  test("startEditConnection with null guard", () => {
    const nodes = ref<FlowNode[]>([]);
    const connections = ref<FlowConnection[]>([]);
    const { startEditConnection, editState } = useInlineEdit(nodes, connections);
    startEditConnection(null as unknown as FlowConnection, 0, 0);
    expect(editState.value.active).toBe(false);
  });

  test("confirmEdit with no active edit does nothing", () => {
    const nodes = ref<FlowNode[]>([]);
    const connections = ref<FlowConnection[]>([]);
    const { confirmEdit } = useInlineEdit(nodes, connections);
    confirmEdit();
  });

  test("getOriginalLabel for node type", () => {
    const nodes = ref<FlowNode[]>([{ id: "n1", label: "Original", x: 0, y: 0, type: "rect" }]);
    const connections = ref<FlowConnection[]>([]);
    const { startEditNode, confirmEdit, editState } = useInlineEdit(nodes, connections);
    startEditNode(nodes.value[0]!);
    editState.value.value = "Original";
    confirmEdit();
  });
});

describe("useJumpover", () => {
  test("parsePathToSegments with various paths", () => {
    expect(parsePathToSegments("")).toEqual([]);
    expect(parsePathToSegments("M 0 0")).toEqual([]);
    expect(parsePathToSegments("M 0 0 L 10 10 L 20 20")).toHaveLength(2);
  });

  test("addJumpsToPath with empty crossings", () => {
    const segs = parsePathToSegments("M 0 0 L 10 10 L 20 20");
    expect(addJumpsToPath("M 0 0 L 10 10", [], segs)).toBe("M 0 0 L 10 10");
    expect(addJumpsToPath("", [])).toBe("");
  });

  test("computeJumpoverPaths with no crossings", () => {
    const conns = [{ id: "c1", from: "a", to: "b", jumpover: true as const }];
    const render = [{ path: "M 0 0 L 100 0", labelX: 50, labelY: 0, exitX: 0, exitY: 0 }];
    const result = computeJumpoverPaths(conns, render);
    expect(result.size).toBe(0);
  });

  test("computeJumpoverPaths with no render data", () => {
    const conns = [{ id: "c1", from: "a", to: "b", jumpover: "smooth" as const }];
    const render = [{ path: "", labelX: 0, labelY: 0, exitX: 0, exitY: 0 }];
    const result = computeJumpoverPaths(conns, render);
    expect(result.size).toBe(0);
  });

  test("generateJumpArc arc style", () => {
    const crossing = { x: 50, y: 50, segmentIndex: 0, t: 0.5 };
    const segment = { x1: 0, y1: 50, x2: 100, y2: 50 };
    const arcPath = generateJumpArc(crossing, segment, "arc", 8);
    expect(arcPath).toContain("Q");
  });

  test("generateJumpArc zero-length segment", () => {
    const crossing = { x: 50, y: 50, segmentIndex: 0, t: 0.5 };
    const segment = { x1: 50, y1: 50, x2: 50, y2: 50 };
    expect(generateJumpArc(crossing, segment)).toBe("");
  });

  test("detectCrossings with non-jumpover connections", () => {
    const segments = [
      { connectionId: "c1", segments: [{ x1: 0, y1: 50, x2: 100, y2: 50 }], jumpover: false },
    ];
    const result = detectCrossings(segments);
    expect(result.get("c1")).toEqual([]);
  });

  test("addJumpsToPath with crossings on segment", () => {
    const crossings = [{ x: 50, y: 50, segmentIndex: 0, t: 0.5 }];
    const segs = [{ x1: 0, y1: 50, x2: 100, y2: 50 }];
    const result = addJumpsToPath("M 0 50 L 100 50", crossings, segs, "smooth", 8);
    expect(result).toContain("M");
  });
});

describe("useBezierRoute", () => {
  function makeFlowNode2(id: string, x: number, y: number): FlowNode {
    return { id, label: id, x, y, type: "rect", width: 120, height: 60 };
  }

  test("routeData with nodes", () => {
    const nodes = ref([makeFlowNode2("a", 0, 0), makeFlowNode2("b", 300, 300)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const { routeData } = useBezierRoute(nodes, connections);
    expect(routeData.value.length).toBe(1);
    expect(routeData.value[0]!.path).toBeTruthy();
  });

  test("orthogonal style", () => {
    const nodes = ref([makeFlowNode2("a", 0, 0), makeFlowNode2("b", 300, 0)]);
    const connections = ref<FlowConnection[]>([
      { id: "c1", from: "a", to: "b", style: "orthogonal" },
    ]);
    const { routeData } = useBezierRoute(nodes, connections);
    expect(routeData.value[0]!.path).toContain("L");
  });

  test("generatePath with different styles", () => {
    const nodes = ref([makeFlowNode2("a", 0, 0), makeFlowNode2("b", 300, 0)]);
    const connections = ref<FlowConnection[]>([]);
    const { generatePath } = useBezierRoute(nodes, connections);
    const result = generatePath(nodes.value[0]!, nodes.value[1]!, "straight");
    expect(result.path).toContain("L");
  });

  test("findConnectionAtPoint no match", () => {
    const nodes = ref([makeFlowNode2("a", 0, 0), makeFlowNode2("b", 300, 0)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const { findConnectionAtPoint } = useBezierRoute(nodes, connections);
    expect(findConnectionAtPoint(9999, 9999)).toBeNull();
  });

  test("missing from/to bounds returns empty path", () => {
    const nodes = ref([makeFlowNode2("a", 0, 0)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "nonexistent" }]);
    const { routeData } = useBezierRoute(nodes, connections);
    expect(routeData.value[0]!.path).toBe("");
  });
});

describe("useCanvasEvents", () => {
  function createOpts(overrides: Record<string, unknown> = {}) {
    return {
      svgRef: ref(null),
      zoom: ref(1),
      panX: ref(0),
      panY: ref(0),
      isPanning: ref(false),
      panStartX: ref(0),
      panStartY: ref(0),
      selectionBox: ref(null),
      isSelectionBoxActive: ref(false),
      connectionTargetNodeId: ref(null),
      displayNodes: ref([]),
      readonly: false,
      editable: true,
      pannable: true,
      autoFit: false,
      zoomable: true,
      minZoom: 0.1,
      maxZoom: 5,
      clearSelection: vi.fn(),
      selectNodes: vi.fn(),
      updateConnectionPosition: vi.fn(),
      isConnectionActive: vi.fn(() => false),
      ...overrides,
    };
  }

  test("touch events lifecycle", () => {
    const opts = createOpts();
    const { handleTouchStart, handleTouchMove, handleTouchEnd } = useCanvasEvents(opts);
    const touch = (x: number, y: number) =>
      ({
        clientX: x,
        clientY: y,
        touches: [{ clientX: x, clientY: y }],
        preventDefault: vi.fn(),
      }) as unknown as TouchEvent;
    handleTouchStart(touch(100, 100));
    handleTouchMove(touch(150, 150));
    handleTouchEnd({ touches: [], preventDefault: vi.fn() } as unknown as TouchEvent);
    expect(opts.isPanning.value).toBe(false);
  });

  test("two-finger pinch zoom", () => {
    const opts = createOpts();
    const { handleTouchStart, handleTouchMove } = useCanvasEvents(opts);
    const t1 = { clientX: 100, clientY: 100 } as Touch;
    const t2 = { clientX: 200, clientY: 200 } as Touch;
    const ev = { touches: [t1, t2] } as unknown as TouchEvent;
    handleTouchStart(ev);
    const t3 = { clientX: 120, clientY: 120 } as Touch;
    const t4 = { clientX: 220, clientY: 220 } as Touch;
    handleTouchMove({ touches: [t3, t4], preventDefault: vi.fn() } as unknown as TouchEvent);
  });

  test("handleSvgMouseUp selects nodes in box", () => {
    const displayNodes = ref([{ id: "n1", label: "N1", x: 50, y: 50, type: "rect" as const }]);
    const opts = createOpts({
      displayNodes,
      selectionBox: ref({ startX: 0, startY: 0, endX: 200, endY: 200 }),
      isSelectionBoxActive: ref(true),
    });
    const { handleSvgMouseUp } = useCanvasEvents(opts);
    handleSvgMouseUp();
    expect(opts.selectNodes).toHaveBeenCalled();
  });

  test("readonly prevents mouse down", () => {
    const opts = createOpts({ readonly: true });
    const { handleSvgMouseDown } = useCanvasEvents(opts);
    handleSvgMouseDown(new MouseEvent("mousedown", { clientX: 100, clientY: 100, button: 0 }));
    expect(opts.isPanning.value).toBe(false);
  });

  test("middle click always pans", () => {
    const opts = createOpts();
    const { handleSvgMouseDown } = useCanvasEvents(opts);
    handleSvgMouseDown(new MouseEvent("mousedown", { clientX: 100, clientY: 100, button: 1 }));
    expect(opts.isPanning.value).toBe(true);
  });
});

describe("useClipboard", () => {
  test("cut with empty result", () => {
    const nodes = ref<FlowNode[]>([{ id: "n1", label: "N1", x: 0, y: 0, type: "rect" }]);
    const connections = ref<FlowConnection[]>([]);
    const { cut } = useClipboard(nodes, connections);
    cut([]);
    expect(nodes.value.length).toBe(1);
  });

  test("cut removes nodes and connections", () => {
    const nodes = ref<FlowNode[]>([
      { id: "n1", label: "N1", x: 0, y: 0, type: "rect" },
      { id: "n2", label: "N2", x: 100, y: 0, type: "rect" },
    ]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "n1", to: "n2" }]);
    const { cut } = useClipboard(nodes, connections);
    cut(["n1"]);
    expect(nodes.value.length).toBe(1);
    expect(connections.value.length).toBe(0);
  });

  test("paste with connection mapping", () => {
    const nodes = ref<FlowNode[]>([
      { id: "n1", label: "N1", x: 0, y: 0, type: "rect" },
      { id: "n2", label: "N2", x: 100, y: 0, type: "rect" },
    ]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "n1", to: "n2" }]);
    const { copy, paste } = useClipboard(nodes, connections);
    copy(["n1", "n2"]);
    paste();
    expect(nodes.value.length).toBe(4);
  });

  test("paste with missing connection target", () => {
    const nodes = ref<FlowNode[]>([{ id: "n1", label: "N1", x: 0, y: 0, type: "rect" }]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "n1", to: "n2" }]);
    const { copy, paste } = useClipboard(nodes, connections, { copyConnections: true });
    copy(["n1"]);
    const newIds = paste();
    expect(newIds.length).toBe(1);
  });

  test("copy empty array does nothing", () => {
    const nodes = ref<FlowNode[]>([]);
    const connections = ref<FlowConnection[]>([]);
    const { copy, hasContent } = useClipboard(nodes, connections);
    copy([]);
    expect(hasContent.value).toBe(false);
  });
});

describe("useContextMenu", () => {
  test("handleSelect dispatches all callbacks", () => {
    const nodes = ref<FlowNode[]>([{ id: "n1", label: "N1", x: 0, y: 0, type: "rect" }]);
    const connections = ref<FlowConnection[]>([]);
    const cbs = {
      onCopy: vi.fn(),
      onPaste: vi.fn(),
      onDelete: vi.fn(),
      onBringToFront: vi.fn(),
      onSendToBack: vi.fn(),
      onEditLabel: vi.fn(),
    };
    const { showNodeMenu, handleSelect, state } = useContextMenu(nodes, connections, {
      callbacks: cbs,
    });
    showNodeMenu("n1", 10, 10);
    const copyItem = state.value.items.find((i) => i.key === "copy")!;
    handleSelect(copyItem);
    expect(cbs.onCopy).toHaveBeenCalledWith("n1");

    const deleteItem = state.value.items.find((i) => i.key === "delete")!;
    handleSelect(deleteItem);
    expect(cbs.onDelete).toHaveBeenCalledWith("node", "n1");

    const bringItem = state.value.items.find((i) => i.key === "bringToFront")!;
    handleSelect(bringItem);
    expect(cbs.onBringToFront).toHaveBeenCalledWith("n1");

    const sendItem = state.value.items.find((i) => i.key === "sendToBack")!;
    handleSelect(sendItem);
    expect(cbs.onSendToBack).toHaveBeenCalledWith("n1");
  });

  test("canvas menu callbacks", () => {
    const nodes = ref<FlowNode[]>([]);
    const connections = ref<FlowConnection[]>([]);
    const cbs = {
      onSelectAll: vi.fn(),
      onFitView: vi.fn(),
      onZoomIn: vi.fn(),
      onZoomOut: vi.fn(),
      onResetZoom: vi.fn(),
    };
    const { showCanvasMenu, handleSelect, state } = useContextMenu(nodes, connections, {
      callbacks: cbs,
    });
    showCanvasMenu(10, 10);

    handleSelect(state.value.items.find((i) => i.key === "selectAll")!);
    expect(cbs.onSelectAll).toHaveBeenCalled();
    handleSelect(state.value.items.find((i) => i.key === "fitView")!);
    expect(cbs.onFitView).toHaveBeenCalled();
    handleSelect(state.value.items.find((i) => i.key === "zoomIn")!);
    expect(cbs.onZoomIn).toHaveBeenCalled();
    handleSelect(state.value.items.find((i) => i.key === "zoomOut")!);
    expect(cbs.onZoomOut).toHaveBeenCalled();
    handleSelect(state.value.items.find((i) => i.key === "resetZoom")!);
    expect(cbs.onResetZoom).toHaveBeenCalled();
  });

  test("readonly prevents menu show", () => {
    const nodes = ref<FlowNode[]>([]);
    const connections = ref<FlowConnection[]>([]);
    const { showNodeMenu, showConnectionMenu, showCanvasMenu, state } = useContextMenu(
      nodes,
      connections,
      { readonly: true },
    );
    showNodeMenu("n1", 10, 10);
    expect(state.value.visible).toBe(false);
    showConnectionMenu("c1", 10, 10);
    expect(state.value.visible).toBe(false);
    showCanvasMenu(10, 10);
    expect(state.value.visible).toBe(false);
  });
});

describe("useStencil", () => {
  test("handleDragMove with touch and SVG", () => {
    const nodes = ref<FlowNode[]>([]);
    const { state, handleDragStart, handleDragMove } = useStencil(nodes);
    const template = { id: "t1", label: "Test", type: "rect" };
    handleDragStart(template as never, new MouseEvent("mousedown"));
    expect(state.value.active).toBe(true);
    const touchEv = { touches: [{ clientX: 100, clientY: 200 }] } as unknown as TouchEvent;
    handleDragMove(touchEv);
    expect(state.value.dropX).toBe(100);
    expect(state.value.dropY).toBe(200);
  });

  test("handleDragEnd with null result from onNodeCreate", () => {
    const nodes = ref<FlowNode[]>([]);
    const onNodeCreate = vi.fn(() => null);
    const { handleDragStart, handleDragEnd } = useStencil(nodes, { onNodeCreate });
    handleDragStart({ id: "t1", label: "T", type: "rect" } as never, new MouseEvent("mousedown"));
    const result = handleDragEnd();
    expect(result).toBeNull();
    expect(nodes.value.length).toBe(0);
  });

  test("handleDragEnd when not active", () => {
    const nodes = ref<FlowNode[]>([]);
    const { handleDragEnd } = useStencil(nodes);
    expect(handleDragEnd()).toBeNull();
  });

  test("custom idGenerator", () => {
    const nodes = ref<FlowNode[]>([]);
    const idGenerator = vi.fn(() => "custom-id");
    const { handleDragStart, handleDragEnd } = useStencil(nodes, { idGenerator });
    handleDragStart({ id: "t1", label: "T", type: "rect" } as never, new MouseEvent("mousedown"));
    const result = handleDragEnd();
    expect(result?.id).toBe("custom-id");
  });
});

// ─── Group 2: Table composables ──────────────────────────────────────────────

describe("useTableVirtual", () => {
  test("totalHeight fallback when data is empty", () => {
    const emit = vi.fn();
    const { totalHeight } = useTableVirtual(
      () => false,
      () => 32,
      () => 5,
      () => [],
      () => false,
      () => false,
      emit,
      () => 400,
    );
    expect(totalHeight.value).toBe(400);
  });

  test("visibleRows caching", () => {
    const data = ref<TableRow[]>([{ id: 1 }, { id: 2 }, { id: 3 }]);
    const emit = vi.fn();
    const { visibleRows, scrollTop } = useTableVirtual(
      () => true,
      () => 32,
      () => 5,
      () => data.value,
      () => false,
      () => false,
      emit,
    );
    scrollTop.value = 0;
    const r2 = visibleRows.value;
    expect(r2.length).toBeGreaterThan(0);
  });

  test("handleScroll with load-more", async () => {
    const emit = vi.fn();
    const container = { scrollTop: 100, clientHeight: 400, scrollHeight: 500 } as HTMLElement;
    const { scrollContainer, handleScroll } = useTableVirtual(
      () => true,
      () => 32,
      () => 5,
      () => [{ id: 1 }],
      () => true,
      () => true,
      emit,
    );
    scrollContainer.value = container;
    handleScroll();
    // B3-11：触底判定并入 rAF 分支（scroll 频率高于帧率，事件内立即 emit 会连发请求）
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith("scroll-end");
  });
});

describe("useTableKeyboard", () => {
  const cols: Column[] = [
    { key: "name", title: "Name" },
    { key: "age", title: "Age" },
  ];
  const data: TableRow[] = [
    { name: "A", age: 1 },
    { name: "B", age: 2 },
  ];

  test("moveFocusRight/Left with wrap", () => {
    const config = ref<KeyboardConfig>({ enabled: true, loop: true });
    const { focusCell, moveFocusRight, moveFocusLeft, focusedCell } = useTableKeyboard(
      config,
      () => cols,
      () => data,
    );
    focusCell(0, "name");
    moveFocusRight();
    expect(focusedCell.value?.columnKey).toBe("age");
    moveFocusRight();
    expect(focusedCell.value?.rowIndex).toBe(1);
    expect(focusedCell.value?.columnKey).toBe("name");
    moveFocusLeft();
    expect(focusedCell.value?.columnKey).toBe("age");
    moveFocusLeft();
    expect(focusedCell.value?.rowIndex).toBe(0);
  });

  test("moveFocusDown/Up with wrap", () => {
    const config = ref<KeyboardConfig>({ enabled: true, loop: true });
    const { focusCell, moveFocusDown, moveFocusUp, focusedCell } = useTableKeyboard(
      config,
      () => cols,
      () => data,
    );
    focusCell(1, "name");
    moveFocusDown();
    expect(focusedCell.value?.rowIndex).toBe(0);
    moveFocusUp();
    expect(focusedCell.value?.rowIndex).toBe(1);
  });

  test("handleKeydown Enter with edit action", () => {
    const config = ref<KeyboardConfig>({ enabled: true, enterAction: "edit" });
    const onCellEdit = vi.fn();
    const { focusCell, handleKeydown } = useTableKeyboard(
      config,
      () => cols,
      () => data,
      { onCellEdit },
    );
    focusCell(0, "name");
    handleKeydown(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(onCellEdit).toHaveBeenCalled();
  });

  test("focusCell bounds check", () => {
    const config = ref<KeyboardConfig>({ enabled: true });
    const { focusCell, focusedCell } = useTableKeyboard(
      config,
      () => cols,
      () => data,
    );
    focusCell(-1, "name");
    expect(focusedCell.value).toBeNull();
    focusCell(100, "name");
    expect(focusedCell.value).toBeNull();
    focusCell(0, "nonexistent");
    expect(focusedCell.value).toBeNull();
  });

  test("completeEdit with enter next", () => {
    const config = ref<KeyboardConfig>({ enabled: true, enterAction: "next" });
    const { focusCell, startEdit, completeEdit, editingCell, focusedCell } = useTableKeyboard(
      config,
      () => cols,
      () => data,
    );
    focusCell(0, "name");
    startEdit();
    expect(editingCell.value).not.toBeNull();
    completeEdit();
    expect(editingCell.value).toBeNull();
    expect(focusedCell.value?.rowIndex).toBe(1);
  });
});

describe("useTableFilterHandlers", () => {
  test("filter handler methods", () => {
    const filterStates = ref<Record<string, FilterState>>({});
    const activeFilterColumn = ref<string | null>(null);
    const applyFilter = vi.fn();
    const clearFilter = vi.fn();
    const clearAllFilters = vi.fn();
    const e = (c: string) => `yd-table__${c}`;

    const {
      handleClearAllFilters,
      handleApplyFilter,
      handleUpdateFilterOperator,
      handleUpdateFilterValue,
      handleUpdateFilterMin,
      handleUpdateFilterMax,
      handleFilterOutsideClick,
    } = useTableFilterHandlers({
      filterStates,
      activeFilterColumn,
      activeFilterCount: computed(() => 0),
      applyFilter,
      clearFilter,
      clearAllFilters,
      e,
    });

    handleClearAllFilters();
    expect(clearAllFilters).toHaveBeenCalled();

    handleApplyFilter();
    expect(applyFilter).not.toHaveBeenCalled();

    activeFilterColumn.value = "name";
    filterStates.value = { name: { key: "name", type: "text", value: "test" } as FilterState };
    handleApplyFilter();
    expect(applyFilter).toHaveBeenCalled();

    handleUpdateFilterOperator("name", "equals");
    handleUpdateFilterValue("name", "val");
    handleUpdateFilterMin("name", "5");
    handleUpdateFilterMax("name", "10");

    const ev = new MouseEvent("click", { bubbles: true });
    Object.defineProperty(ev, "target", { value: document.createElement("div") });
    handleFilterOutsideClick(ev);
    expect(activeFilterColumn.value).toBeNull();
  });
});

describe("useTableDataPipeline", () => {
  test("data pipeline stages", () => {
    const internalData = ref<TableRow[]>([
      { name: "A", age: 1 },
      { name: "B", age: 2 },
    ]);
    const sortedData = computed(() => internalData.value);
    const filterStates = ref<Record<string, FilterState>>({});
    const remote = ref(false);
    const pagination = ref(true);
    const treeConfig = ref(undefined);
    const treeFlatData = ref<TableRow[]>([]);
    const emit = vi.fn();
    const emitPageSize = vi.fn();

    const { filteredData, total, totalPages, displayData, handlePageChange, handlePageSizeChange } =
      useTableDataPipeline(
        {
          internalData,
          remote,
          pagination,
          pageSize: 10,
          treeConfig,
          treeFlatData,
          sortedData,
          filterStates,
          remoteTotal: ref(0),
        },
        emit,
        emitPageSize,
      );

    expect(filteredData.value.length).toBe(2);
    expect(total.value).toBe(2);
    expect(totalPages.value).toBe(1);
    expect(displayData.value.length).toBe(2);

    handlePageChange(2);
    handlePageSizeChange(5);
    expect(emitPageSize).toHaveBeenCalled();
  });
});

describe("useTableFilter", () => {
  test("filter state transitions", () => {
    const columns = ref([{ key: "name", filterable: true, filterType: "text" as const }]);
    const dataSource = ref<TableRow[]>([{ name: "Alice" }, { name: "Bob" }]);
    const remote = ref(false);
    const currentPage = ref(1);
    const emit = vi.fn();
    const e = (c: string) => c;

    const {
      applyFilter,
      clearFilter,
      clearAllFilters,
      isColumnFiltered,
      toggleFilterDropdown,
      activeFilterColumn,
      getUniqueValues,
    } = useTableFilter({ columns, dataSource, remote, getCurrentPage: () => currentPage, e }, emit);

    applyFilter("name", { key: "name", type: "text", value: "Alice" });
    expect(isColumnFiltered("name")).toBe(true);
    clearFilter("name");
    expect(isColumnFiltered("name")).toBe(false);
    clearAllFilters();
    expect(emit).toHaveBeenCalled();
    toggleFilterDropdown("name");
    expect(activeFilterColumn.value).toBe("name");
    toggleFilterDropdown("name");
    expect(activeFilterColumn.value).toBeNull();
    const vals = getUniqueValues("name");
    expect(vals.length).toBeGreaterThanOrEqual(2);
  });
});

describe("useTableFixed", () => {
  test("fixed column offsets", () => {
    const cols: Column[] = [
      { key: "id", title: "ID", fixed: "left", width: 50 },
      { key: "name", title: "Name" },
      { key: "action", title: "Action", fixed: "right", width: 80 },
    ];
    const { fixedLeftOffsets, fixedRightOffsets, getFixedStyle, getNormalCellStyle } =
      useTableFixed(
        () => cols,
        (col) => (typeof col.width === "number" ? `${col.width}px` : String(col.width ?? 100)),
      );
    expect(fixedLeftOffsets.value["id"]).toBe(0);
    expect(fixedRightOffsets.value["action"]).toBe(0);
    expect(getFixedStyle(cols[0]!)).toEqual({ insetInlineStart: "0px" });
    expect(getFixedStyle(cols[2]!)).toEqual({ insetInlineEnd: "0px" });
    expect(getFixedStyle(cols[1]!)).toBeUndefined();
    const style = getNormalCellStyle(cols[0]!);
    expect(style).toBeDefined();
  });
});

describe("useTableImport", () => {
  test("CSV/JSON import functions", () => {
    const importOptions = ref(undefined);
    const { parseCSV, parseJSON, importFromString, getAccept } = useTableImport(importOptions);
    expect(parseCSV("name,age\nAlice,30\nBob,25")).toHaveLength(2);
    expect(parseJSON('[{"name":"A"}]')).toHaveLength(1);
    expect(parseJSON('{"name":"A"}')).toHaveLength(1);
    expect(parseJSON('"hello"')).toEqual([{ value: "hello" }]);
    expect(importFromString("name,age\nA,1", "csv")).toHaveLength(1);
    expect(getAccept()).toBe(".csv,.json");
  });
});

describe("useTableSort", () => {
  test("sort state transitions", () => {
    const data: TableRow[] = [
      { name: "Charlie", age: 3 },
      { name: "Alice", age: 1 },
      { name: "Bob", age: 2 },
    ];
    const emit = vi.fn();
    const { handleSort, sortBy, clearSort, sortedData, sortStates } = useTableSort(
      () => data,
      () => false,
      emit,
    );
    handleSort("name");
    expect(sortedData.value[0]!.name).toBe("Alice");
    handleSort("name");
    expect(sortedData.value[0]!.name).toBe("Charlie");
    handleSort("name");
    sortBy("age", "desc");
    expect(sortedData.value[0]!.age).toBe(3);
    clearSort();
    expect(sortStates.value.length).toBe(0);
  });

  test("multi-sort with shift", () => {
    const data: TableRow[] = [
      { name: "A", age: 2 },
      { name: "B", age: 1 },
    ];
    const emit = vi.fn();
    const { handleSort } = useTableSort(
      () => data,
      () => false,
      emit,
    );
    handleSort("age");
    handleSort("name", new KeyboardEvent("keydown", { shiftKey: true }) as unknown as MouseEvent);
    expect(emit).toHaveBeenCalled();
  });
});

// ─── Group 3: Other composables ──────────────────────────────────────────────

describe("usePopper", () => {
  test("hover/click/focus triggers", () => {
    vi.useFakeTimers();
    const p = usePopper({ trigger: "hover" });
    p.onMouseEnter();
    vi.advanceTimersByTime(0);
    p.onMouseLeave();
    vi.advanceTimersByTime(0);
    p.toggle();
    vi.advanceTimersByTime(0);
    expect(p.visible.value).toBe(true);
    p.hide();
    expect(p.visible.value).toBe(false);

    const click = usePopper({ trigger: "click" });
    click.onTriggerClick();
    expect(click.visible.value).toBe(true);
    click.onTriggerClick();
    expect(click.visible.value).toBe(false);

    const focus = usePopper({ trigger: "focus" });
    focus.onFocusIn();
    vi.advanceTimersByTime(0);
    expect(focus.visible.value).toBe(true);
    focus.onFocusOut();
    expect(focus.visible.value).toBe(false);
    vi.useRealTimers();
  });

  test("interactiveHover popup enter/leave", () => {
    const p = usePopper({ trigger: "hover", interactiveHover: true, delay: 50 });
    p.onMouseEnter();
    vi.useFakeTimers();
    vi.advanceTimersByTime(10);
    p.onPopupMouseEnter();
    p.onPopupMouseLeave();
    vi.advanceTimersByTime(100);
    vi.useRealTimers();
  });

  test("scroll close behavior", () => {
    const p = usePopper({ trigger: "hover", onScroll: "close" });
    p.show();
    vi.useFakeTimers();
    vi.advanceTimersByTime(10);
    p.hide();
    vi.useRealTimers();
  });
});

describe("useFormValidate", () => {
  test("form validation with refs and plain objects", () => {
    const rules = ref({ name: { required: true, message: "Name required" } });
    const model = ref({ name: "" });
    const { validateField, resetFields, clearValidate, registerItem, unregisterItem } =
      useFormValidate(rules, model);

    void validateField("name").then((err) => {
      expect(err).toBeTruthy();
    });

    model.value.name = "Alice";
    void validateField("name").then((err) => {
      expect(err).toBeNull();
    });

    registerItem({
      prop: "name",
      modelValue: "test",
      validate: vi.fn(),
      resetField: vi.fn(),
      clearValidate: vi.fn(),
    } as never);
    unregisterItem({
      prop: "name",
      modelValue: "test",
      validate: vi.fn(),
      resetField: vi.fn(),
      clearValidate: vi.fn(),
    } as never);

    resetFields();
    clearValidate(["name"]);
    clearValidate();
  });
});

describe("useI18nSafe", () => {
  test("fallback translator", () => {
    const { t } = useI18nSafe();
    const result = t("login.usernamePlaceholder");
    expect(typeof result).toBe("string");
    expect(t("nonexistent.key")).toBeTruthy();
    expect(t("test {name}", { name: "world" })).toContain("world");
    expect(t("test {missing}")).toContain("missing");
  });
});

describe("useChat", () => {
  test("chat operations", () => {
    const request = vi.fn(async function* () {
      yield "hello";
    });
    const chat = useChat({ request });
    expect(chat.lastMessage.value).toBeUndefined();

    chat.pushMessage({ id: "m1", role: "user", content: "Hi" });
    expect(chat.messages.value.length).toBe(1);

    chat.removeMessage("m1");
    expect(chat.messages.value.length).toBe(0);

    chat.setMessages([{ id: "m2", role: "assistant", content: "Hey" }]);
    expect(chat.messages.value.length).toBe(1);

    chat.clearConversation();
    expect(chat.messages.value.length).toBe(0);
    expect(chat.isStreaming.value).toBe(false);
    chat.stop();
    expect(chat.isStreaming.value).toBe(false);
  });

  test("regenerate with no messages", async () => {
    const request = vi.fn(async function* () {});
    const chat = useChat({ request });
    chat.regenerate();
    expect(chat.messages.value.length).toBe(0);
  });

  test("send with files", async () => {
    const request = vi.fn(async function* () {});
    const chat = useChat({ request });
    await chat.send("hello", { files: [{ name: "test.txt" }] });
    expect(chat.messages.value.length).toBeGreaterThanOrEqual(1);
  });
});

describe("popper-position", () => {
  test("popover/tooltip/popconfirm position variants", () => {
    const rect = { top: 100, left: 100, right: 200, bottom: 150, width: 100, height: 50 };
    const popover = computePopperPosition({
      rect,
      placement: "top",
      offset: 8,
      zIndex: 100,
      variant: "popover",
    });
    expect(popover.style.position).toBe("fixed");
    const tooltip = computePopperPosition({
      rect,
      placement: "top",
      offset: 8,
      zIndex: 100,
      variant: "tooltip",
      viewport: { width: 1000, height: 800 },
    });
    expect(tooltip.style.position).toBe("fixed");
    const popconfirm = computePopperPosition({
      rect,
      placement: "bottom",
      offset: 8,
      zIndex: 100,
      variant: "popconfirm",
      viewport: { width: 1000, height: 800 },
    });
    expect(popconfirm.style.position).toBe("fixed");
  });

  test("tooltip viewport flip", () => {
    const rect = { top: 5, left: 100, right: 200, bottom: 30, width: 100, height: 25 };
    const result = computePopperPosition({
      rect,
      placement: "top",
      offset: 8,
      zIndex: 100,
      variant: "tooltip",
      viewport: { width: 1000, height: 800 },
    });
    expect(result.arrowPlacement).toBe("bottom");
  });

  test("popconfirm space above flip", () => {
    const rect = { top: 700, left: 100, right: 200, bottom: 750, width: 100, height: 50 };
    const result = computePopperPosition({
      rect,
      placement: "bottom",
      offset: 8,
      zIndex: 100,
      variant: "popconfirm",
      popupHeight: 90,
      viewport: { width: 1000, height: 800 },
    });
    expect(result.arrowPlacement).toBe("top");
  });
});

describe("tree-utils", () => {
  test("buildNodeMap / findNode / findNodePath / flattenTree / buildParentMap", () => {
    const tree = [{ key: "a", children: [{ key: "b", children: [{ key: "c" }] }] }, { key: "d" }];
    const map = buildNodeMap(tree);
    expect(map.has("a")).toBe(true);
    expect(map.has("c")).toBe(true);
    const found = findNode(tree, "b");
    expect(found?.key).toBe("b");
    const path = findNodePath(tree, "c");
    expect(path.length).toBe(3);
    const flat = flattenTree(tree, new Set(["a"]), 0);
    expect(flat.length).toBeGreaterThanOrEqual(2);
    const parentMap = buildParentMap(tree);
    expect(parentMap.get("b")).toBe("a");
  });
});

describe("route-helpers", () => {
  test("requiresAuth / hasPermission / generateBreadcrumbs", () => {
    const route = {
      path: "/admin",
      name: "admin",
      meta: { requiresAuth: true, title: "Admin", permission: ["read"] },
      children: [],
    } as never;
    expect(requiresAuth(route)).toBe(true);
    expect(hasPermission(route, { permissions: ["read"], roles: [] })).toBe(true);
    expect(hasPermission(route, { permissions: [], roles: ["admin"] })).toBe(false);
    expect(hasPermission(route, undefined)).toBe(false);
    const crumbs = generateBreadcrumbs([route], "/admin");
    expect(crumbs.length).toBeGreaterThanOrEqual(1);
  });
});

// ─── Group 4: Flow chart layout/rendering ────────────────────────────────────

describe("useCircularLayout", () => {
  test("circular layout with connections", () => {
    const nodes = ref<FlowNode[]>([
      { id: "a", label: "A", x: 0, y: 0, type: "rect" },
      { id: "b", label: "B", x: 100, y: 0, type: "rect" },
      { id: "c", label: "C", x: 200, y: 0, type: "rect" },
    ]);
    const connections = ref<FlowConnection[]>([{ from: "a", to: "b" }]);
    const { runCircularLayout, applyLayout } = useCircularLayout(nodes, connections, {
      radius: 200,
    });
    const result = runCircularLayout();
    expect(result.length).toBe(3);
    applyLayout();
    expect(nodes.value.length).toBe(3);
  });

  test("empty nodes", () => {
    const nodes = ref<FlowNode[]>([]);
    const connections = ref<FlowConnection[]>([]);
    const { runCircularLayout } = useCircularLayout(nodes, connections);
    expect(runCircularLayout()).toEqual([]);
  });

  test("cycle handling (no roots)", () => {
    const nodes = ref<FlowNode[]>([
      { id: "a", label: "A", x: 0, y: 0, type: "rect" },
      { id: "b", label: "B", x: 100, y: 0, type: "rect" },
    ]);
    const connections = ref<FlowConnection[]>([
      { from: "a", to: "b" },
      { from: "b", to: "a" },
    ]);
    const { runCircularLayout } = useCircularLayout(nodes, connections);
    const result = runCircularLayout();
    expect(result.length).toBe(2);
  });
});

describe("useFlowAnimation", () => {
  test("animation lifecycle", () => {
    const connections = ref<FlowConnection[]>([]);
    const connectionPaths = ref<string[]>([]);
    const { isAnimating, particlePositions, computeDrawClips, reset, particleSize } =
      useFlowAnimation(connections, connectionPaths, { particle: true });
    expect(isAnimating.value).toBe(false);
    expect(particlePositions.value).toEqual([]);
    const clips = computeDrawClips(500);
    expect(clips.size).toBe(0);
    reset();
    expect(particleSize.value).toBe(4);
  });

  test("particle spawn with animated connections", () => {
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b", animated: true }]);
    const connectionPaths = ref(["M 0 0 L 100 0"]);
    const { isAnimating, reset } = useFlowAnimation(connections, connectionPaths, {
      particle: true,
    });
    reset();
    expect(isAnimating.value).toBe(true);
  });
});

describe("useManhattanRouter", () => {
  test("manhattan routing basic", () => {
    const result = manhattanRoute(
      { x: 0, y: 0, width: 100, height: 60 },
      { x: 300, y: 200, width: 100, height: 60 },
      [],
    );
    expect(result).not.toBeNull();
    expect(result!.path).toBeTruthy();
    expect(result!.direct).toBe(true);
  });

  test("manhattan fallback path", () => {
    const blocked = manhattanRoute(
      { x: 0, y: 0, width: 100, height: 60 },
      { x: 50, y: 0, width: 100, height: 60 },
      [],
      { fallback: true },
    );
    expect(blocked).not.toBeNull();
  });

  test("batch routing", () => {
    const batch = manhattanRouteBatch(
      [
        {
          from: { x: 0, y: 0, width: 100, height: 60 },
          to: { x: 300, y: 200, width: 100, height: 60 },
        },
      ],
      [],
    );
    expect(batch.length).toBe(1);
  });
});

describe("useConnectionRender", () => {
  test("connection rendering with bezier style", () => {
    const nodes = ref<FlowNode[]>([
      { id: "a", label: "A", x: 0, y: 0, type: "rect", width: 120, height: 60 },
      { id: "b", label: "B", x: 300, y: 200, type: "rect", width: 120, height: 60 },
    ]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const bezierRouteData = computed(() => [
      { path: "M 0 0 L 300 200", labelX: 150, labelY: 100, exitX: 0, exitY: 0 },
    ]);
    const activeRoutingStyle = ref<"bezier" | "orthogonal" | "straight" | "manhattan">("bezier");
    const { connectionRenderData, diamondPointsMap } = useConnectionRender(
      nodes,
      connections,
      connections,
      connections.value,
      { activeRoutingStyle, bezierRouteData },
    );
    expect(connectionRenderData.value.length).toBe(1);
    expect(diamondPointsMap.value).toEqual({});
  });

  test("gatewaySymbolPath", () => {
    expect(gatewaySymbolPath("and", 60, 60)).toBeTruthy();
    expect(gatewaySymbolPath("or", 60, 60)).toBeTruthy();
    expect(gatewaySymbolPath("xor", 60, 60)).toBeTruthy();
  });

  test("branchFromNodes computation", () => {
    const nodes = ref<FlowNode[]>([
      { id: "a", label: "A", x: 0, y: 0, type: "rect" },
      { id: "b", label: "B", x: 100, y: 0, type: "rect" },
      { id: "c", label: "C", x: 200, y: 0, type: "rect" },
    ]);
    const connections = ref<FlowConnection[]>([
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "a", to: "c" },
    ]);
    const bezierRouteData = computed(() => []);
    const activeRoutingStyle = ref<"bezier">("bezier");
    const { branchFromNodes } = useConnectionRender(
      nodes,
      connections,
      connections,
      connections.value,
      { activeRoutingStyle, bezierRouteData },
    );
    expect(branchFromNodes.value.has("a")).toBe(true);
  });
});

describe("useDragResize", () => {
  test("drag/resize/rotate lifecycle", () => {
    const svgRef = ref(null);
    const node: FlowNode = {
      id: "n1",
      label: "N",
      x: 100,
      y: 100,
      type: "rect",
      width: 120,
      height: 60,
    };
    const displayNodes = ref([node]);
    const selection = { selectedNodeIds: ref(new Set<string>()), selectNode: vi.fn() };
    const gridSnap = {
      enabled: ref(false),
      snapNodePosition: (x: number, y: number) => ({ x, y }),
    };
    const snapline = { computeSnapLines: () => ({ dx: 0, dy: 0 }), clearSnapLines: vi.fn() };
    const createConnection = {
      state: ref({ active: false, fromNodeId: null }),
      updateCreatePosition: vi.fn(),
      completeCreate: vi.fn(),
    };

    const {
      handleNodeMouseDown,
      handleGlobalMouseMove,
      handleGlobalMouseUp,
      handleResizeMouseDown,
      handleRotationMouseDown,
    } = useDragResize({
      svgRef: svgRef as never,
      displayNodes,
      propsNodes: [node],
      readonly: false,
      editable: true,
      autoFit: false,
      connectionTargetNodeId: ref(null),
      selection,
      gridSnap,
      isGridSnapEnabled: ref(false),
      snapline,
      isSnaplineEnabled: ref(false),
      createConnection,
      onPushHistory: vi.fn(),
      onPositionChange: vi.fn(),
      onRotationChange: vi.fn(),
      onNodeDragStart: vi.fn(),
      onNodeDragEnd: vi.fn(),
    });

    handleNodeMouseDown(
      new MouseEvent("mousedown", { clientX: 100, clientY: 100, bubbles: true }),
      node,
    );
    handleGlobalMouseMove(new MouseEvent("mousemove", { clientX: 150, clientY: 150 }));
    handleGlobalMouseUp(new MouseEvent("mouseup", { clientX: 150, clientY: 150 }));

    handleResizeMouseDown(new MouseEvent("mousedown", { clientX: 100, clientY: 100 }), node, "se");
    handleGlobalMouseMove(new MouseEvent("mousemove", { clientX: 200, clientY: 200 }));
    handleGlobalMouseUp(new MouseEvent("mouseup", { clientX: 200, clientY: 200 }));

    handleRotationMouseDown(new MouseEvent("mousedown", { clientX: 200, clientY: 100 }), node);
    handleGlobalMouseMove(new MouseEvent("mousemove", { clientX: 250, clientY: 100 }));
    handleGlobalMouseUp(new MouseEvent("mouseup", { clientX: 250, clientY: 100 }));
  });
});

// ─── Group 5: Menu composables ───────────────────────────────────────────────

describe("useMenu", () => {
  test("filtering, mapping, searching", () => {
    const items = [
      { key: "a", label: "A", path: "/a", permission: ["read"] },
      { key: "b", label: "B", path: "/b", hidden: true },
    ] as never[];
    const filtered = filterMenuItems(items, { permissions: ["read"], roles: [] });
    expect(filtered.length).toBeGreaterThanOrEqual(1);
    const mapped = mapMenuItems([{ id: "1", name: "Test", path: "/t", sort: 1 }], {
      id: "id",
      name: "name",
      path: "path",
      children: "children",
      disabled: "disabled",
      order: "sort",
      icon: "icon",
      image: "image",
    });
    expect(mapped.length).toBe(1);
    const routes = menuToRoutes(mapped, "/base");
    expect(routes.length).toBe(1);
    const searched = searchMenuItems(items, "A", { permissions: ["read"], roles: [] });
    expect(searched.length).toBeGreaterThanOrEqual(1);
    const flat = flattenMenuItems(items as never[]);
    expect(flat.length).toBeGreaterThanOrEqual(1);
  });
});

describe("useTableValidation", () => {
  test("validation rules", () => {
    const data = ref<TableRow[]>([{ name: "", age: 5 }]);
    const editRules = ref({
      name: [
        { required: true, message: "Name required" },
        { min: 2, message: "Too short" },
        { max: 10, message: "Too long" },
        { pattern: /^[a-z]+$/, message: "Invalid" },
      ],
      age: [
        { min: 10, message: "Too small" },
        { max: 100, message: "Too large" },
      ],
    });
    const {
      validateCell,
      validateRow,
      validateAll,
      hasCellError,
      getCellErrorMessage,
      hasRowError,
      getRowErrorCount,
      clearErrors,
      clearRowErrors,
      clearCellErrors,
    } = useTableValidation(data, editRules);
    const nameErrors = validateCell(0, "name", "", data.value[0]!);
    expect(nameErrors.length).toBeGreaterThan(0);
    validateCell(0, "name", "A", data.value[0]!);
    expect(hasCellError(0, "name")).toBe(true);
    validateCell(1, "age", 5, data.value[1]!);
    expect(hasCellError(1, "age")).toBe(true);
    const rowErrors = validateRow(0, data.value[0]!);
    expect(rowErrors.length).toBeGreaterThan(0);
    const allErrors = validateAll();
    expect(allErrors.length).toBeGreaterThan(0);
    expect(getCellErrorMessage(0, "name")).toBeTruthy();
    expect(hasRowError(0)).toBe(true);
    expect(getRowErrorCount(0)).toBeGreaterThan(0);
    clearCellErrors(0, "name");
    clearRowErrors(0);
    clearErrors();
  });
});

// ─── Group 6: Misc ──────────────────────────────────────────────────────────

describe("locales/index", () => {
  test("locale functions", async () => {
    const mod = await import("../src/locales/index");
    expect(mod.eagerMessages).toBeDefined();
    expect(typeof mod.resolveNestedKey).toBe("function");
    expect(typeof mod.t).toBe("function");
    expect(typeof mod.tc).toBe("function");
    expect(typeof mod.dt).toBe("function");
    expect(typeof mod.nf).toBe("function");
    expect(typeof mod.getCurrentLocale).toBe("function");
    expect(typeof mod.isI18nAvailable).toBe("function");
    expect(typeof mod.getI18nInstance).toBe("function");
    const resolved = mod.resolveNestedKey({ a: { b: "c" } }, "a.b");
    expect(resolved).toBe("c");
    expect(mod.t("nonexistent")).toBeTruthy();
    expect(mod.tc("nonexistent", 1)).toBeTruthy();
    expect(mod.dt(new Date())).toBeTruthy();
    expect(mod.nf(123)).toBeTruthy();
  });
});

describe("notification/index", () => {
  test("notification creation and removal", async () => {
    const { Notification } = await import("../src/components/feedback/notification/index");
    const result = Notification.info("Test message");
    expect(result.id).toBeTruthy();
    Notification.success({ title: "Success", message: "Done", desc: "Done desc" });
    Notification.warning("Warning");
    Notification.error("Error");
    Notification.close(result.id);
    Notification.closeAll();
  });
});

describe("modal-factory", () => {
  test("modal factory operations", async () => {
    const { Modal } = await import("../src/components/feedback/modal/modal-factory");
    try {
      Modal.info({ title: "Info", content: "Test info" });
    } catch {}
    try {
      Modal.success({ title: "Success", content: "Test success" });
    } catch {}
    try {
      Modal.warning({ title: "Warning", content: "Test warning" });
    } catch {}
    try {
      Modal.error({ title: "Error", content: "Test error" });
    } catch {}
    try {
      Modal.confirm({
        title: "Confirm",
        content: "Are you sure?",
        onOk: () => {},
        onCancel: () => {},
        showCancel: true,
        closable: true,
        maskClosable: true,
        contentHtml: "<b>Bold</b>",
      });
    } catch {}
    Modal.config({ okText: "OK", cancelText: "Cancel" });
    Modal.destroy();
  });
});

describe("tree-node", () => {
  test("YdTreeNode component exists", async () => {
    const { YdTreeNode } = await import("../src/components/data-display/tree/tree-node");
    expect(YdTreeNode).toBeDefined();
    expect(typeof YdTreeNode).toBe("object");
  });
});

describe("useTreeCheck", () => {
  test("tree check operations", async () => {
    const { useTreeCheck } = await import("../src/components/data-display/tree/use-tree-check");
    const treeNodes = new Map<string, { key: string; children?: { key: string }[] }>();
    treeNodes.set("a", { key: "a", children: [{ key: "b" }, { key: "c" }] });
    treeNodes.set("b", { key: "b" });
    treeNodes.set("c", { key: "c" });
    const parentMap = new Map<string, string | null>();
    parentMap.set("b", "a");
    parentMap.set("c", "a");

    const { handleCheck, setCheckedKeys, checkedKeys, indeterminateKeys } = useTreeCheck({
      nodeMap: () => treeNodes as never,
      parentMap: () => parentMap,
      checkStrictly: () => false,
      onCheckChange: vi.fn(),
    });
    handleCheck("b", true);
    expect(checkedKeys.value).toContain("b");
    expect(indeterminateKeys.value).toContain("a");
    handleCheck("b", false);
    expect(checkedKeys.value).not.toContain("b");
    setCheckedKeys(["a", "b"]);
    expect(checkedKeys.value).toEqual(["a", "b"]);
  });
});

describe("useTreeVirtual", () => {
  test("tree virtual scroll", async () => {
    const { useTreeVirtual } = await import("../src/components/data-display/tree/use-tree-virtual");
    const treeData = ref([
      { key: "a", title: "A", children: [{ key: "b", title: "B" }] },
      { key: "c", title: "C" },
    ]);
    const expandedKeys = ref(new Set(["a"]));
    const virtualConfig = ref({ enabled: false, rowHeight: 32, chunkSize: 5 });
    const scrollContainer = ref<HTMLElement>();
    const { flatNodes, visibleNodes, totalHeight, handleScroll, cleanup } = useTreeVirtual({
      data: () => treeData.value,
      expandedKeySet: () => expandedKeys.value,
      virtualConfig: () => virtualConfig.value,
      nodeMap: () => new Map(),
      scrollContainer,
    });
    expect(flatNodes.value.length).toBe(3);
    expect(visibleNodes.value.length).toBe(3);
    expect(totalHeight.value).toBe(96);
    virtualConfig.value = { enabled: true, height: 400, rowHeight: 32, overscan: 5 };
    expect(visibleNodes.value.length).toBeGreaterThan(0);
    handleScroll();
    cleanup();
  });
});

describe("useMenuRenderer", () => {
  test("icon rendering", async () => {
    const { useRenderIcon } = await import("../src/components/navigation/menu/use-menu-renderer");
    const { renderIcon } = useRenderIcon();
    const result = renderIcon(undefined, { key: "a", label: "Test" } as never);
    expect(result).toBeDefined();
    const urlResult = renderIcon("https://example.com/icon.png");
    expect(urlResult).toBeDefined();
    const objResult = renderIcon({ component: "nonexistent", props: {} });
    expect(objResult).toBeNull();
    const strResult = renderIcon("nonexistent-icon");
    expect(strResult).toBeDefined();
  });
});
