/**
 * use-node-interaction 测试 — 节点/连线点击、双击、右键菜单、tooltip 与端口连接。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";
import {
  useNodeInteraction,
  type NodeInteractionOptions,
} from "../src/components/data-display/flow-chart/use-node-interaction";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";
import type { ContextMenuItem } from "../src/components/feedback/context-menu/types";

const NODE: FlowNode = { id: "n1", label: "N1", type: "rect", x: 100, y: 100 };
const CONN: FlowConnection = { id: "c1", from: "n1", to: "n1" };

function makeHarness(overrides: Partial<NodeInteractionOptions> = {}) {
  const svgRef = ref<SVGSVGElement | null>(null);
  const inlineEditActive = ref(false);
  const connectionRenderData = ref<any[]>([{ labelX: 200, labelY: 150 }]);
  const connectionsRef = ref<FlowConnection[]>([CONN]);
  const contextMenuState = ref({ targetType: "node", targetId: "n1" });
  const selectedNodeIds = ref<Set<string>>(new Set(["n1"]));

  const callbacks = {
    selectNode: vi.fn(),
    selectConnection: vi.fn(),
    startEditNode: vi.fn(),
    startEditConnection: vi.fn(),
    showNodeMenu: vi.fn(),
    showConnectionMenu: vi.fn(),
    showCanvasMenu: vi.fn(),
    startCreateConnection: vi.fn(),
    emitNodeClick: vi.fn(),
    emitNodeSelect: vi.fn(),
    emitConnectionSelect: vi.fn(),
    emitContextMenu: vi.fn(),
    contextMenuHandleSelect: vi.fn(),
    hideMenu: vi.fn(),
  };

  const base: NodeInteractionOptions = {
    svgRef,
    inlineEditActive,
    connectionRenderData,
    connectionsRef,
    readonly: false,
    editable: true,
    connectable: true,
    ...callbacks,
    contextMenuState,
    hideMenu: callbacks.hideMenu,
    selectedNodeIds,
  };

  const opts = { ...base, ...overrides };
  const api = useNodeInteraction(opts);
  return {
    ...callbacks,
    svgRef,
    inlineEditActive,
    connectionRenderData,
    connectionsRef,
    contextMenuState,
    selectedNodeIds,
    api,
  };
}

function mouse(overrides: Partial<MouseEvent> = {}): MouseEvent {
  return {
    clientX: 10,
    clientY: 20,
    ctrlKey: false,
    metaKey: false,
    stopPropagation: vi.fn(),
    ...overrides,
  } as unknown as MouseEvent;
}

describe("useNodeInteraction — clicks", () => {
  test("node click selects and emits when editable", () => {
    const h = makeHarness();
    h.api.handleNodeClick(mouse(), NODE);
    expect(h.selectNode).toHaveBeenCalledWith("n1", false);
    expect(h.emitNodeClick).toHaveBeenCalledWith(NODE);
    expect(h.emitNodeSelect).toHaveBeenCalledWith(["n1"]);
  });

  test("node click passes ctrl and skips selection when readonly", () => {
    const h = makeHarness();
    h.api.handleNodeClick(mouse({ ctrlKey: true }), NODE);
    expect(h.selectNode).toHaveBeenCalledWith("n1", true);

    const h2 = makeHarness({ readonly: true });
    h2.api.handleNodeClick(mouse(), NODE);
    expect(h2.selectNode).not.toHaveBeenCalled();
    expect(h2.emitNodeClick).not.toHaveBeenCalled();
  });

  test("node double click starts inline edit", () => {
    const h = makeHarness();
    h.api.handleNodeDblClick(mouse(), NODE);
    expect(h.startEditNode).toHaveBeenCalledWith(NODE, null);

    const h2 = makeHarness({ readonly: true });
    h2.api.handleNodeDblClick(mouse(), NODE);
    expect(h2.startEditNode).not.toHaveBeenCalled();
  });

  test("connection click selects and emits", () => {
    const h = makeHarness();
    h.api.handleConnectionClick(mouse(), CONN);
    expect(h.selectConnection).toHaveBeenCalledWith("c1", false);
    expect(h.emitConnectionSelect).toHaveBeenCalledWith(["n1"]);
  });

  test("connection double click starts edit using render data", () => {
    const h = makeHarness();
    h.api.handleConnectionDblClick(mouse(), CONN);
    expect(h.startEditConnection).toHaveBeenCalledWith(CONN, 200, 150, null);

    const h2 = makeHarness();
    h2.connectionRenderData.value = [];
    h2.api.handleConnectionDblClick(mouse(), CONN);
    expect(h2.startEditConnection).not.toHaveBeenCalled();

    const h3 = makeHarness({ readonly: true });
    h3.api.handleConnectionDblClick(mouse(), CONN);
    expect(h3.startEditConnection).not.toHaveBeenCalled();
  });
});

describe("useNodeInteraction — context menus", () => {
  test("node and connection context menus show at cursor", () => {
    const h = makeHarness();
    h.api.handleNodeContextMenu(mouse({ clientX: 30, clientY: 40 }), NODE);
    expect(h.showNodeMenu).toHaveBeenCalledWith("n1", 30, 40);

    h.api.handleConnectionContextMenu(mouse({ clientX: 30, clientY: 40 }), CONN);
    expect(h.showConnectionMenu).toHaveBeenCalledWith("c1", 30, 40);
  });

  test("canvas context menu is blocked when readonly", () => {
    const h = makeHarness();
    h.api.handleCanvasContextMenu(mouse());
    expect(h.showCanvasMenu).toHaveBeenCalledWith(10, 20);

    const h2 = makeHarness({ readonly: true });
    h2.api.handleCanvasContextMenu(mouse());
    expect(h2.showCanvasMenu).not.toHaveBeenCalled();
  });

  test("context menu select emits the action key", () => {
    const h = makeHarness();
    const item: ContextMenuItem = { key: "delete", label: "Delete" };
    h.api.handleContextMenuSelect(item);
    expect(h.contextMenuHandleSelect).toHaveBeenCalledWith(item);
    expect(h.emitContextMenu).toHaveBeenCalledWith("delete", "node", "n1");
  });

  test("context menu select without key skips emit", () => {
    const h = makeHarness();
    h.api.handleContextMenuSelect({ label: "Separator", separator: true });
    expect(h.emitContextMenu).not.toHaveBeenCalled();
  });

  test("visible change hides menu when closing", () => {
    const h = makeHarness();
    h.api.handleContextMenuVisibleChange(false);
    expect(h.hideMenu).toHaveBeenCalledTimes(1);

    h.api.handleContextMenuVisibleChange(true);
    expect(h.hideMenu).toHaveBeenCalledTimes(1);
  });
});

describe("useNodeInteraction — tooltip", () => {
  test("mouse enter shows tooltip above the node center", () => {
    const h = makeHarness();
    const target = {
      getBoundingClientRect: () => ({ left: 100, top: 200, width: 120 }),
    } as unknown as HTMLElement;
    h.api.handleNodeMouseEnter({ currentTarget: target } as unknown as MouseEvent, NODE);
    expect(h.api.nodeTooltip.value).toEqual({ visible: true, x: 160, y: 192, node: NODE });
  });

  test("mouse enter is skipped during inline edit", () => {
    const h = makeHarness();
    h.inlineEditActive.value = true;
    h.api.handleNodeMouseEnter(
      {
        currentTarget: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 0 }) },
      } as unknown as MouseEvent,
      NODE,
    );
    expect(h.api.nodeTooltip.value.visible).toBe(false);
  });

  test("mouse leave hides tooltip", () => {
    const h = makeHarness();
    h.api.nodeTooltip.value.visible = true;
    h.api.handleNodeMouseLeave();
    expect(h.api.nodeTooltip.value.visible).toBe(false);
  });
});

describe("useNodeInteraction — port connection", () => {
  test("port mouse down starts a connection from the port side", () => {
    const h = makeHarness();
    h.api.handlePortMouseDown(mouse(), NODE, "right");
    expect(h.startCreateConnection).toHaveBeenCalledWith("n1", 220, 130);

    h.api.handlePortMouseDown(mouse(), NODE, "top");
    expect(h.startCreateConnection).toHaveBeenCalledWith("n1", 160, 100);

    h.api.handlePortMouseDown(mouse(), NODE, "bottom");
    expect(h.startCreateConnection).toHaveBeenCalledWith("n1", 160, 160);

    h.api.handlePortMouseDown(mouse(), NODE, "left");
    expect(h.startCreateConnection).toHaveBeenCalledWith("n1", 100, 130);
  });

  test("port mouse down requires editable and enabled creation", () => {
    const h = makeHarness({ editable: false });
    h.api.handlePortMouseDown(mouse(), NODE, "right");
    expect(h.startCreateConnection).not.toHaveBeenCalled();

    const h2 = makeHarness({ connectable: false });
    h2.api.handlePortMouseDown(mouse(), NODE, "right");
    expect(h2.startCreateConnection).not.toHaveBeenCalled();
  });
});
