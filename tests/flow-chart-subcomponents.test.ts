/**
 * FlowChart subcomponents deep branch coverage — FlowToolbar, FlowNode, FlowPropertyPanel.
 * Tests exercise subcomponents through the parent YdFlowChart.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdFlowChart from "../src/components/data-display/flow-chart/flow-chart.vue";

const sampleNodes = [
  { id: "n1", label: "Start", x: 100, y: 100, type: "terminal" as const },
  { id: "n2", label: "Process", x: 300, y: 100, type: "rect" as const },
  { id: "n3", label: "Decision", x: 500, y: 100, type: "diamond" as const },
  { id: "n4", label: "End", x: 700, y: 100, type: "terminal" as const },
];

const sampleConnections = [
  { id: "c1", from: "n1", to: "n2" },
  { id: "c2", from: "n2", to: "n3" },
  { id: "c3", from: "n3", to: "n4" },
];

describe("FlowChart subcomponents deep", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("FlowToolbar renders undo/redo buttons", async () => {
    wrapper = mount(YdFlowChart, {
      props: {
        nodes: sampleNodes,
        connections: sampleConnections,
        showToolbar: true,
        editable: true,
      },
    });
    await nextTick();
    const toolbar = wrapper.findComponent({ name: "YdFlowToolbar" });
    expect(toolbar.exists()).toBe(true);
    const toolbarBtns = toolbar.findAll("button");
    expect(toolbarBtns.length).toBeGreaterThanOrEqual(2);
    const disabledBtns = toolbarBtns.filter((b) => b.attributes("disabled") !== undefined);
    expect(disabledBtns.length).toBeGreaterThanOrEqual(2);
  });

  test("FlowToolbar zoom controls", async () => {
    wrapper = mount(YdFlowChart, {
      props: {
        nodes: sampleNodes,
        connections: sampleConnections,
        showToolbar: true,
      },
    });
    await nextTick();
    const toolbar = wrapper.findComponent({ name: "YdFlowToolbar" });
    expect(toolbar.exists()).toBe(true);
    const toolbarBtns = toolbar.findAll("button");
    expect(toolbarBtns.length).toBeGreaterThanOrEqual(3);
    const svgBtns = toolbar.findAll("button svg");
    expect(svgBtns.length).toBeGreaterThanOrEqual(3);
  });

  test("FlowToolbar search toggle", async () => {
    wrapper = mount(YdFlowChart, {
      props: {
        nodes: sampleNodes,
        connections: sampleConnections,
        showToolbar: true,
      },
    });
    await nextTick();
    const toolbar = wrapper.findComponent({ name: "YdFlowToolbar" });
    const searchWrapper = toolbar.find("[class*='toolbar-search']");
    expect(searchWrapper.exists()).toBe(true);
    const searchBtn = searchWrapper.find("button");
    expect(searchBtn.exists()).toBe(true);
    await searchBtn.trigger("click");
    await nextTick();
    const searchInput = searchWrapper.find("input[type='text']");
    expect(searchInput.exists()).toBe(true);
  });

  test("FlowToolbar export dropdown with showJsonExport", async () => {
    wrapper = mount(YdFlowChart, {
      props: {
        nodes: sampleNodes,
        connections: sampleConnections,
        showToolbar: true,
        showJsonExport: true,
      },
    });
    await nextTick();
    const toolbar = wrapper.findComponent({ name: "YdFlowToolbar" });
    const dropdownBtn = toolbar.find("button[class*='primary']");
    expect(dropdownBtn.exists(), "dropdownBtn 应渲染").toBe(true);
    if (false) {
      // 原 !exists() 逻辑，已强制断言
      const allBtns = toolbar.findAll("button");
      const exportBtn = allBtns.find((b) => b.classes().some((c) => c.includes("primary")));
      expect(exportBtn).toBeTruthy();
    }
  });

  test("FlowNode renders node labels", async () => {
    wrapper = mount(YdFlowChart, {
      props: {
        nodes: sampleNodes,
        connections: sampleConnections,
      },
    });
    await nextTick();
    const nodeTexts = wrapper.findAll(".yd-flow-chart__node-text");
    const labels = nodeTexts.map((n) => n.text());
    expect(labels).toContain("Start");
    expect(labels).toContain("Process");
    expect(labels).toContain("Decision");
    expect(labels).toContain("End");
  });

  test("FlowNode renders different node types", async () => {
    const mixedNodes = [
      { id: "n1", label: "Start", x: 0, y: 0, type: "terminal" as const },
      { id: "n2", label: "Process", x: 200, y: 0, type: "rect" as const },
      { id: "n3", label: "Decision", x: 400, y: 0, type: "diamond" as const },
      { id: "n4", label: "Circle", x: 600, y: 0, type: "circle" as const },
    ];
    wrapper = mount(YdFlowChart, {
      props: { nodes: mixedNodes, connections: [] },
    });
    await nextTick();
    expect(wrapper.find(".yd-flow-chart__node--terminal").exists()).toBe(true);
    expect(wrapper.find(".yd-flow-chart__node--rect").exists()).toBe(true);
    expect(wrapper.find(".yd-flow-chart__node--diamond").exists()).toBe(true);
    expect(wrapper.find(".yd-flow-chart__node--circle").exists()).toBe(true);
  });

  test("FlowPropertyPanel opens on node select", async () => {
    wrapper = mount(YdFlowChart, {
      props: {
        nodes: sampleNodes,
        connections: sampleConnections,
        editable: true,
      },
    });
    await nextTick();
    const nodeEl = wrapper.find("[data-node-id='n1']");
    expect(nodeEl.exists()).toBe(true);
    await nodeEl.trigger("click");
    await nextTick();
    const panel = wrapper.findComponent({ name: "YdFlowPropertyPanel" });
    expect(panel.exists()).toBe(true);
    expect(panel.props("selectedNode")).toBeTruthy();
  });

  test("FlowNode with custom icon", async () => {
    const nodesWithIcon = [
      { id: "n1", label: "With Icon", x: 0, y: 0, type: "rect" as const, icon: "\u2699" },
    ];
    wrapper = mount(YdFlowChart, {
      props: { nodes: nodesWithIcon, connections: [] },
    });
    await nextTick();
    const nodeText = wrapper.find(".yd-flow-chart__node-text");
    expect(nodeText.text()).toContain("\u2699");
    expect(nodeText.text()).toContain("With Icon");
  });

  test("connection rendering", async () => {
    wrapper = mount(YdFlowChart, {
      props: {
        nodes: sampleNodes,
        connections: sampleConnections,
      },
    });
    await nextTick();
    const connections = wrapper.findAll(".yd-flow-chart__connection");
    expect(connections.length).toBeGreaterThanOrEqual(3);
  });

  test("FlowNode gateway type renders gateway symbol", async () => {
    const gatewayNodes = [{ id: "n1", label: "Gateway", x: 0, y: 0, type: "gateway" as const }];
    wrapper = mount(YdFlowChart, {
      props: { nodes: gatewayNodes, connections: [] },
    });
    await nextTick();
    expect(wrapper.find(".yd-flow-chart__node--gateway").exists()).toBe(true);
    expect(wrapper.find(".yd-flow-chart__gateway-symbol").exists()).toBe(true);
  });

  test("FlowNode ellipse type renders ellipse", async () => {
    const ellipseNodes = [{ id: "n1", label: "Ellipse", x: 0, y: 0, type: "ellipse" as const }];
    wrapper = mount(YdFlowChart, {
      props: { nodes: ellipseNodes, connections: [] },
    });
    await nextTick();
    const ellipseNode = wrapper.find(".yd-flow-chart__node--ellipse");
    expect(ellipseNode.exists()).toBe(true);
    expect(ellipseNode.find("ellipse").exists()).toBe(true);
  });

  test("FlowNode polygon type renders polygon", async () => {
    const polygonNodes = [{ id: "n1", label: "Polygon", x: 0, y: 0, type: "polygon" as const }];
    wrapper = mount(YdFlowChart, {
      props: { nodes: polygonNodes, connections: [] },
    });
    await nextTick();
    const polygonNode = wrapper.find(".yd-flow-chart__node--polygon");
    expect(polygonNode.exists()).toBe(true);
    expect(polygonNode.find("polygon").exists()).toBe(true);
  });

  test("connection with label renders label", async () => {
    const conns = [{ id: "c1", from: "n1", to: "n2", label: "Yes" }];
    wrapper = mount(YdFlowChart, {
      props: { nodes: sampleNodes.slice(0, 2), connections: conns },
    });
    await nextTick();
    const labelGroup = wrapper.find(".yd-flow-chart__connection-label-group");
    expect(labelGroup.exists()).toBe(true);
    expect(labelGroup.text()).toContain("Yes");
  });

  test("FlowPropertyPanel connection editing", async () => {
    wrapper = mount(YdFlowChart, {
      props: {
        nodes: sampleNodes,
        connections: sampleConnections,
        editable: true,
      },
    });
    await nextTick();
    const connPath = wrapper.find(".yd-flow-chart__connection-hit-area");
    expect(connPath.exists()).toBe(true);
    await connPath.trigger("click");
    await nextTick();
    const panel = wrapper.findComponent({ name: "YdFlowPropertyPanel" });
    expect(panel.exists()).toBe(true);
    expect(panel.props("selectedConnection")).toBeTruthy();
  });

  test("FlowToolbar renders when showToolbar is true", async () => {
    wrapper = mount(YdFlowChart, {
      props: {
        nodes: sampleNodes,
        connections: sampleConnections,
        showToolbar: true,
        copyable: true,
      },
    });
    await nextTick();
    const toolbar = wrapper.findComponent({ name: "YdFlowToolbar" });
    expect(toolbar.exists()).toBe(true);
    const toolbarBtns = toolbar.findAll("button");
    expect(toolbarBtns.length).toBeGreaterThanOrEqual(5);
  });

  test("FlowNode image type renders image element", async () => {
    const imgNodes = [
      { id: "n1", label: "Image", x: 0, y: 0, type: "image" as const, imageUrl: "test.png" },
    ];
    wrapper = mount(YdFlowChart, {
      props: { nodes: imgNodes, connections: [] },
    });
    await nextTick();
    const imgNode = wrapper.find(".yd-flow-chart__node--image");
    expect(imgNode.exists()).toBe(true);
    expect(imgNode.find("image").exists()).toBe(true);
  });
});
