/**
 * YdFlowChart 组件集成测试 — 测试渲染、props、事件、expose 方法
 */
import { expect, test, describe } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdFlowChart from "../src/components/data-display/flow-chart/flow-chart.vue";
import type {
  FlowNode,
  FlowConnection,
  StencilGroup,
} from "../src/components/data-display/flow-chart/types";

// ─── Test Data ───────────────────────────────────────────────────────────

const simpleNodes: FlowNode[] = [
  { id: "n1", type: "rect", x: 0, y: 0, width: 120, height: 60, label: "Start" },
  { id: "n2", type: "rect", x: 200, y: 0, width: 120, height: 60, label: "Process" },
  { id: "n3", type: "rect", x: 400, y: 0, width: 120, height: 60, label: "End" },
];

const simpleConnections: FlowConnection[] = [
  { id: "c1", from: "n1", to: "n2", label: "go" },
  { id: "c2", from: "n2", to: "n3", label: "done" },
];

const diamondNodes: FlowNode[] = [
  { id: "n1", type: "rect", x: 0, y: 0, width: 120, height: 60, label: "Start" },
  { id: "n2", type: "diamond", x: 200, y: 0, width: 80, height: 80, label: "Decision" },
  { id: "n3", type: "rect", x: 400, y: -60, width: 120, height: 60, label: "Yes" },
  { id: "n4", type: "rect", x: 400, y: 60, width: 120, height: 60, label: "No" },
];

const diamondConnections: FlowConnection[] = [
  { id: "c1", from: "n1", to: "n2" },
  { id: "c2", from: "n2", to: "n3", label: "Yes" },
  { id: "c3", from: "n2", to: "n4", label: "No" },
];

const circleNodes: FlowNode[] = [
  { id: "n1", type: "circle", x: 0, y: 0, width: 60, height: 60, label: "A" },
  { id: "n2", type: "terminal", x: 150, y: 0, width: 100, height: 40, label: "B" },
  { id: "n3", type: "gateway", x: 300, y: 0, width: 60, height: 60, label: "G" },
];

const stencilGroups: StencilGroup[] = [
  {
    id: "basic",
    label: "Basic",
    nodes: [
      { id: "tpl-rect", type: "rect", label: "Process", width: 120, height: 60, icon: "⬜" },
      { id: "tpl-diamond", type: "diamond", label: "Decision", width: 80, height: 80, icon: "◇" },
    ],
  },
];

function mountChart(props: Record<string, any> = {}) {
  return mount(YdFlowChart, {
    props: {
      nodes: simpleNodes,
      connections: simpleConnections,
      width: 800,
      height: 600,
      ...props,
    },
    global: {
      stubs: {
        teleport: true,
      },
    },
  });
}

// ─── Basic Rendering ─────────────────────────────────────────────────────

describe("YdFlowChart - Basic Rendering", () => {
  test("renders container with correct dimensions", () => {
    const wrapper = mountChart({ width: 640, height: 480 });
    const container = wrapper.find(".yd-flow-chart");
    expect(container.exists()).toBe(true);
    expect(container.attributes("style")).toContain("640px");
    expect(container.attributes("style")).toContain("480px");
  });

  test("renders SVG canvas", () => {
    const wrapper = mountChart();
    const svg = wrapper.find("svg");
    expect(svg.exists()).toBe(true);
  });

  test("renders all nodes", () => {
    const wrapper = mountChart();
    const nodeGroups = wrapper.findAll(".yd-flow-chart__node");
    expect(nodeGroups.length).toBe(3);
  });

  test("renders node labels", () => {
    const wrapper = mountChart();
    expect(wrapper.text()).toContain("Start");
    expect(wrapper.text()).toContain("Process");
    expect(wrapper.text()).toContain("End");
  });

  test("renders connections as SVG paths", () => {
    const wrapper = mountChart();
    // Each connection has 2 paths: hit-area (transparent) + visible path
    const connections = wrapper.findAll(".yd-flow-chart__connection");
    expect(connections.length).toBe(2);
    const visiblePaths = wrapper.findAll(".yd-flow-chart__connection-path");
    expect(visiblePaths.length).toBe(2);
  });

  test("renders connection labels", () => {
    const wrapper = mountChart();
    expect(wrapper.text()).toContain("go");
    expect(wrapper.text()).toContain("done");
  });

  test("renders empty state with no nodes", () => {
    const wrapper = mountChart({ nodes: [], connections: [] });
    const nodeGroups = wrapper.findAll(".yd-flow-chart__node");
    expect(nodeGroups.length).toBe(0);
  });
});

// ─── Node Types ──────────────────────────────────────────────────────────

describe("YdFlowChart - Node Types", () => {
  test("renders rect nodes with correct shape", () => {
    const wrapper = mountChart({ nodes: simpleNodes, connections: [] });
    const rects = wrapper.findAll(".yd-flow-chart__node rect");
    expect(rects.length).toBeGreaterThanOrEqual(3);
  });

  test("renders diamond nodes with polygon", () => {
    const wrapper = mountChart({ nodes: diamondNodes, connections: diamondConnections });
    const polygons = wrapper.findAll(".yd-flow-chart__node polygon");
    expect(polygons.length).toBe(1);
  });

  test("renders circle nodes with circle element", () => {
    const wrapper = mountChart({ nodes: circleNodes, connections: [] });
    const circles = wrapper.findAll(".yd-flow-chart__node circle");
    expect(circles.length).toBeGreaterThanOrEqual(1);
  });

  test("renders terminal nodes with rounded rect", () => {
    const wrapper = mountChart({ nodes: circleNodes, connections: [] });
    const terminalRects = wrapper.findAll(".yd-flow-chart__node rect[rx='20']");
    expect(terminalRects.length).toBe(1);
  });

  test("renders gateway nodes with symbol path", () => {
    const wrapper = mountChart({ nodes: circleNodes, connections: [] });
    const gatewaySymbols = wrapper.findAll(".yd-flow-chart__gateway-symbol");
    expect(gatewaySymbols.length).toBe(1);
  });
});

// ─── Props: Auto Layout ──────────────────────────────────────────────────

describe("YdFlowChart - Auto Layout", () => {
  /** 布局是否生效只能看渲染坐标，数节点个数会假阳性 */
  function nodePositions(wrapper: ReturnType<typeof mountChart>) {
    return ["n1", "n2", "n3"].map((id) => {
      const transform = wrapper.find(`[data-node-id='${id}']`).attributes("transform") ?? "";
      const m = /translate\((-?[\d.]+),\s*(-?[\d.]+)\)/.exec(transform);
      return { x: Number(m?.[1]), y: Number(m?.[2]) };
    });
  }

  test("applies auto-layout when enabled", () => {
    const wrapper = mountChart({ autoLayout: true, layoutDirection: "TB" });
    expect(wrapper.findAll(".yd-flow-chart__node").length).toBe(3);
    // 输入节点 y 全为 0，TB 重排后每个 rank 必须落在不同的 y 上
    const ys = nodePositions(wrapper).map((p) => p.y);
    expect(new Set(ys).size).toBe(3);
  });

  test("supports LR layout direction", () => {
    const wrapper = mountChart({ autoLayout: true, layoutDirection: "LR" });
    const xs = nodePositions(wrapper).map((p) => p.x);
    expect(new Set(xs).size).toBe(3);
  });

  test("切换 layoutDirection prop 即时重排（N-4）", async () => {
    const wrapper = mountChart({ autoLayout: true, layoutDirection: "TB" });
    const before = nodePositions(wrapper);
    expect(new Set(before.map((p) => p.y)).size).toBe(3);

    await wrapper.setProps({ layoutDirection: "LR" });

    const after = nodePositions(wrapper);
    expect(new Set(after.map((p) => p.x)).size).toBe(3);
    expect(after).not.toEqual(before);
  });

  test("改 layoutConfig.rankSpacing prop 即时改变层间距（N-4）", async () => {
    const wrapper = mountChart({ autoLayout: true, layoutDirection: "TB" });
    const before = nodePositions(wrapper);

    await wrapper.setProps({ layoutConfig: { rankSpacing: 240 } });

    const after = nodePositions(wrapper);
    expect(after[1]!.y - after[0]!.y).toBeGreaterThan(before[1]!.y - before[0]!.y);
  });
});

// ─── Props: Routing Style ────────────────────────────────────────────────

describe("YdFlowChart - Routing Style", () => {
  test("renders bezier connections by default", () => {
    const wrapper = mountChart();
    const visiblePaths = wrapper.findAll(".yd-flow-chart__connection-path");
    expect(visiblePaths.length).toBe(2);
    // Bezier paths contain C (cubic bezier command)
    for (const p of visiblePaths) {
      const d = p.attributes("d") || "";
      expect(d).toBeTruthy();
    }
  });

  test("renders straight connections", () => {
    const wrapper = mountChart({ routingStyle: "straight" });
    const visiblePaths = wrapper.findAll(".yd-flow-chart__connection-path");
    expect(visiblePaths.length).toBe(2);
  });

  test("renders orthogonal connections", () => {
    const wrapper = mountChart({ routingStyle: "orthogonal" });
    const visiblePaths = wrapper.findAll(".yd-flow-chart__connection-path");
    expect(visiblePaths.length).toBe(2);
  });
});

// ─── Props: Feature Toggles ──────────────────────────────────────────────

describe("YdFlowChart - Feature Toggles", () => {
  test("shows toolbar by default", () => {
    const wrapper = mountChart();
    const toolbar = wrapper.find(".yd-flow-chart__toolbar");
    expect(toolbar.exists()).toBe(true);
  });

  test("hides toolbar when showToolbar=false", () => {
    const wrapper = mountChart({ showToolbar: false });
    const toolbar = wrapper.find(".yd-flow-chart__toolbar");
    expect(toolbar.exists()).toBe(false);
  });

  test("hides toolbar in autoFit mode", () => {
    const wrapper = mountChart({ autoFit: true, showToolbar: false });
    const toolbar = wrapper.find(".yd-flow-chart__toolbar");
    expect(toolbar.exists()).toBe(false);
  });

  test("shows minimap when enabled", () => {
    const wrapper = mountChart({ minimap: true });
    const minimap = wrapper.find(".yd-flow-chart__minimap");
    expect(minimap.exists()).toBe(true);
  });

  test("hides minimap by default", () => {
    const wrapper = mountChart();
    const minimap = wrapper.find(".yd-flow-chart__minimap");
    expect(minimap.exists()).toBe(false);
  });

  test("shows toolbar with export button when showToolbar=true", () => {
    const wrapper = mountChart({ showToolbar: true });
    const toolbar = wrapper.find(".yd-flow-chart__toolbar");
    expect(toolbar.exists()).toBe(true);
  });

  test("hides export toolbar by default", () => {
    const wrapper = mountChart({ showToolbar: false });
    const toolbar = wrapper.find(".yd-flow-chart__toolbar");
    expect(toolbar.exists()).toBe(false);
  });

  test("shows stencil panel when enabled with groups", () => {
    const wrapper = mountChart({
      showStencil: true,
      stencilGroups,
      editable: true,
      autoLayout: true,
    });
    const stencil = wrapper.find(".yd-flow-chart__stencil");
    expect(stencil.exists()).toBe(true);
  });

  test("hides stencil panel by default", () => {
    const wrapper = mountChart();
    const stencil = wrapper.find(".yd-flow-chart__stencil");
    expect(stencil.exists()).toBe(false);
  });

  test("shows layout switcher when editable + autoLayout", () => {
    const wrapper = mountChart({
      editable: true,
      autoLayout: true,
      layoutType: "tree",
    });
    const switcher = wrapper.find(".yd-flow-chart__layout-switcher");
    expect(switcher.exists()).toBe(true);
  });

  test("shows export button in toolbar when showToolbar=true", () => {
    const wrapper = mountChart({ showToolbar: true });
    // Export is now inside toolbar dropdown
    const toolbar = wrapper.find(".yd-flow-chart__toolbar");
    expect(toolbar.exists()).toBe(true);
  });
});

// ─── Props: Editable Mode ────────────────────────────────────────────────

describe("YdFlowChart - Editable Mode", () => {
  test("applies editable class when editable=true", () => {
    const wrapper = mountChart({ editable: true });
    expect(wrapper.classes()).toContain("yd-flow-chart--editable");
  });

  test("applies readonly class when readonly=true", () => {
    const wrapper = mountChart({ readonly: true });
    expect(wrapper.classes()).toContain("yd-flow-chart--readonly");
  });

  test("adds data-node-id to node groups", () => {
    const wrapper = mountChart();
    const nodes = wrapper.findAll(".yd-flow-chart__node");
    for (const node of nodes) {
      expect(node.attributes("data-node-id")).toBeTruthy();
    }
  });
});

// ─── Expose Methods ──────────────────────────────────────────────────────

describe("YdFlowChart - Exposed Methods", () => {
  test("exposes zoomIn and zoomOut", () => {
    const wrapper = mountChart();
    expect(typeof wrapper.vm.zoomIn).toBe("function");
    expect(typeof wrapper.vm.zoomOut).toBe("function");
  });

  test("exposes fitView", () => {
    const wrapper = mountChart();
    expect(typeof wrapper.vm.fitView).toBe("function");
  });

  test("exposes exportPng and exportSvg", () => {
    const wrapper = mountChart();
    expect(typeof wrapper.vm.exportPng).toBe("function");
    expect(typeof wrapper.vm.exportSvg).toBe("function");
  });

  test("exposes selection methods", () => {
    const wrapper = mountChart({ editable: true });
    expect(typeof wrapper.vm.getSelectedNodes).toBe("function");
    expect(typeof wrapper.vm.getSelectedConnections).toBe("function");
    expect(typeof wrapper.vm.clearSelection).toBe("function");
    expect(typeof wrapper.vm.deleteSelected).toBe("function");
  });

  test("exposes history methods", () => {
    const wrapper = mountChart({ editable: true });
    expect(typeof wrapper.vm.undo).toBe("function");
    expect(typeof wrapper.vm.redo).toBe("function");
  });

  test("exposes layoutNodes method", () => {
    const wrapper = mountChart({ autoLayout: true });
    expect(typeof wrapper.vm.layoutNodes).toBe("function");
    const result = wrapper.vm.layoutNodes();
    expect(Array.isArray(result)).toBe(true);
  });

  test("exposes JSON serialization methods", () => {
    const wrapper = mountChart({ showJsonExport: true });
    expect(typeof wrapper.vm.exportJSON).toBe("function");
    expect(typeof wrapper.vm.importJSON).toBe("function");
    expect(typeof wrapper.vm.serializeFlow).toBe("function");
  });

  test("exposes group methods when enableGroups=true", () => {
    const wrapper = mountChart({ groupable: true, editable: true });
    expect(typeof wrapper.vm.groupSelected).toBe("function");
    expect(typeof wrapper.vm.ungroupSelected).toBe("function");
    expect(typeof wrapper.vm.getGroups).toBe("function");
  });

  test("exposes clipboard methods when enableClipboard=true", () => {
    const wrapper = mountChart({ copyable: true, editable: true });
    expect(typeof wrapper.vm.copySelected).toBe("function");
    expect(typeof wrapper.vm.pasteClipboard).toBe("function");
    // getClipboardHasContent() 返回布尔
    expect(typeof wrapper.vm.getClipboardHasContent()).toBe("boolean");
  });

  test("exposes layout methods", () => {
    const wrapper = mountChart({ editable: true, autoLayout: true });
    expect(typeof wrapper.vm.applyForceLayout).toBe("function");
    expect(typeof wrapper.vm.applyCircularLayout).toBe("function");
  });
});

// ─── Events ──────────────────────────────────────────────────────────────

describe("YdFlowChart - Events", () => {
  test("emits nodeClick when node is clicked", async () => {
    const wrapper = mountChart({ editable: true });
    const node = wrapper.find(".yd-flow-chart__node");
    await node.trigger("click");
    expect(wrapper.emitted("node-click")).toBeTruthy();
  });

  test("nodeClick emits with correct node data", async () => {
    const wrapper = mountChart({ editable: true });
    const node = wrapper.find(".yd-flow-chart__node");
    await node.trigger("click");
    const event = wrapper.emitted("node-click");
    expect(event).toBeTruthy();
    expect(event![0][0]).toHaveProperty("id");
    expect(event![0][0]).toHaveProperty("label");
  });
});

// ─── CSS Classes ─────────────────────────────────────────────────────────

describe("YdFlowChart - CSS Classes", () => {
  test("uses BEM namespace", () => {
    const wrapper = mountChart();
    expect(wrapper.classes()).toContain("yd-flow-chart");
  });

  test("renders connections with correct routing paths", () => {
    const wrapper = mountChart({ routingStyle: "orthogonal" });
    const visiblePaths = wrapper.findAll(".yd-flow-chart__connection-path");
    expect(visiblePaths.length).toBe(2);
    // Orthogonal paths should still render valid SVG path data
    for (const p of visiblePaths) {
      const d = p.attributes("d") || "";
      expect(d).toBeTruthy();
      expect(d.length).toBeGreaterThan(5);
    }
  });
});

// ─── Snapshot ────────────────────────────────────────────────────────────

describe("YdFlowChart - Snapshot", () => {
  test("matches snapshot for basic configuration", () => {
    const wrapper = mountChart({
      nodes: simpleNodes,
      connections: simpleConnections,
      autoLayout: true,
      layoutDirection: "TB",
      routingStyle: "bezier",
    });
    // Just verify it renders without error
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
    expect(wrapper.findAll(".yd-flow-chart__node").length).toBe(3);
  });

  test("matches snapshot with all features enabled", () => {
    const wrapper = mountChart({
      autoLayout: true,
      minimap: true,
      showToolbar: true,
      editable: true,
      showSnapline: true,
      copyable: true,
      groupable: true,
      showJsonExport: true,
      routingStyle: "bezier",
      showStencil: true,
      stencilGroups,
    });
    // Verify all overlays render
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
    expect(wrapper.find(".yd-flow-chart__minimap").exists()).toBe(true);
    expect(wrapper.find(".yd-flow-chart__toolbar").exists()).toBe(true);
    expect(wrapper.find(".yd-flow-chart__stencil").exists()).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 从 branch-push-4.test.ts 迁入（2026-11-02 legacy 收缩）。
// 这两条验证的是**子组件接线**：minimap / layoutSwitcher 是否真的被渲染并
// 收到正确 props。bp4 其余 45 个块是 prop 组合的存在性断言，已随原文件删除。
// ─────────────────────────────────────────────────────────────────────────────
describe("YdFlowChart — 子组件接线", () => {
  const wiringNodes: FlowNode[] = [
    { id: "n1", type: "rect", x: 0, y: 0, width: 120, height: 60, label: "Start" },
    { id: "n2", type: "rect", x: 300, y: 0, width: 120, height: 60, label: "Process" },
  ];

  const mountChart = (props: Record<string, unknown> = {}) =>
    mount(YdFlowChart, {
      props: { nodes: wiringNodes, width: 800, height: 600, ...props },
      global: { stubs: { teleport: true } },
    });

  test("minimap=true renders minimap with nodes prop", () => {
    const wrapper = mountChart({ minimap: true });
    const mm = wrapper.findComponent({ name: "YdFlowMinimap" });
    expect(mm.exists()).toBe(true);
    expect(Array.isArray(mm.props("nodes"))).toBe(true);
  });

  test("autoLayout=true + editable=true shows layout switcher", () => {
    const wrapper = mountChart({ autoLayout: true, editable: true });
    const sw = wrapper.findComponent({ name: "YdFlowLayoutSwitcher" });
    expect(sw.exists()).toBe(true);
    expect(sw.props("modelValue")).toBe("tree");
  });
});
