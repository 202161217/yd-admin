/**
 * use-drag-resize 测试 — 节点拖拽、多选同步移动、吸附对齐、缩放手柄与旋转。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref, computed } from "vue";
import { useDragResize } from "../src/components/data-display/flow-chart/use-drag-resize";
import type { FlowNode } from "../src/components/data-display/flow-chart/types";
import type { WorldTransform } from "../src/components/data-display/flow-chart/utils";

function fakeSvg(): SVGSVGElement {
  const pt: { x: number; y: number; matrixTransform: () => { x: number; y: number } } = {
    x: 0,
    y: 0,
    matrixTransform: () => ({ x: pt.x, y: pt.y }),
  };
  return {
    getScreenCTM: () => ({ inverse: () => ({}) }),
    createSVGPoint: () => pt,
    getBoundingClientRect: () => ({ left: 0, top: 0 }) as DOMRect,
  } as unknown as SVGSVGElement;
}

function mouseEvent(overrides: Partial<MouseEvent> = {}): MouseEvent {
  return {
    clientX: 0,
    clientY: 0,
    ctrlKey: false,
    metaKey: false,
    target: document.createElement("div"),
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
    ...overrides,
  } as unknown as MouseEvent;
}

interface Harness {
  nodes: FlowNode[];
  propsNodes: FlowNode[];
  displayNodes: ReturnType<typeof computed<FlowNode[]>>;
  svgRef: ReturnType<typeof ref<SVGSVGElement | null>>;
  selectedNodeIds: ReturnType<typeof ref<Set<string>>>;
  selectNode: ReturnType<typeof vi.fn>;
  gridSnapEnabled: ReturnType<typeof ref<boolean>>;
  isGridSnapEnabled: ReturnType<typeof ref<boolean>>;
  snapNodePosition: ReturnType<typeof vi.fn>;
  isSnaplineEnabled: ReturnType<typeof ref<boolean>>;
  computeSnapLines: ReturnType<typeof vi.fn>;
  clearSnapLines: ReturnType<typeof vi.fn>;
  connState: ReturnType<typeof ref<{ active: boolean; fromNodeId: string | null }>>;
  updateCreatePosition: ReturnType<typeof vi.fn>;
  completeCreate: ReturnType<typeof vi.fn>;
  connectionTargetNodeId: ReturnType<typeof ref<string | null>>;
  onPushHistory: ReturnType<typeof vi.fn>;
  onPositionChange: ReturnType<typeof vi.fn>;
  onRotationChange: ReturnType<typeof vi.fn>;
  onNodeDragStart: ReturnType<typeof vi.fn>;
  onNodeDragEnd: ReturnType<typeof vi.fn>;
  api: ReturnType<typeof useDragResize>;
}

function makeHarness(
  overrides: Partial<
    Record<"readonly" | "editable" | "autoFit", boolean> & { worldTransform: WorldTransform }
  > = {},
): Harness {
  const n1: FlowNode = { id: "n1", label: "N1", type: "rect", x: 100, y: 100 };
  const n2: FlowNode = { id: "n2", label: "N2", type: "rect", x: 300, y: 100 };
  const nodes = [n1, n2];

  const propsNodes = nodes;
  const displayNodes = computed<FlowNode[]>(() => nodes);
  const svgRef = ref<SVGSVGElement | null>(null);
  const selectedNodeIds = ref<Set<string>>(new Set());
  const selectNode = vi.fn();
  const gridSnapEnabled = ref(false);
  const isGridSnapEnabled = ref(false);
  const snapNodePosition = vi.fn((x: number, y: number) => ({ x, y }));
  const isSnaplineEnabled = ref(false);
  const computeSnapLines = vi.fn(() => ({ dx: 0, dy: 0 }));
  const clearSnapLines = vi.fn();
  const connState = ref<{ active: boolean; fromNodeId: string | null }>({
    active: false,
    fromNodeId: null,
  });
  const updateCreatePosition = vi.fn();
  const completeCreate = vi.fn();
  const connectionTargetNodeId = ref<string | null>(null);
  const onPushHistory = vi.fn();
  const onPositionChange = vi.fn();
  const onRotationChange = vi.fn();
  const onNodeDragStart = vi.fn();
  const onNodeDragEnd = vi.fn();

  const api = useDragResize({
    svgRef,
    displayNodes,
    propsNodes,
    readonly: overrides.readonly ?? false,
    editable: overrides.editable ?? true,
    autoFit: overrides.autoFit ?? false,
    worldTransform: overrides.worldTransform,
    selection: { selectedNodeIds, selectNode },
    gridSnap: { enabled: gridSnapEnabled, snapNodePosition },
    isGridSnapEnabled,
    snapline: { computeSnapLines, clearSnapLines },
    isSnaplineEnabled,
    createConnection: { state: connState, updateCreatePosition, completeCreate },
    connectionTargetNodeId,
    onPushHistory,
    onPositionChange,
    onRotationChange,
    onNodeDragStart,
    onNodeDragEnd,
  });

  return {
    nodes,
    propsNodes,
    displayNodes,
    svgRef,
    selectedNodeIds,
    selectNode,
    gridSnapEnabled,
    isGridSnapEnabled,
    snapNodePosition,
    isSnaplineEnabled,
    computeSnapLines,
    clearSnapLines,
    connState,
    updateCreatePosition,
    completeCreate,
    connectionTargetNodeId,
    onPushHistory,
    onPositionChange,
    onRotationChange,
    onNodeDragStart,
    onNodeDragEnd,
    api,
  };
}

describe("useDragResize — node mouse down", () => {
  test("editable starts drag, selects node and records start positions", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    const n1 = h.nodes[0]!;
    h.api.handleNodeMouseDown(mouseEvent({ clientX: 200, clientY: 250 }), n1);

    expect(h.selectNode).toHaveBeenCalledWith("n1", false);
    expect(h.onPushHistory).toHaveBeenCalledTimes(1);
    expect(h.onNodeDragStart).toHaveBeenCalledWith(n1);
    expect(h.nodes[0]!.x).toBe(100);
  });

  test("ctrl/meta key passes through to selection", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    h.api.handleNodeMouseDown(
      mouseEvent({ clientX: 200, clientY: 250, metaKey: true }),
      h.nodes[0]!,
    );
    expect(h.selectNode).toHaveBeenCalledWith("n1", true);
  });

  test("non-editable still starts drag without selecting", () => {
    const h = makeHarness({ editable: false });
    h.svgRef.value = fakeSvg();
    h.api.handleNodeMouseDown(mouseEvent({ clientX: 200, clientY: 250 }), h.nodes[0]!);
    expect(h.selectNode).not.toHaveBeenCalled();
    expect(h.onPushHistory).toHaveBeenCalledTimes(1);
  });

  test("readonly returns early", () => {
    const h = makeHarness({ readonly: true });
    h.api.handleNodeMouseDown(mouseEvent(), h.nodes[0]!);
    expect(h.selectNode).not.toHaveBeenCalled();
    expect(h.onPushHistory).not.toHaveBeenCalled();
  });

  test("without svg uses client coords for drag offset", () => {
    const h = makeHarness();
    h.api.handleNodeMouseDown(mouseEvent({ clientX: 200, clientY: 250 }), h.nodes[0]!);
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 300, clientY: 350 }));
    expect(h.onPositionChange).toHaveBeenCalledWith("n1", 200, 200);
  });

  test("records all selected node positions for multi-drag", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    h.selectedNodeIds.value = new Set(["n1", "n2"]);
    h.api.handleNodeMouseDown(mouseEvent({ clientX: 200, clientY: 250 }), h.nodes[0]!);
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 300, clientY: 350 }));
    expect(h.onPositionChange).toHaveBeenCalledWith("n1", 200, 200);
    expect(h.onPositionChange).toHaveBeenCalledWith("n2", 400, 200);
  });
});

describe("useDragResize — 世界坐标换算（R9）", () => {
  // fakeSvg 的 CTM 恒等 → 根空间坐标即指针坐标，换算只来自 pan/zoom
  const transform: WorldTransform = { panX: 50, panY: 20, zoom: 2 };

  test("拖拽偏移按 1/zoom 换算：屏幕位移 100 → 世界位移 50", () => {
    const h = makeHarness({ worldTransform: transform });
    h.svgRef.value = fakeSvg();
    // 根空间 (200,250) → 世界 (75,115)，节点在 (100,100) → 抓取偏移 (-25,15)
    h.api.handleNodeMouseDown(mouseEvent({ clientX: 200, clientY: 250 }), h.nodes[0]!);
    // 根空间 (300,350) → 世界 (125,165) → 落点 (150,150)
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 300, clientY: 350 }));
    expect(h.onPositionChange).toHaveBeenCalledWith("n1", 150, 150);
  });

  test("连线预览端点用世界坐标", () => {
    const h = makeHarness({ worldTransform: transform });
    h.svgRef.value = fakeSvg();
    h.connState.value = { active: true, fromNodeId: "n1" };
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 300, clientY: 350 }));
    expect(h.updateCreatePosition).toHaveBeenCalledWith(125, 165);
  });

  test("缩放量按 1/zoom 换算", () => {
    const h = makeHarness({ worldTransform: transform });
    h.svgRef.value = fakeSvg();
    h.api.handleResizeMouseDown(mouseEvent({ clientX: 200, clientY: 250 }), h.nodes[0]!, "se");
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 300, clientY: 350 }));
    const n1 = h.nodes[0]!;
    expect(n1.width).toBe(170); // 120 + 世界位移 50
    expect(n1.height).toBe(110); // 60 + 世界位移 50
    expect(n1.x).toBe(100);
  });
});

describe("useDragResize — drag move modifiers", () => {
  function beginDrag(h: Harness, clientX = 200, clientY = 250) {
    h.svgRef.value = fakeSvg();
    h.api.handleNodeMouseDown(mouseEvent({ clientX, clientY }), h.nodes[0]!);
  }

  test("grid snap applies snapped position", () => {
    const h = makeHarness();
    h.isGridSnapEnabled.value = true;
    h.gridSnapEnabled.value = true;
    h.snapNodePosition.mockReturnValue({ x: 999, y: 888 });
    beginDrag(h);
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 300, clientY: 350 }));
    expect(h.snapNodePosition).toHaveBeenCalled();
    expect(h.onPositionChange).toHaveBeenCalledWith("n1", 999, 888);
  });

  test("snapline offsets the new position", () => {
    const h = makeHarness();
    h.isSnaplineEnabled.value = true;
    h.computeSnapLines.mockReturnValue({ dx: -3, dy: 7 });
    beginDrag(h);
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 300, clientY: 350 }));
    expect(h.computeSnapLines).toHaveBeenCalledWith("n1", 200, 200, 120, 60);
    expect(h.onPositionChange).toHaveBeenCalledWith("n1", 197, 207);
  });

  test("snapline is skipped under autoFit", () => {
    const h = makeHarness({ autoFit: true });
    h.isSnaplineEnabled.value = true;
    beginDrag(h);
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 300, clientY: 350 }));
    expect(h.computeSnapLines).not.toHaveBeenCalled();
    expect(h.onPositionChange).toHaveBeenCalledWith("n1", 200, 200);
  });

  test("create connection updates position and target highlight", () => {
    const h = makeHarness();
    beginDrag(h);
    h.connState.value = { active: true, fromNodeId: "n1" };
    const target = document.createElement("div");
    target.setAttribute("data-node-id", "n2");
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 300, clientY: 350, target }));
    expect(h.updateCreatePosition).toHaveBeenCalledWith(300, 350);
    expect(h.connectionTargetNodeId.value).toBe("n2");
  });

  test("create connection clears target when not over a node", () => {
    const h = makeHarness();
    beginDrag(h);
    h.connState.value = { active: true, fromNodeId: "n1" };
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 300, clientY: 350 }));
    expect(h.updateCreatePosition).toHaveBeenCalledWith(300, 350);
    expect(h.connectionTargetNodeId.value).toBeNull();
  });
});

describe("useDragResize — drag mouse up", () => {
  test("ends drag and reports final node position", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    h.api.handleNodeMouseDown(mouseEvent({ clientX: 200, clientY: 250 }), h.nodes[0]!);
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 300, clientY: 350 }));
    h.api.handleGlobalMouseUp(mouseEvent());

    expect(h.onNodeDragEnd).toHaveBeenCalledWith("n1", 100, 100);
    expect(h.clearSnapLines).toHaveBeenCalledTimes(1);
  });

  test("ends drag without reporting when node is not in props", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    h.api.handleNodeMouseDown(mouseEvent({ clientX: 200, clientY: 250 }), {
      id: "ghost",
      label: "G",
      type: "rect",
      x: 0,
      y: 0,
    });
    h.api.handleGlobalMouseUp(mouseEvent());
    expect(h.onNodeDragEnd).not.toHaveBeenCalled();
    expect(h.clearSnapLines).toHaveBeenCalledTimes(1);
  });

  test("completes create connection with hovered node", () => {
    const h = makeHarness();
    h.connState.value = { active: true, fromNodeId: "n1" };
    const target = document.createElement("div");
    target.setAttribute("data-node-id", "n2");
    h.api.handleGlobalMouseUp(mouseEvent({ target }));
    expect(h.completeCreate).toHaveBeenCalledWith("n2");
    expect(h.connectionTargetNodeId.value).toBeNull();
  });

  test("completes create connection with null target on canvas", () => {
    const h = makeHarness();
    h.connState.value = { active: true, fromNodeId: "n1" };
    h.api.handleGlobalMouseUp(mouseEvent());
    expect(h.completeCreate).toHaveBeenCalledWith(null);
  });
});

describe("useDragResize — resize", () => {
  test("resize from se handle grows node", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    h.api.handleResizeMouseDown(mouseEvent({ clientX: 200, clientY: 250 }), h.nodes[0]!, "se");
    expect(h.onPushHistory).toHaveBeenCalledTimes(1);

    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 230, clientY: 280 }));
    const n1 = h.nodes[0]!;
    expect(n1.x).toBe(100);
    expect(n1.y).toBe(100);
    expect(n1.width).toBe(150);
    expect(n1.height).toBe(90);
    expect(h.onPositionChange).toHaveBeenCalledWith("n1", 100, 100);

    h.api.handleGlobalMouseUp(mouseEvent());
    expect(h.onNodeDragEnd).toHaveBeenCalledWith("n1", 0, 0);
  });

  test("resize from nw handle moves origin and grows", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    h.api.handleResizeMouseDown(mouseEvent({ clientX: 200, clientY: 250 }), h.nodes[0]!, "nw");
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 170, clientY: 220 }));
    const n1 = h.nodes[0]!;
    expect(n1.x).toBe(70);
    expect(n1.y).toBe(70);
    expect(n1.width).toBe(150);
    expect(n1.height).toBe(90);
  });

  test("edge handles only adjust their axis", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    h.api.handleResizeMouseDown(mouseEvent({ clientX: 200, clientY: 250 }), h.nodes[0]!, "e");
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 220, clientY: 300 }));
    const n1 = h.nodes[0]!;
    expect(n1.width).toBe(140);
    expect(n1.height).toBe(60);
    expect(n1.y).toBe(100);
  });

  test("size clamps at minimums", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    h.api.handleResizeMouseDown(mouseEvent({ clientX: 200, clientY: 250 }), h.nodes[0]!, "se");
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 50, clientY: 40 }));
    const n1 = h.nodes[0]!;
    expect(n1.width).toBe(40);
    expect(n1.height).toBe(30);
  });

  test("grid snap applies during resize", () => {
    const h = makeHarness();
    h.isGridSnapEnabled.value = true;
    h.gridSnapEnabled.value = true;
    h.snapNodePosition.mockReturnValue({ x: 555, y: 666 });
    h.svgRef.value = fakeSvg();
    h.api.handleResizeMouseDown(mouseEvent({ clientX: 200, clientY: 250 }), h.nodes[0]!, "se");
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 230, clientY: 280 }));
    const n1 = h.nodes[0]!;
    expect(n1.x).toBe(555);
    expect(n1.y).toBe(666);
  });

  test("readonly resize is ignored", () => {
    const h = makeHarness({ readonly: true });
    h.api.handleResizeMouseDown(mouseEvent(), h.nodes[0]!, "se");
    expect(h.onPushHistory).not.toHaveBeenCalled();
  });
});

describe("useDragResize — rotation", () => {
  test("rotates node around its center", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    // n1 at (100,100) with default 120x60 → center (160,130)
    h.api.handleRotationMouseDown(mouseEvent({ clientX: 160, clientY: 30 }), h.nodes[0]!);
    expect(h.onPushHistory).toHaveBeenCalledTimes(1);

    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 160, clientY: 130 }));
    expect(h.onRotationChange).toHaveBeenCalledWith("n1", 90);

    h.api.handleGlobalMouseUp(mouseEvent());
    expect(h.onNodeDragEnd).toHaveBeenCalledWith("n1", 0, 0);
  });

  test("rotation normalizes to 0-360", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    const n1 = h.nodes[0]!;
    n1.rotation = 350;
    h.api.handleRotationMouseDown(mouseEvent({ clientX: 160, clientY: 30 }), n1);
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 160, clientY: 130 }));
    expect(h.onRotationChange).toHaveBeenCalledWith("n1", 80);
  });

  test("rotation without svg is a no-op", () => {
    const h = makeHarness();
    h.api.handleRotationMouseDown(mouseEvent(), h.nodes[0]!);
    h.api.handleGlobalMouseMove(mouseEvent());
    expect(h.onRotationChange).not.toHaveBeenCalled();
    h.api.handleGlobalMouseUp(mouseEvent());
    expect(h.onNodeDragEnd).toHaveBeenCalledWith("n1", 0, 0);
  });

  test("readonly rotation is ignored", () => {
    const h = makeHarness({ readonly: true });
    h.api.handleRotationMouseDown(mouseEvent(), h.nodes[0]!);
    expect(h.onPushHistory).not.toHaveBeenCalled();
  });
});

describe("useDragResize — move dispatch", () => {
  test("mouse move with no active state does nothing", () => {
    const h = makeHarness();
    h.api.handleGlobalMouseMove(mouseEvent({ clientX: 300, clientY: 350 }));
    expect(h.onPositionChange).not.toHaveBeenCalled();
    expect(h.updateCreatePosition).not.toHaveBeenCalled();
  });
});
