/**
 * FlowChart 子组件被直接使用时的插槽契约。
 *
 * `flow-node.vue` / `flow-connection.vue` 的 `defineSlots` 声明了
 * `#node-{kebab-type}` 与 `#edge`，但插槽不跨组件继承 —— `YdFlowChart`
 * 内部是以 `nodeSlots` / `edgeSlot` **prop** 转发的。若子组件只读 prop，
 * 消费者直接 render 这两个导出组件并写插槽时，内容会被**静默丢弃**：
 * `vue-tsc` 认可（`defineSlots` 声明了）、无运行时警告、内置样式照常渲染。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { h } from "vue";
import FlowConnectionRenderer from "../src/components/data-display/flow-chart/components/flow-connection.vue";
import FlowNodeRenderer from "../src/components/data-display/flow-chart/components/flow-node.vue";

const connectionProps = {
  conn: { id: "c1", from: "a", to: "b" },
  renderData: undefined,
  isSelected: false,
  showArrow: false,
  hasBranchMarker: false,
  uid: "u1",
  editable: false,
} as never;

const nodeProps = {
  node: { id: "n1", type: "task", x: 0, y: 0, label: "T" },
  isSelected: false,
  singleSelected: false,
  searchQuery: "",
  diamondPointsMap: {},
  uid: "u1",
  isConnectionTarget: false,
  isSearchMatch: false,
  isSearchActive: false,
  connectable: true,
} as never;

describe("FlowConnectionRenderer #edge 插槽", () => {
  test("直接使用组件时 #edge 生效并替换内置 path", () => {
    const wrapper = mount(FlowConnectionRenderer, {
      props: connectionProps,
      slots: { edge: () => h("circle", { class: "custom-edge" }) },
    });
    expect(wrapper.find(".custom-edge").exists()).toBe(true);
    expect(wrapper.find(".yd-flow-chart__connection-path").exists()).toBe(false);
  });

  test("插槽接收 connection / start / end", () => {
    let scope: Record<string, unknown> = {};
    mount(FlowConnectionRenderer, {
      props: connectionProps,
      slots: {
        edge: (s: Record<string, unknown>) => {
          scope = s;
          return h("circle");
        },
      },
    });
    expect(Object.keys(scope).sort()).toEqual(["connection", "end", "start"]);
    expect((scope.connection as { id: string }).id).toBe("c1");
  });

  test("不传插槽时保留内置渲染（正向对照）", () => {
    const wrapper = mount(FlowConnectionRenderer, { props: connectionProps });
    expect(wrapper.find(".yd-flow-chart__connection-path").exists()).toBe(true);
  });

  test("edgeSlot prop 仍优先（YdFlowChart 内部转发路径不受影响）", () => {
    const wrapper = mount(FlowConnectionRenderer, {
      props: {
        ...(connectionProps as object),
        edgeSlot: () => h("rect", { class: "prop-edge" }),
      } as never,
    });
    expect(wrapper.find(".prop-edge").exists()).toBe(true);
  });
});

describe("FlowNodeRenderer #node-{type} 插槽", () => {
  test("直接使用组件时动态节点插槽生效", () => {
    const wrapper = mount(FlowNodeRenderer, {
      props: nodeProps,
      slots: { "node-task": () => h("div", { class: "custom-node" }) },
    });
    expect(wrapper.find(".custom-node").exists()).toBe(true);
  });

  test("不传插槽时保留内置渲染（正向对照）", () => {
    const wrapper = mount(FlowNodeRenderer, { props: nodeProps });
    expect(wrapper.find(".custom-node").exists()).toBe(false);
    expect(wrapper.html()).toContain("yd-flow-chart__node");
  });
});
