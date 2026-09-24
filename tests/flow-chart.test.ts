/**
 * FlowChart composables 单元测试 — 覆盖 Phase 1-3 所有核心 composable
 */
import { expect, test, describe } from "vite-plus/test";
import { defineComponent, h, ref } from "vue";
import { mount } from "@vue/test-utils";
import type {
  FlowNode,
  FlowConnection,
  LayoutConfig,
} from "../src/components/data-display/flow-chart/types";
import { useLayout } from "../src/components/data-display/flow-chart/use-layout";
import { useBezierRoute } from "../src/components/data-display/flow-chart/use-bezier-route";
import { useSelection } from "../src/components/data-display/flow-chart/use-selection";
import { useHistory } from "../src/components/data-display/flow-chart/use-history";
import { useClipboard } from "../src/components/data-display/flow-chart/use-clipboard";
import { useVirtualRender } from "../src/components/data-display/flow-chart/use-virtual-render";
import { useKeyboardShortcuts } from "../src/components/data-display/flow-chart/use-keyboard-shortcuts";
import { useGroup } from "../src/components/data-display/flow-chart/use-group";
import { useJsonSerializer } from "../src/components/data-display/flow-chart/use-json-serializer";
import { useGridSnap } from "../src/components/data-display/flow-chart/use-grid-snap";
import { useSnapline } from "../src/components/data-display/flow-chart/use-snapline";
import { useInlineEdit } from "../src/components/data-display/flow-chart/use-inline-edit";
import { useCreateConnection } from "../src/components/data-display/flow-chart/use-create-connection";
import { useCircularLayout } from "../src/components/data-display/flow-chart/use-circular-layout";
import { useForceLayout } from "../src/components/data-display/flow-chart/use-force-layout";

/** 在组件 setup 内运行 composable 并返回其返回值 */
function withSetup(factory: () => any) {
  let result: any;
  const Comp = defineComponent({
    setup() {
      result = factory();
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { api: result, wrapper };
}

// ─── Test Data ───────────────────────────────────────────────────────────

function makeNodes(count: number): FlowNode[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `node-${i}`,
    type: "rect" as const,
    x: i * 150,
    y: 0,
    width: 120,
    height: 60,
    label: `Node ${i}`,
  }));
}

function makeChain(count: number): { nodes: FlowNode[]; connections: FlowConnection[] } {
  const nodes = makeNodes(count);
  const connections: FlowConnection[] = [];
  for (let i = 0; i < count - 1; i++) {
    connections.push({
      id: `conn-${i}`,
      from: `node-${i}`,
      to: `node-${i + 1}`,
    });
  }
  return { nodes, connections };
}

// ─── useLayout ──────────────────────────────────────────────────────

describe("useLayout", () => {
  test("positions nodes in top-to-bottom layout", () => {
    const { nodes, connections } = makeChain(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref(connections);

    const { api } = withSetup(() => useLayout(nodesRef, connectionsRef, { direction: "TB" }));

    const positioned = api.positionedNodes.value;
    expect(positioned.length).toBe(3);
    const yPositions = positioned.map((n: FlowNode) => n.y);
    expect(new Set(yPositions).size).toBe(3);
  });

  test("positions nodes in left-to-right layout", () => {
    const { nodes, connections } = makeChain(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref(connections);

    const { api } = withSetup(() => useLayout(nodesRef, connectionsRef, { direction: "LR" }));

    const positioned = api.positionedNodes.value;
    const xPositions = positioned.map((n: FlowNode) => n.x);
    expect(new Set(xPositions).size).toBe(3);
  });

  test("handles empty graph", () => {
    const nodesRef = ref<FlowNode[]>([]);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useLayout(nodesRef, connectionsRef, { direction: "TB" }));

    expect(api.positionedNodes.value.length).toBe(0);
    expect(api.graphSize.value.width).toBe(0);
  });

  test("layoutResult contains nodes with positions and dimensions", () => {
    const { nodes, connections } = makeChain(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref(connections);

    const { api } = withSetup(() => useLayout(nodesRef, connectionsRef, { direction: "TB" }));

    const result = api.layoutResult.value;
    expect(result.nodes.length).toBe(3);
    expect(result.width).toBeGreaterThan(0);
    expect(result.height).toBeGreaterThan(0);
  });

  test("同结构内容写回穿透布局缓存：坐标复用、字段取最新", () => {
    const { nodes, connections } = makeChain(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref(connections);

    const { api } = withSetup(() => useLayout(nodesRef, connectionsRef, { direction: "TB" }));

    const geometryBefore = api.positionedNodes.value.map((n: FlowNode) => ({ x: n.x, y: n.y }));

    // 属性面板式写回：同 ID、结构不变，仅 label/审批配置变更
    nodesRef.value = nodesRef.value.map((n: FlowNode, i: number) =>
      i === 0
        ? {
            ...n,
            label: "主管审批",
            approval: { approver: { assignees: [{ type: "user", value: "u9" }] } },
          }
        : n,
    );

    const after = api.positionedNodes.value;
    expect(after[0]?.label).toBe("主管审批");
    expect(after[0]?.approval?.approver?.assignees?.[0]?.value).toBe("u9");
    expect(after.map((n: FlowNode) => ({ x: n.x, y: n.y }))).toEqual(geometryBefore);
  });

  test("节点尺寸变化触发布局重算（缓存 key 含有效尺寸）", () => {
    const { nodes, connections } = makeChain(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref(connections);

    const { api } = withSetup(() => useLayout(nodesRef, connectionsRef, { direction: "TB" }));

    const xBefore = api.positionedNodes.value.map((n: FlowNode) => n.x);

    nodesRef.value = [{ ...nodes[0]!, width: 400 }, ...nodesRef.value.slice(1)];

    expect(api.positionedNodes.value[0]?.x).not.toBe(xBefore[0]);
  });

  test("仅改连线 id 也穿透布局缓存（长边链按新 id 重建）", () => {
    const nodes = makeNodes(4);
    const connections: FlowConnection[] = [
      { id: "c0", from: "node-0", to: "node-1" },
      { id: "c1", from: "node-1", to: "node-2" },
      { id: "c2", from: "node-2", to: "node-3" },
      { id: "long", from: "node-0", to: "node-3" },
    ];
    const nodesRef = ref(nodes);
    const connectionsRef = ref(connections);

    const { api } = withSetup(() => useLayout(nodesRef, connectionsRef, { direction: "TB" }));
    expect(api.layoutResult.value.dummyChains.has("long")).toBe(true);

    connectionsRef.value = connectionsRef.value.map((c) =>
      c.id === "long" ? { ...c, id: "long-renamed" } : c,
    );

    const chains = api.layoutResult.value.dummyChains;
    expect(chains.has("long-renamed")).toBe(true);
    expect(chains.has("long")).toBe(false);
  });

  test("ref 配置切换 direction 即时重排（N-4）", () => {
    const { nodes, connections } = makeChain(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref(connections);
    const cfg = ref<LayoutConfig>({ direction: "TB" });

    const { api } = withSetup(() => useLayout(nodesRef, connectionsRef, cfg));

    const tb = api.positionedNodes.value.map((n: FlowNode) => ({ x: n.x, y: n.y }));
    expect(new Set(tb.map((p) => p.y)).size).toBe(3);

    cfg.value = { direction: "LR" };

    const lr = api.positionedNodes.value.map((n: FlowNode) => ({ x: n.x, y: n.y }));
    expect(new Set(lr.map((p) => p.x)).size).toBe(3);
    expect(lr).not.toEqual(tb);
  });

  test("getter 配置改 rankSpacing 即时拉开层间距（N-4）", () => {
    const { nodes, connections } = makeChain(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref(connections);
    const rankSpacing = ref(80);

    const { api } = withSetup(() =>
      useLayout(nodesRef, connectionsRef, () => ({
        direction: "TB",
        rankSpacing: rankSpacing.value,
      })),
    );

    const gapBefore = api.positionedNodes.value[2]!.y - api.positionedNodes.value[1]!.y;
    rankSpacing.value = 240;
    const gapAfter = api.positionedNodes.value[2]!.y - api.positionedNodes.value[1]!.y;

    expect(gapAfter).toBeGreaterThan(gapBefore);
  });
});

// ─── useBezierRoute ─────────────────────────────────────────────────────

describe("useBezierRoute", () => {
  test("generates a valid SVG path for a connection", () => {
    const nodes = makeNodes(2);
    const connections: FlowConnection[] = [{ id: "c1", from: "node-0", to: "node-1" }];
    const nodesRef = ref(nodes);
    const connectionsRef = ref(connections);

    const { api } = withSetup(() => useBezierRoute(nodesRef, connectionsRef, { style: "bezier" }));

    const route = api.getConnectionRoute("c1");
    expect(route).toBeTruthy();
    expect(route?.path).toBeTruthy();
    expect(route?.path.startsWith("M")).toBe(true);
  });

  test("generates orthogonal paths", () => {
    const nodes = makeNodes(2);
    const connections: FlowConnection[] = [{ id: "c1", from: "node-0", to: "node-1" }];
    const nodesRef = ref(nodes);
    const connectionsRef = ref(connections);

    const { api } = withSetup(() =>
      useBezierRoute(nodesRef, connectionsRef, { style: "orthogonal" }),
    );

    const route = api.getConnectionRoute("c1");
    expect(route?.path).toBeTruthy();
  });

  test("findConnectionAtPoint returns connection id near path", () => {
    const nodes = [
      { id: "a", type: "rect" as const, x: 0, y: 0, width: 120, height: 60, label: "A" },
      { id: "b", type: "rect" as const, x: 200, y: 0, width: 120, height: 60, label: "B" },
    ];
    const connections: FlowConnection[] = [{ id: "c1", from: "a", to: "b" }];
    const nodesRef = ref(nodes);
    const connectionsRef = ref(connections);

    const { api } = withSetup(() => useBezierRoute(nodesRef, connectionsRef, { style: "bezier" }));

    const found = api.findConnectionAtPoint(160, 30);
    expect(found).toBe("c1");
  });
});

// ─── useSelection ───────────────────────────────────────────────────────

describe("useSelection", () => {
  test("selects a node", () => {
    const nodes = makeNodes(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useSelection(nodesRef, connectionsRef));

    api.selectNode("node-1");
    expect(api.selectedNodeIds.value.has("node-1")).toBe(true);
    expect(api.isNodeSelected("node-1")).toBe(true);
  });

  test("replaces selection on single click (no ctrl)", () => {
    const nodes = makeNodes(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useSelection(nodesRef, connectionsRef));

    api.selectNode("node-0");
    api.selectNode("node-1");
    expect(api.selectedNodeIds.value.size).toBe(1);
    expect(api.selectedNodeIds.value.has("node-1")).toBe(true);
  });

  test("toggles selection with ctrl key", () => {
    const nodes = makeNodes(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useSelection(nodesRef, connectionsRef));

    api.selectNode("node-0", true);
    api.selectNode("node-1", true);
    expect(api.selectedNodeIds.value.size).toBe(2);

    api.selectNode("node-0", true);
    expect(api.selectedNodeIds.value.size).toBe(1);
    expect(api.selectedNodeIds.value.has("node-0")).toBe(false);
  });

  test("clears selection", () => {
    const nodes = makeNodes(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useSelection(nodesRef, connectionsRef));

    api.selectNode("node-0");
    api.clearSelection();
    expect(api.selectedNodeIds.value.size).toBe(0);
    expect(api.hasSelection.value).toBe(false);
  });

  test("deleteSelected calls onDelete callback", () => {
    const nodes = makeNodes(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);
    let deletedIds: string[] = [];

    const { api } = withSetup(() =>
      useSelection(nodesRef, connectionsRef, {
        onDelete: (ids) => {
          deletedIds = ids;
        },
      }),
    );

    api.selectNode("node-0", true);
    api.selectNode("node-1", true);
    api.deleteSelected();
    expect(deletedIds).toContain("node-0");
    expect(deletedIds).toContain("node-1");
  });
});

// ─── useHistory ─────────────────────────────────────────────────────────

describe("useHistory", () => {
  test("starts with empty history", () => {
    const nodesRef = ref(makeNodes(2));
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useHistory(nodesRef, connectionsRef));

    expect(api.canUndo.value).toBe(false);
    expect(api.canRedo.value).toBe(false);
  });

  test("pushState records snapshot", () => {
    const nodesRef = ref(makeNodes(2));
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useHistory(nodesRef, connectionsRef));

    api.pushState();
    expect(api.canUndo.value).toBe(true);
  });

  test("undo restores previous state", () => {
    const nodesRef = ref(makeNodes(2));
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useHistory(nodesRef, connectionsRef));

    // pushState saves the CURRENT state before mutation
    api.pushState();
    // Now mutate to 3 nodes
    nodesRef.value = makeNodes(3);

    // undo returns the saved snapshot (2 nodes) and pushes current to future
    const result = api.undo();
    expect(result).toBeTruthy();
    expect(result?.nodes.length).toBe(2);
    expect(api.canRedo.value).toBe(true);
  });

  test("redo restores undone state", () => {
    const nodesRef = ref(makeNodes(2));
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useHistory(nodesRef, connectionsRef));

    api.pushState();
    nodesRef.value = makeNodes(3);
    api.pushState();
    api.undo();
    api.redo();

    expect(api.canRedo.value).toBe(false);
    expect(nodesRef.value.length).toBe(3);
  });

  test("clear resets history", () => {
    const nodesRef = ref(makeNodes(2));
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useHistory(nodesRef, connectionsRef));

    api.pushState();
    api.clear();
    expect(api.canUndo.value).toBe(false);
    expect(api.canRedo.value).toBe(false);
  });
});

// ─── useClipboard ───────────────────────────────────────────────────────

describe("useClipboard", () => {
  test("copy stores selected nodes", () => {
    const nodes = makeNodes(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useClipboard(nodesRef, connectionsRef));

    api.copy(["node-0", "node-1"]);
    expect(api.hasContent.value).toBe(true);
  });

  test("paste creates duplicates with new ids", () => {
    const nodes = makeNodes(2);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useClipboard(nodesRef, connectionsRef));

    api.copy(["node-0"]);
    const newIds = api.paste();
    expect(newIds.length).toBe(1);
    expect(newIds[0]).not.toBe("node-0");
    expect(nodesRef.value.length).toBe(3);
  });

  test("cut removes original nodes", () => {
    const nodes = makeNodes(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useClipboard(nodesRef, connectionsRef));

    api.cut(["node-0"]);
    expect(nodesRef.value.length).toBe(2);
    expect(api.hasContent.value).toBe(true);
  });

  test("clear empties clipboard", () => {
    const nodes = makeNodes(2);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useClipboard(nodesRef, connectionsRef));

    api.copy(["node-0"]);
    api.clear();
    expect(api.hasContent.value).toBe(false);
  });
});

// ─── useVirtualRender ───────────────────────────────────────────────────

describe("useVirtualRender", () => {
  test("returns all nodes below threshold", () => {
    const nodesRef = ref(makeNodes(50));
    const connectionsRef = ref<FlowConnection[]>([]);
    const viewportRef = ref({ x: 0, y: 0, width: 800, height: 600, zoom: 1 });

    const { api } = withSetup(() =>
      useVirtualRender(nodesRef, connectionsRef, viewportRef, { threshold: 200 }),
    );

    expect(api.visibleNodes.value.length).toBe(50);
    expect(api.isActive.value).toBe(false);
  });

  test("filters nodes outside viewport above threshold", () => {
    const nodes = Array.from({ length: 300 }, (_, i) => ({
      id: `n-${i}`,
      type: "rect" as const,
      x: (i % 10) * 150,
      y: Math.floor(i / 10) * 80,
      width: 120,
      height: 60,
      label: `N${i}`,
    }));
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);
    const viewportRef = ref({ x: 0, y: 0, width: 500, height: 300, zoom: 1 });

    const { api } = withSetup(() =>
      useVirtualRender(nodesRef, connectionsRef, viewportRef, { threshold: 200, buffer: 0 }),
    );

    expect(api.isActive.value).toBe(true);
    expect(api.visibleNodes.value.length).toBeLessThan(300);
  });

  test("reports total node count", () => {
    const nodesRef = ref(makeNodes(100));
    const connectionsRef = ref<FlowConnection[]>([]);
    const viewportRef = ref({ x: 0, y: 0, width: 800, height: 600, zoom: 1 });

    const { api } = withSetup(() => useVirtualRender(nodesRef, connectionsRef, viewportRef));

    expect(api.totalNodes.value).toBe(100);
  });
});

// ─── useKeyboardShortcuts ───────────────────────────────────────────────

describe("useKeyboardShortcuts", () => {
  test("matchesCombo correctly parses ctrl+a", () => {
    const { api } = withSetup(() => useKeyboardShortcuts());

    const event = new KeyboardEvent("keydown", { key: "a", ctrlKey: true });
    expect(api.matchesCombo(event, "ctrl+a")).toBe(true);
    expect(api.matchesCombo(event, "ctrl+b")).toBe(false);
  });

  test("matchesCombo correctly parses shift+arrowup", () => {
    const { api } = withSetup(() => useKeyboardShortcuts());

    const event = new KeyboardEvent("keydown", { key: "ArrowUp", shiftKey: true });
    expect(api.matchesCombo(event, "shift+arrowup")).toBe(true);
  });

  test("getNudgeDelta returns correct delta based on key and shift", () => {
    const { api } = withSetup(() => useKeyboardShortcuts());

    const upEvent = new KeyboardEvent("keydown", { key: "ArrowUp" });
    expect(api.getNudgeDelta(upEvent)).toEqual({ dx: 0, dy: -1 });

    const rightEvent = new KeyboardEvent("keydown", { key: "ArrowRight" });
    expect(api.getNudgeDelta(rightEvent)).toEqual({ dx: 1, dy: 0 });

    const shiftUp = new KeyboardEvent("keydown", { key: "ArrowUp", shiftKey: true });
    expect(api.getNudgeDelta(shiftUp)).toEqual({ dx: 0, dy: -10 });

    const enterEvent = new KeyboardEvent("keydown", { key: "Enter" });
    expect(api.getNudgeDelta(enterEvent)).toEqual({ dx: 0, dy: 0 });
  });

  test("parseCombo extracts modifiers and key", () => {
    const { api } = withSetup(() => useKeyboardShortcuts());

    const result = api.parseCombo("ctrl+shift+a");
    expect(result.ctrl).toBe(true);
    expect(result.shift).toBe(true);
    expect(result.key).toBe("a");
  });
});

// ─── useGroup ───────────────────────────────────────────────────────────

describe("useGroup", () => {
  test("creates a group from selected node ids", () => {
    const nodes = makeNodes(4);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useGroup(nodesRef, connectionsRef));

    api.createGroup(["node-0", "node-1"], "Test Group");
    expect(api.groups.value.length).toBe(1);
    expect(api.groups.value[0].label).toBe("Test Group");
    expect(api.groups.value[0].nodeIds).toContain("node-0");
    expect(api.groups.value[0].nodeIds).toContain("node-1");
  });

  test("toggleCollapse hides group member nodes", () => {
    const nodes = makeNodes(4);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useGroup(nodesRef, connectionsRef));

    api.createGroup(["node-0", "node-1"]);
    const groupId = api.groups.value[0].id;

    api.toggleCollapse(groupId);
    expect(api.groups.value[0].collapsed).toBe(true);

    const collapsedIds = api.getCollapsedNodeIds();
    expect(collapsedIds).toContain("node-0");
    expect(collapsedIds).toContain("node-1");

    expect(api.visibleNodes.value.find((n: FlowNode) => n.id === "node-0")).toBeUndefined();
  });

  test("removeGroup restores nodes to ungrouped", () => {
    const nodes = makeNodes(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useGroup(nodesRef, connectionsRef));

    api.createGroup(["node-0", "node-1"]);
    const groupId = api.groups.value[0].id;
    api.removeGroup(groupId);
    expect(api.groups.value.length).toBe(0);
  });

  test("getGroupForNode returns group id", () => {
    const nodes = makeNodes(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useGroup(nodesRef, connectionsRef));

    api.createGroup(["node-0"]);
    const groupId = api.groups.value[0].id;
    // getGroupForNode returns the full FlowGroup object, not just the id
    expect(api.getGroupForNode("node-0")?.id).toBe(groupId);
    expect(api.getGroupForNode("node-2")).toBeUndefined();
  });
});

// ─── useJsonSerializer ──────────────────────────────────────────────────

describe("useJsonSerializer", () => {
  test("serialize produces valid FlowData", () => {
    const nodes = makeNodes(2);
    const connections: FlowConnection[] = [{ id: "c1", from: "node-0", to: "node-1" }];
    const nodesRef = ref(nodes);
    const connectionsRef = ref(connections);

    const { api } = withSetup(() => useJsonSerializer(nodesRef, connectionsRef));

    const data = api.serialize();
    expect(data.version).toBe(1);
    expect(data.nodes.length).toBe(2);
    expect(data.connections.length).toBe(1);
    expect(data.meta).toBeTruthy();
  });

  test("toJSON produces valid JSON string", () => {
    const nodesRef = ref(makeNodes(1));
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useJsonSerializer(nodesRef, connectionsRef));

    const json = api.toJSON();
    expect(() => JSON.parse(json)).not.toThrow();
  });

  test("validate detects invalid JSON", () => {
    const nodesRef = ref<FlowNode[]>([]);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useJsonSerializer(nodesRef, connectionsRef));

    const result = api.validate("not json");
    expect(result.valid).toBe(false);
    expect(result.error).toBeTruthy();
  });

  test("validate accepts valid JSON", () => {
    const nodesRef = ref<FlowNode[]>([]);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useJsonSerializer(nodesRef, connectionsRef));

    const data = api.serialize();
    const result = api.validate(JSON.stringify(data));
    expect(result.valid).toBe(true);
  });

  test("deserialize returns error for invalid data", () => {
    const nodesRef = ref<FlowNode[]>([]);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useJsonSerializer(nodesRef, connectionsRef));

    const result = api.deserialize({ noVersion: true });
    expect(result.success).toBe(false);
    expect(result.error).toBeTruthy();
  });
});

// ─── useGridSnap ────────────────────────────────────────────────────────

describe("useGridSnap", () => {
  test("snaps to nearest grid point", () => {
    const { api } = withSetup(() => useGridSnap({ gridSize: 20, enabled: true }));

    expect(api.snapToGrid(25)).toBe(20);
    expect(api.snapToGrid(35)).toBe(40);
    // 10 is exactly halfway → Math.round(0.5)=1 → 20
    expect(api.snapToGrid(10)).toBe(20);
    expect(api.snapToGrid(0)).toBe(0);
  });

  test("returns original value when disabled", () => {
    const { api } = withSetup(() => useGridSnap({ gridSize: 20, enabled: false }));

    expect(api.snapToGrid(25)).toBe(25);
  });

  test("snapNodePosition snaps both x and y", () => {
    const { api } = withSetup(() => useGridSnap({ gridSize: 20, enabled: true }));

    const snapped = api.snapNodePosition(25, 35);
    expect(snapped.x).toBe(20);
    expect(snapped.y).toBe(40);
  });
});

// ─── useSnapline ────────────────────────────────────────────────────────

describe("useSnapline", () => {
  test("computes snap lines when dragging near another node", () => {
    const nodes = [
      { id: "a", type: "rect" as const, x: 0, y: 0, width: 120, height: 60, label: "A" },
      { id: "b", type: "rect" as const, x: 200, y: 0, width: 120, height: 60, label: "B" },
    ];
    const nodesRef = ref(nodes);

    const { api } = withSetup(() => useSnapline(nodesRef, { tolerance: 10 }));

    const result = api.computeSnapLines("a", 5, 2, 120, 60);
    expect(result.lines.length).toBeGreaterThan(0);
  });

  test("clearSnapLines empties the lines array", () => {
    const nodesRef = ref(makeNodes(2));

    const { api } = withSetup(() => useSnapline(nodesRef));

    api.clearSnapLines();
    expect(api.snapLines.value.length).toBe(0);
  });
});

// ─── useInlineEdit ──────────────────────────────────────────────────────

describe("useInlineEdit", () => {
  test("starts edit with correct state", () => {
    const nodes = makeNodes(2);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useInlineEdit(nodesRef, connectionsRef));

    api.startEditNode(nodes[0]);
    expect(api.editState.value.active).toBe(true);
    expect(api.editState.value.targetType).toBe("node");
    expect(api.editState.value.targetId).toBe("node-0");
    expect(api.editState.value.value).toBe("Node 0");
  });

  test("cancelEdit resets state", () => {
    const nodesRef = ref(makeNodes(1));
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useInlineEdit(nodesRef, connectionsRef));

    api.startEditNode(nodesRef.value[0]);
    api.cancelEdit();
    expect(api.editState.value.active).toBe(false);
  });
});

// ─── useCreateConnection ────────────────────────────────────────────────

describe("useCreateConnection", () => {
  test("starts and cancels connection creation", () => {
    const nodes = makeNodes(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useCreateConnection(nodesRef, connectionsRef));

    api.startCreate("node-0", 60, 30);
    expect(api.state.value.active).toBe(true);
    expect(api.state.value.fromNodeId).toBe("node-0");

    api.cancelCreate();
    expect(api.state.value.active).toBe(false);
  });

  test("completeCreate returns new connection", () => {
    const nodes = makeNodes(3);
    const nodesRef = ref(nodes);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useCreateConnection(nodesRef, connectionsRef));

    api.startCreate("node-0", 60, 30);
    api.updateCreatePosition(200, 30);
    const conn = api.completeCreate("node-1");

    expect(conn).toBeTruthy();
    expect(conn?.from).toBe("node-0");
    expect(conn?.to).toBe("node-1");
  });

  test("completeCreate rejects self-connection", () => {
    const nodesRef = ref(makeNodes(2));
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useCreateConnection(nodesRef, connectionsRef));

    api.startCreate("node-0", 60, 30);
    const conn = api.completeCreate("node-0");
    expect(conn).toBeNull();
  });
});

// ─── useCircularLayout ──────────────────────────────────────────────────

describe("useCircularLayout", () => {
  test("positions chain nodes in a circle", () => {
    const { nodes, connections } = makeChain(4);
    const nodesRef = ref(nodes);
    const connectionsRef = ref(connections);

    const { api } = withSetup(() => useCircularLayout(nodesRef, connectionsRef));

    const result = api.runCircularLayout();
    expect(result.length).toBe(4);
    const positions = result.map((n: FlowNode) => `${Math.round(n.x)},${Math.round(n.y)}`);
    expect(new Set(positions).size).toBe(4);
  });

  test("handles empty nodes", () => {
    const nodesRef = ref<FlowNode[]>([]);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useCircularLayout(nodesRef, connectionsRef));

    const result = api.runCircularLayout();
    expect(result.length).toBe(0);
  });
});

// ─── useForceLayout ─────────────────────────────────────────────────────

describe("useForceLayout", () => {
  test("positions nodes with force simulation", () => {
    const { nodes, connections } = makeChain(4);
    const nodesRef = ref(nodes);
    const connectionsRef = ref(connections);

    const { api } = withSetup(() =>
      useForceLayout(nodesRef, connectionsRef, { maxIterations: 50 }),
    );

    const result = api.runForceLayout();
    expect(result.length).toBe(4);
    for (const node of result) {
      expect(typeof node.x).toBe("number");
      expect(typeof node.y).toBe("number");
    }
  });

  test("handles empty nodes", () => {
    const nodesRef = ref<FlowNode[]>([]);
    const connectionsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useForceLayout(nodesRef, connectionsRef));

    const result = api.runForceLayout();
    expect(result.length).toBe(0);
  });
});
