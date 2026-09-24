/**
 * B1 — custom node/edge rendering: `#node-{kebab-type}` scoped slots and the
 * global `registerNode` registry.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { h, nextTick } from "vue";
import YdFlowChart from "../src/components/data-display/flow-chart/flow-chart.vue";
import FlowNodeRenderer from "../src/components/data-display/flow-chart/components/flow-node.vue";
import {
  registerNode,
  getRegisteredNode,
  clearRegisteredNodes,
} from "../src/components/data-display/flow-chart/register-node";
import type { RegisteredNodeRenderer } from "../src/components/data-display/flow-chart/register-node";
import type { FlowConnection, FlowNode } from "../src/components/data-display/flow-chart/types";

const baseNodes = [
  { id: "n1", label: "A", x: 0, y: 0, type: "rect" as const },
  { id: "n2", label: "B", x: 250, y: 0, type: "rect" as const },
];

describe("registerNode registry", () => {
  afterEach(() => clearRegisteredNodes());

  test("registerNode / getRegisteredNode / clearRegisteredNodes roundtrip", () => {
    const render: RegisteredNodeRenderer = () => h("circle", { class: "registered-shape" });
    expect(getRegisteredNode("custom")).toBeUndefined();
    registerNode("custom", render);
    expect(getRegisteredNode("custom")).toBe(render);
    clearRegisteredNodes();
    expect(getRegisteredNode("custom")).toBeUndefined();
  });
});

describe("FlowNodeRenderer with registered renderer", () => {
  afterEach(() => clearRegisteredNodes());

  test("renders registered VNode instead of native template", async () => {
    registerNode("starship", (params) =>
      h(
        "text",
        {
          class: "registered-node",
          "data-selected": String(params.selected),
          "data-editable": String(params.editable),
        },
        `R:${params.node.label}`,
      ),
    );
    const wrapper = mount(FlowNodeRenderer, {
      props: {
        node: { id: "n1", label: "Ship", x: 0, y: 0, type: "starship" },
        isSelected: false,
        isConnectionTarget: false,
        isSearchMatch: false,
        isSearchActive: false,
        editable: true,
        connectable: false,
        singleSelected: false,
        searchQuery: "",
        diamondPointsMap: {},
      },
    });
    await nextTick();
    const reg = wrapper.find(".registered-node");
    expect(reg.exists()).toBe(true);
    expect(reg.text()).toBe("R:Ship");
    expect(reg.attributes("data-editable")).toBe("true");
    // Native template (default rect) must not be rendered.
    expect(wrapper.find(".yd-flow-chart__node-text").exists()).toBe(false);
  });

  test("matching node- slot overrides a registered renderer", async () => {
    registerNode("rect", () => h("text", { class: "from-registry" }, "registry"));
    const wrapper = mount(YdFlowChart, {
      props: { nodes: baseNodes, connections: [] },
      slots: {
        "node-rect": (scope: { node: FlowNode }) =>
          h("text", { class: "from-slot" }, `slot:${scope.node.label}`),
      },
    });
    await nextTick();
    expect(wrapper.find(".from-slot").exists()).toBe(true);
    expect(wrapper.find(".from-slot").text()).toBe("slot:A");
    expect(wrapper.find(".from-registry").exists()).toBe(false);
  });
});

describe("custom node slot (#node-{type})", () => {
  test("replaces the native template and exposes scope", async () => {
    const wrapper = mount(YdFlowChart, {
      props: {
        nodes: [{ id: "n1", label: "Custom", x: 0, y: 0, type: "rect", width: 120, height: 60 }],
        connections: [],
        editable: true,
      },
      slots: {
        "node-rect": (scope: { node: FlowNode; selected: boolean; editable: boolean }) =>
          h(
            "text",
            {
              class: "custom-rect",
              "data-selected": String(scope.selected),
              "data-editable": String(scope.editable),
            },
            scope.node.label + "!",
          ),
      },
    });
    await nextTick();
    const custom = wrapper.find(".custom-rect");
    expect(custom.exists()).toBe(true);
    expect(custom.text()).toBe("Custom!");
    // Native rect text should not be rendered.
    expect(wrapper.find(".yd-flow-chart__node-text").exists()).toBe(false);
    const nodeEl = wrapper.find("[data-node-id='n1']");
    expect(nodeEl.exists()).toBe(true);
    await nodeEl.trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-flow-chart__node--selected").exists()).toBe(true);
  });
});

describe("custom edge slot (#edge)", () => {
  test("renders custom edge content instead of built-in path", async () => {
    const wrapper = mount(YdFlowChart, {
      props: {
        nodes: baseNodes,
        connections: [{ id: "c1", from: "n1", to: "n2" }],
      },
      slots: {
        edge: (scope: { connection: FlowConnection }) =>
          h("circle", { class: "custom-edge", "data-cid": scope.connection.id, r: 6 }),
      },
    });
    await nextTick();
    expect(wrapper.find(".custom-edge").exists()).toBe(true);
    expect(wrapper.find(".custom-edge").attributes("data-cid")).toBe("c1");
    expect(wrapper.find(".yd-flow-chart__connection-path").exists()).toBe(false);
  });
});
