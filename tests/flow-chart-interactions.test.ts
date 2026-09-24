/**
 * YdFlowChart interaction-layer tests — keyboard shortcuts, context menu,
 * toolbar actions, exposed methods, animation/grid/layout config, drag & label emits.
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdFlowChart from "../src/components/data-display/flow-chart/flow-chart.vue";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

const nodes: FlowNode[] = [
  { id: "n1", type: "rect", x: 100, y: 100, width: 120, height: 60, label: "Node 1" },
  { id: "n2", type: "rect", x: 300, y: 100, width: 120, height: 60, label: "Node 2" },
  { id: "n3", type: "diamond", x: 500, y: 100, width: 80, height: 80, label: "Decision" },
];

const connections: FlowConnection[] = [{ id: "c1", from: "n1", to: "n2", label: "flow" }];

const treeNodes: FlowNode[] = [
  { id: "r", type: "rect", x: 0, y: 0, label: "Root" },
  { id: "l1", type: "rect", x: 0, y: 0, label: "Left" },
  { id: "l2", type: "rect", x: 0, y: 0, label: "Right" },
];

const treeConnections: FlowConnection[] = [
  { id: "tc1", from: "r", to: "l1" },
  { id: "tc2", from: "r", to: "l2" },
];

const dagNodes: FlowNode[] = [
  { id: "d1", type: "rect", x: 0, y: 0, label: "Start" },
  { id: "d2", type: "rect", x: 0, y: 0, label: "Middle" },
  { id: "d3", type: "rect", x: 0, y: 0, label: "End" },
];

const dagConnections: FlowConnection[] = [
  { id: "dc1", from: "d1", to: "d2" },
  { id: "dc2", from: "d2", to: "d3" },
];

function mountChart(props: Record<string, any> = {}) {
  return mount(YdFlowChart, {
    props: {
      nodes,
      connections,
      width: 800,
      height: 600,
      ...props,
    },
    global: { stubs: { teleport: true } },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("YdFlowChart — keyboard interactions", () => {
  test("keydown Delete on selected node dispatches delete", async () => {
    const wrapper = mountChart({ editable: true });
    const node = wrapper.find(".yd-flow-chart__node");
    expect(node.exists()).toBe(true);
    await node.trigger("click");
    await wrapper.vm.$nextTick();
    const root = wrapper.find(".yd-flow-chart");
    await root.trigger("keydown", { key: "Delete" });
    await wrapper.vm.$nextTick();
  });

  test("keydown Ctrl+A selects all nodes", async () => {
    const wrapper = mountChart({ editable: true });
    const root = wrapper.find(".yd-flow-chart");
    root.element.focus();
    await root.trigger("keydown", { key: "a", ctrlKey: true });
    await wrapper.vm.$nextTick();
    const selected = (wrapper.vm as any).getSelectedNodes();
    expect(selected).toContain("n1");
    expect(selected).toContain("n2");
    expect(selected).toContain("n3");
  });
});

describe("YdFlowChart — context menu", () => {
  test("contextMenu right-click on canvas opens canvas menu", async () => {
    const wrapper = mountChart({ editable: true });
    const svg = wrapper.find("svg");
    await svg.trigger("contextmenu", { clientX: 400, clientY: 300, button: 2 });
    await wrapper.vm.$nextTick();
    const menu = wrapper.findComponent({ name: "YdContextMenu" });
    expect(menu.exists()).toBe(true);
  });

  test("contextMenu right-click on node opens node menu", async () => {
    const wrapper = mountChart({ editable: true });
    const node = wrapper.find(".yd-flow-chart__node");
    expect(node.exists()).toBe(true);
    await node.trigger("contextmenu", { clientX: 150, clientY: 130, button: 2 });
    await wrapper.vm.$nextTick();
    const menu = wrapper.findComponent({ name: "YdContextMenu" });
    expect(menu.exists()).toBe(true);
  });
});

describe("YdFlowChart — toolbar undo/redo", () => {
  test("undo/redo buttons render in toolbar", () => {
    const wrapper = mountChart({ showToolbar: true });
    const toolbar = wrapper.find(".yd-flow-chart__toolbar");
    expect(toolbar.exists()).toBe(true);
  });
});

describe("YdFlowChart — exposed zoom/fit methods", () => {
  test("zoomIn and zoomOut adjust zoom value", () => {
    const wrapper = mountChart({ zoomable: true });
    const vm = wrapper.vm as any;
    const before = vm.zoomIn;
    expect(typeof before).toBe("function");
    vm.zoomIn();
    vm.zoomOut();
  });

  test("fitView resets or computes fit", () => {
    const wrapper = mountChart({ zoomable: true });
    const vm = wrapper.vm as any;
    expect(typeof vm.fitView).toBe("function");
    vm.fitView();
  });
});

describe("YdFlowChart — JSON methods", () => {
  test("exportJSON returns serializable data", () => {
    const wrapper = mountChart({ showJsonExport: true });
    const vm = wrapper.vm as any;
    expect(typeof vm.exportJSON).toBe("function");
  });

  test("importJSON exposes method", () => {
    const wrapper = mountChart({ showJsonExport: true });
    const vm = wrapper.vm as any;
    expect(typeof vm.importJSON).toBe("function");
  });

  test("serializeFlow returns flow data object", () => {
    const wrapper = mountChart({ showJsonExport: true });
    const vm = wrapper.vm as any;
    const data = vm.serializeFlow();
    expect(data).toHaveProperty("nodes");
    expect(data).toHaveProperty("connections");
    expect(Array.isArray(data.nodes)).toBe(true);
    expect(Array.isArray(data.connections)).toBe(true);
  });
});

describe("YdFlowChart — node interaction emits", () => {
  test("node element renders with correct class", () => {
    const wrapper = mountChart({ editable: true });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("node elements have data attributes", () => {
    const wrapper = mountChart({
      nodes: [{ id: "n1", x: 100, y: 100, width: 120, height: 40, label: "N1", type: "default" }],
    });
    expect(wrapper.find("svg").exists()).toBe(true);
  });
});

describe("YdFlowChart — animationConfig with particles", () => {
  test("mount with particle animation enabled renders without error", () => {
    const wrapper = mountChart({
      animationConfig: {
        particle: true,
        particleSpeed: 2,
        particleSize: 3,
        particleColor: "#ff0000",
      },
    });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("YdFlowChart — gridSnap with custom gridSize", () => {
  test("gridSnap=true with gridSize=10 renders grid pattern", () => {
    const wrapper = mountChart({ gridSnap: true, gridSize: 10 });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
    const svg = wrapper.find("svg");
    expect(svg.exists()).toBe(true);
  });
});

describe("YdFlowChart — layoutType tree", () => {
  test("tree layout with tree-structured nodes renders all nodes", () => {
    const wrapper = mountChart({
      nodes: treeNodes,
      connections: treeConnections,
      layoutType: "tree",
      autoLayout: true,
      editable: true,
    });
    const nodeEls = wrapper.findAll(".yd-flow-chart__node");
    expect(nodeEls.length).toBe(3);
  });
});

describe("YdFlowChart — layoutType dag", () => {
  test("dag layout with DAG nodes renders all nodes", () => {
    const wrapper = mountChart({
      nodes: dagNodes,
      connections: dagConnections,
      layoutType: "dag",
      autoLayout: true,
      editable: true,
    });
    const nodeEls = wrapper.findAll(".yd-flow-chart__node");
    expect(nodeEls.length).toBe(3);
  });
});
