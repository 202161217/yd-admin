import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, ref } from "vue";
import YdFlowChart from "../src/components/data-display/flow-chart/flow-chart.vue";
import FlowToolbar from "../src/components/data-display/flow-chart/components/flow-toolbar.vue";
import type { FlowConnection, FlowNode } from "../src/components/data-display/flow-chart/types";

function makeGraph(): { nodes: FlowNode[]; connections: FlowConnection[] } {
  return {
    nodes: [
      { id: "n1", type: "rect", x: 0, y: 0, width: 120, height: 60, label: "A" },
      { id: "n2", type: "rect", x: 300, y: 0, width: 120, height: 60, label: "B" },
    ],
    connections: [{ id: "c1", from: "n1", to: "n2" }],
  };
}

function mountChart(props: Record<string, unknown> = {}) {
  const graph = makeGraph();
  return {
    graph,
    wrapper: mount(YdFlowChart, {
      props: {
        nodes: graph.nodes,
        connections: graph.connections,
        width: 800,
        height: 600,
        editable: true,
        ...props,
      },
      global: { stubs: { teleport: true } },
    }),
  };
}

type ChartWrapper = ReturnType<typeof mountChart>["wrapper"];

const exposed = (wrapper: ChartWrapper) =>
  wrapper.vm as unknown as Record<string, (...args: never[]) => unknown>;

function renderedNodeIds(wrapper: ChartWrapper) {
  return wrapper.findAll("[data-node-id]").map((n) => n.attributes("data-node-id"));
}

async function selectN1(wrapper: ChartWrapper) {
  await wrapper.find("[data-node-id='n1']").trigger("click");
  await nextTick();
}

describe("YdFlowChart 图数据编辑写回（内部状态 + v-model）", () => {
  test("删除选中节点：画布移除该节点并 emit update:nodes", async () => {
    const { wrapper } = mountChart();
    await nextTick();
    await selectN1(wrapper);
    expect(renderedNodeIds(wrapper)).toEqual(["n1", "n2"]);

    exposed(wrapper)["deleteSelected"]?.();
    await nextTick();

    expect(renderedNodeIds(wrapper)).toEqual(["n2"]);
    const events = wrapper.emitted("update:nodes");
    expect(events).toBeTruthy();
    expect((events!.at(-1)![0] as FlowNode[]).map((n) => n.id)).toEqual(["n2"]);
  });

  test("删除节点同时清掉挂在其上的连线", async () => {
    const { wrapper } = mountChart();
    await nextTick();
    await selectN1(wrapper);
    exposed(wrapper)["deleteSelected"]?.();
    await nextTick();
    const conns = wrapper.emitted("update:connections")!.at(-1)![0] as FlowConnection[];
    expect(conns).toEqual([]);
  });

  test("复制 + 粘贴产生新节点", async () => {
    const { wrapper } = mountChart({ copyable: true });
    await nextTick();
    await selectN1(wrapper);
    exposed(wrapper)["copySelected"]?.();
    await nextTick();
    exposed(wrapper)["pasteClipboard"]?.();
    await nextTick();
    const ids = renderedNodeIds(wrapper);
    expect(ids.length).toBe(3);
    expect(ids.filter((id) => id !== "n1" && id !== "n2").length).toBe(1);
  });

  test("删除后可撤销，撤销恢复原节点", async () => {
    const { wrapper } = mountChart();
    await nextTick();
    await selectN1(wrapper);
    exposed(wrapper)["deleteSelected"]?.();
    await nextTick();
    expect(exposed(wrapper)["getCanUndo"]?.()).toBe(true);

    exposed(wrapper)["undo"]?.();
    await nextTick();
    expect(renderedNodeIds(wrapper)).toEqual(["n1", "n2"]);
  });

  test("调色板拖入模板新增节点（落点跟随入参 x/y）", async () => {
    const { wrapper } = mountChart({ showStencil: true });
    await nextTick();
    exposed(wrapper)["addNodeFromStencil"]?.({ id: "tpl", label: "New" }, 40, 60);
    await nextTick();
    const added = (wrapper.emitted("update:nodes")!.at(-1)![0] as FlowNode[]).find(
      (n) => n.label === "New",
    );
    expect(added).toBeTruthy();
    expect([added!.x, added!.y]).toEqual([40, 60]);
    expect(renderedNodeIds(wrapper).length).toBe(3);
  });

  test("属性面板改标签：写回画布并通知 v-model 父级", async () => {
    const nodes = ref<FlowNode[]>(makeGraph().nodes);
    const connections = ref<FlowConnection[]>(makeGraph().connections);
    const wrapper = mount(YdFlowChart, {
      props: {
        nodes: nodes.value,
        connections: connections.value,
        width: 800,
        height: 600,
        editable: true,
        "onUpdate:nodes": (value: FlowNode[]) => (nodes.value = value),
        "onUpdate:connections": (value: FlowConnection[]) => (connections.value = value),
      },
      global: { stubs: { teleport: true } },
    });
    await nextTick();
    await wrapper.find("[data-node-id='n1']").trigger("click");
    await nextTick();
    exposed(wrapper)["handlePropertyPanelUpdateNode"]?.({
      ...nodes.value[0]!,
      label: "Renamed",
    });
    await nextTick();

    const panelInput = wrapper
      .findAll("input")
      .find((i) => (i.element as HTMLInputElement).value === "Renamed");
    expect(panelInput).toBeTruthy();
    expect(nodes.value.find((n) => n.id === "n1")?.label).toBe("Renamed");
  });

  test("父级整体替换 nodes 数组时内部状态跟随且不回声", async () => {
    const { wrapper } = mountChart();
    await nextTick();
    const before = wrapper.emitted("update:nodes")?.length ?? 0;
    const replaced: FlowNode[] = [
      { id: "z1", type: "rect", x: 0, y: 0, width: 120, height: 60, label: "Z" },
    ];
    await wrapper.setProps({ nodes: replaced });
    expect(renderedNodeIds(wrapper)).toEqual(["z1"]);
    expect(wrapper.emitted("update:nodes")?.length ?? 0).toBe(before);
  });
});

describe("YdFlowChart 层级调整（右键菜单 → 历史栈）", () => {
  async function clickMenuItem(wrapper: ChartWrapper, label: string) {
    const item = wrapper.findAll(".yd-context-menu__item-label").find((el) => el.text() === label);
    expect(item).toBeTruthy();
    await item!.trigger("click");
    await nextTick();
  }

  test("右键置于顶层：节点顺序改变并可撤销", async () => {
    const { wrapper } = mountChart();
    await nextTick();
    expect(renderedNodeIds(wrapper)).toEqual(["n1", "n2"]);

    await wrapper.find('[data-node-id="n1"]').trigger("contextmenu", { clientX: 20, clientY: 20 });
    await clickMenuItem(wrapper, "置于顶层");
    expect(renderedNodeIds(wrapper)).toEqual(["n2", "n1"]);
    expect(exposed(wrapper)["getCanUndo"]?.()).toBe(true);

    exposed(wrapper)["undo"]?.();
    await nextTick();
    expect(renderedNodeIds(wrapper)).toEqual(["n1", "n2"]);
  });

  test("无效果的层级调整不清空 redo 栈（已置顶节点再点置于顶层）", async () => {
    const { wrapper } = mountChart();
    await nextTick();
    await selectN1(wrapper);
    exposed(wrapper)["deleteSelected"]?.();
    await nextTick();
    exposed(wrapper)["undo"]?.();
    await nextTick();
    expect(exposed(wrapper)["getCanRedo"]?.()).toBe(true);

    // n2 已是最后一个（最顶层），此操作无效果，不得调用 pushState
    await wrapper.find('[data-node-id="n2"]').trigger("contextmenu", { clientX: 20, clientY: 20 });
    await clickMenuItem(wrapper, "置于顶层");
    expect(renderedNodeIds(wrapper)).toEqual(["n1", "n2"]);
    expect(exposed(wrapper)["getCanRedo"]?.()).toBe(true);

    // 正对照：真实改变层级的操作会进入历史，redo 栈随之清空
    await wrapper.find('[data-node-id="n1"]').trigger("contextmenu", { clientX: 20, clientY: 20 });
    await clickMenuItem(wrapper, "置于顶层");
    expect(renderedNodeIds(wrapper)).toEqual(["n2", "n1"]);
    expect(exposed(wrapper)["getCanRedo"]?.()).toBe(false);
  });
});

describe("YdFlowChart 位置写回（微调 / 对齐）", () => {
  function nodeTransform(wrapper: ChartWrapper, id: string) {
    return wrapper.find(`[data-node-id='${id}']`).attributes("transform");
  }

  async function lastEmittedNodes(wrapper: ChartWrapper) {
    await nextTick();
    return (wrapper.emitted("update:nodes")!.at(-1)![0] as FlowNode[]).map((n) => [n.id, n.x, n.y]);
  }

  test("方向键微调选中节点：画布移动并回传 position-change", async () => {
    const { graph, wrapper } = mountChart();
    await nextTick();
    await selectN1(wrapper);
    expect(nodeTransform(wrapper, "n1")).toBe("translate(0, 0)");

    await wrapper.find(".yd-flow-chart").trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    expect(nodeTransform(wrapper, "n1")).toBe("translate(1, 0)");
    expect(wrapper.emitted("position-change")!.at(-1)).toEqual(["n1", 1, 0]);
    expect(await lastEmittedNodes(wrapper)).toEqual([
      ["n1", 1, 0],
      ["n2", 300, 0],
    ]);

    // 写回不得就地改父级传进来的节点对象
    expect(graph.nodes.map((n) => [n.id, n.x, n.y])).toEqual([
      ["n1", 0, 0],
      ["n2", 300, 0],
    ]);

    await wrapper.find(".yd-flow-chart").trigger("keydown", { key: "ArrowRight", shiftKey: true });
    await nextTick();
    expect(nodeTransform(wrapper, "n1")).toBe("translate(11, 0)");
  });

  test("工具栏左对齐：把选中节点写回同一列", async () => {
    const { wrapper } = mountChart();
    await nextTick();
    await selectN1(wrapper);
    await wrapper.find("[data-node-id='n2']").trigger("click", { ctrlKey: true });
    await nextTick();
    expect(exposed(wrapper)["getSelectedNodes"]?.()).toEqual(["n1", "n2"]);

    wrapper.findComponent(FlowToolbar).vm.$emit("align", "left");
    await nextTick();
    expect(nodeTransform(wrapper, "n2")).toBe("translate(0, 0)");
    expect(await lastEmittedNodes(wrapper)).toEqual([
      ["n1", 0, 0],
      ["n2", 0, 0],
    ]);
  });
});
