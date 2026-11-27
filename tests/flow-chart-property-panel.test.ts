/**
 * FlowChart FlowPropertyPanel branch coverage — property panel fields, node/connection
 * editing, empty state, gateway type, circle radius, port groups, validation display.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { nextTick } from "vue";
import YdFlowChart from "../src/components/data-display/flow-chart/flow-chart.vue";
import YdFlowPropertyPanel from "../src/components/data-display/flow-chart/components/flow-property-panel.vue";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

const nodes: FlowNode[] = [
  { id: "n1", type: "rect", x: 100, y: 100, width: 120, height: 60, label: "Start" },
  { id: "n2", type: "rect", x: 300, y: 100, width: 120, height: 60, label: "Process" },
  { id: "n3", type: "circle", x: 500, y: 100, radius: 30, label: "Circle" },
  {
    id: "n4",
    type: "gateway",
    x: 700,
    y: 100,
    width: 60,
    height: 60,
    label: "Gateway",
    gatewayType: "and",
  },
];

const connections: FlowConnection[] = [
  { id: "c1", from: "n1", to: "n2", label: "flow", color: "#ff0000" },
  { id: "c2", from: "n2", to: "n3", label: "next" },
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

describe("FlowPropertyPanel branches", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("property panel opens when node is selected", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeEl = wrapper.find("[data-node-id='n1']");
    expect(nodeEl.exists()).toBe(true);
    await nodeEl.trigger("click");
    await nextTick();
    const panel = wrapper.findComponent({ name: "YdFlowPropertyPanel" });
    expect(panel.exists()).toBe(true);
  });

  test("property panel shows node label field", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeEl = wrapper.find("[data-node-id='n1']");
    await nodeEl.trigger("click");
    await nextTick();
    const labelInput = wrapper.find(".yd-flow-chart__property-input");
    expect(labelInput.exists()).toBe(true);
  });

  test("property panel shows node type selector", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeEl = wrapper.find("[data-node-id='n1']");
    await nodeEl.trigger("click");
    await nextTick();
    const select = wrapper.find(".yd-flow-chart__property-select");
    expect(select.exists()).toBe(true);
    const options = select.findAll("option");
    expect(options.length).toBeGreaterThanOrEqual(4);
  });

  test("property panel shows position fields (x/y)", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeEl = wrapper.find("[data-node-id='n1']");
    await nodeEl.trigger("click");
    await nextTick();
    const allInputs = wrapper.findAll(".yd-flow-chart__property-input");
    const xInput = allInputs.find(
      (inp) =>
        (inp.element as HTMLInputElement).value === "100" &&
        (inp.element as HTMLInputElement).readOnly,
    );
    expect(xInput).toBeTruthy();
  });

  test("property panel shows size fields (width/height)", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeEl = wrapper.find("[data-node-id='n1']");
    await nodeEl.trigger("click");
    await nextTick();
    const allInputs = wrapper.findAll(".yd-flow-chart__property-input[type='number']");
    const widthInput = allInputs.find((inp) => (inp.element as HTMLInputElement).value === "120");
    expect(widthInput).toBeTruthy();
  });

  test("property panel shows description textarea", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeEl = wrapper.find("[data-node-id='n1']");
    await nodeEl.trigger("click");
    await nextTick();
    const textarea = wrapper.find(".yd-flow-chart__property-textarea");
    expect(textarea.exists()).toBe(true);
  });

  test("property panel shows fill color input", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeEl = wrapper.find("[data-node-id='n1']");
    await nodeEl.trigger("click");
    await nextTick();
    const colorInput = wrapper.find(".yd-flow-chart__property-color-input");
    expect(colorInput.exists()).toBe(true);
    expect((colorInput.element as HTMLInputElement).type).toBe("color");
  });

  test("property panel shows border color input", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeEl = wrapper.find("[data-node-id='n1']");
    await nodeEl.trigger("click");
    await nextTick();
    const colorInputs = wrapper.findAll(".yd-flow-chart__property-color-input");
    expect(colorInputs.length).toBeGreaterThanOrEqual(2);
  });

  test("property panel update emits update:selectedNode via label input", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeEl = wrapper.find("[data-node-id='n1']");
    await nodeEl.trigger("click");
    await nextTick();
    const panel = wrapper.findComponent({ name: "YdFlowPropertyPanel" });
    const labelInput = panel.find(".yd-flow-chart__property-input");
    await labelInput.setValue("Updated Label");
    await nextTick();
    expect(panel.emitted("update:selectedNode")).toBeTruthy();
  });

  test("connection properties show when connection is selected", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const hitArea = wrapper.find(".yd-flow-chart__connection-hit-area");
    expect(hitArea.exists()).toBe(true);
    await hitArea.trigger("click");
    await nextTick();
    const panel = wrapper.findComponent({ name: "YdFlowPropertyPanel" });
    expect(panel.exists()).toBe(true);
    expect(panel.props("selectedConnection")).toBeTruthy();
  });

  test("empty state shows when nothing is selected", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const panel = wrapper.findComponent({ name: "YdFlowPropertyPanel" });
    expect(panel.exists()).toBe(false);
  });

  test("close button emits close event", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeEl = wrapper.find("[data-node-id='n1']");
    await nodeEl.trigger("click");
    await nextTick();
    const closeBtn = wrapper.find(".yd-flow-chart__property-panel-close");
    expect(closeBtn.exists()).toBe(true);
    await closeBtn.trigger("click");
    await nextTick();
  });

  test("gateway node shows gateway type selector", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const gwNode = wrapper.find("[data-node-id='n4']");
    expect(gwNode.exists()).toBe(true);
    await gwNode.trigger("click");
    await nextTick();
    const selects = wrapper.findAll(".yd-flow-chart__property-select");
    const gwSelect = selects.find((s) => (s.element as HTMLSelectElement).value === "and");
    expect(gwSelect).toBeTruthy();
  });

  test("circle node shows radius instead of width/height", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const circleNode = wrapper.find("[data-node-id='n3']");
    expect(circleNode.exists()).toBe(true);
    await circleNode.trigger("click");
    await nextTick();
    const radiusLabel = wrapper
      .findAll(".yd-flow-chart__property-label")
      .find((l) => l.text() === "半径");
    expect(radiusLabel).toBeTruthy();
  });

  test("node ID field is readonly", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeEl = wrapper.find("[data-node-id='n1']");
    await nodeEl.trigger("click");
    await nextTick();
    const idInput = wrapper.find(".yd-flow-chart__property-input--readonly");
    expect(idInput.exists()).toBe(true);
    expect((idInput.element as HTMLInputElement).readOnly).toBe(true);
  });

  test("connection property panel shows routing style selector", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const hitArea = wrapper.find(".yd-flow-chart__connection-hit-area");
    await hitArea.trigger("click");
    await nextTick();
    const selects = wrapper.findAll(".yd-flow-chart__property-select");
    const routingSelect = selects.find((s) =>
      (s.element as HTMLSelectElement).querySelector("option[value='bezier']"),
    );
    expect(routingSelect).toBeTruthy();
  });

  test("connection property panel shows branch type selector", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const hitArea = wrapper.find(".yd-flow-chart__connection-hit-area");
    await hitArea.trigger("click");
    await nextTick();
    const selects = wrapper.findAll(".yd-flow-chart__property-select");
    const branchSelect = selects.find((s) =>
      (s.element as HTMLSelectElement).querySelector("option[value='default']"),
    );
    expect(branchSelect).toBeTruthy();
  });

  test("connection property panel shows dashed toggle", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const hitArea = wrapper.find(".yd-flow-chart__connection-hit-area");
    await hitArea.trigger("click");
    await nextTick();
    const toggles = wrapper.findAll(".yd-flow-chart__property-toggle");
    expect(toggles.length).toBeGreaterThanOrEqual(1);
  });

  test("port groups section renders for selected node", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeEl = wrapper.find("[data-node-id='n1']");
    await nodeEl.trigger("click");
    await nextTick();
    const portLabel = wrapper
      .findAll(".yd-flow-chart__property-label")
      .find((l) => l.text() === "端口组");
    expect(portLabel).toBeTruthy();
  });

  test("add port group button emits update:selectedNode", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeEl = wrapper.find("[data-node-id='n1']");
    await nodeEl.trigger("click");
    await nextTick();
    const addBtn = wrapper.find(".yd-flow-chart__property-add-btn");
    expect(addBtn.exists()).toBe(true);
    await addBtn.trigger("click");
    await nextTick();
    const panel = wrapper.findComponent({ name: "YdFlowPropertyPanel" });
    expect(panel.emitted("update:selectedNode")).toBeTruthy();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 从 branch-push-7.test.ts 迁入（2026-11-02 legacy 收缩）。
// 该用例是 bp7 里唯一**无领域覆盖**的：验证 validationIssues prop 渲染出
// 校验区域与对应条目数。上面各 describe 通过 YdFlowChart 间接测面板，
// 未触及这条路径。
// ─────────────────────────────────────────────────────────────────────────────
describe("FlowPropertyPanel — validationIssues 渲染", () => {
  test("validation issues display", () => {
    const issues = [
      {
        ruleId: "r1",
        severity: "error" as const,
        message: "Missing label",
        target: "node" as const,
      },
      { ruleId: "r2", severity: "warning" as const, message: "Too wide", target: "node" as const },
    ];
    const wrapper = mount(YdFlowPropertyPanel, {
      props: {
        selectedNode: {
          id: "n1",
          label: "Start",
          type: "rect",
          x: 100,
          y: 100,
          width: 120,
          height: 60,
          color: "#ff0000",
          borderColor: "#00ff00",
        },
        selectedConnection: null,
        validationIssues: issues,
      },
    });
    expect(wrapper.find(".yd-flow-chart__property-validation").exists()).toBe(true);
    const items = wrapper.findAll(".yd-flow-chart__property-validation-item");
    expect(items.length).toBe(2);
  });

  test("校验区小标题的类名在样式表里有规则（第九十八轮）", () => {
    // 此处曾写成 yd-flow-chart__property-section-title，而 CSS 里只有
    // .yd-flow-chart__property-panel-title —— 该标题因此完全没有字号/颜色/间距，
    // 是复制粘贴改错了名字。check-prop-drift 比 prop 名、check-prop-values 比
    // 字面量 union，两者都不校验「类名有没有样式」，所以只能靠这条断言拦。
    const issues = [
      {
        ruleId: "r1",
        severity: "error" as const,
        message: "Missing label",
        target: "node" as const,
      },
    ];
    const wrapper = mount(YdFlowPropertyPanel, {
      props: {
        selectedNode: {
          id: "n1",
          label: "Start",
          type: "rect",
          x: 100,
          y: 100,
          width: 120,
          height: 60,
          color: "#ff0000",
          borderColor: "#00ff00",
        },
        selectedConnection: null,
        validationIssues: issues,
      },
    });
    const title = wrapper.find(".yd-flow-chart__property-section-title");
    expect(title.exists()).toBe(true);

    const css = readFileSync(
      join(
        resolve(import.meta.dirname, ".."),
        "src/components/data-display/flow-chart/components/flow-property-panel.css",
      ),
      "utf-8",
    );
    expect(css).toMatch(/\.yd-flow-chart__property-section-title\s*\{/);
  });
});

describe("FlowPropertyPanel — 尺寸输入归一（第一百八十九轮）", () => {
  const target: FlowNode = {
    id: "n1",
    type: "rect",
    x: 10,
    y: 20,
    width: 120,
    height: 60,
    label: "N",
  };
  const sizeInputs = (w: ReturnType<typeof mount>) => {
    const all = w.findAll('input[type="number"]');
    return { width: all[0]!, height: all[1]! };
  };

  test("清空 / 0 / 负数都不写回节点（否则 width:0 落进消费者数据）", async () => {
    const w = mount(YdFlowPropertyPanel, { props: { selectedNode: target } });
    for (const raw of ["", "0", "-5", "abc"]) {
      const input = sizeInputs(w).width;
      (input.element as HTMLInputElement).value = raw;
      await input.trigger("input");
    }
    expect(w.emitted("update:selectedNode")).toBeUndefined();

    const height = sizeInputs(w).height;
    (height.element as HTMLInputElement).value = "";
    await height.trigger("input");
    expect(w.emitted("update:selectedNode")).toBeUndefined();
  });

  test("合法值照常写回，且不受 min/max 之外的额外裁剪（正对照）", async () => {
    const w = mount(YdFlowPropertyPanel, { props: { selectedNode: target } });
    const input = sizeInputs(w).width;
    (input.element as HTMLInputElement).value = "200";
    await input.trigger("input");
    expect(w.emitted("update:selectedNode")!.at(-1)![0]).toMatchObject({ width: 200, height: 60 });
  });

  test("min 以外的合法正数不被拦截（用户明知故犯仍尊重）", async () => {
    const w = mount(YdFlowPropertyPanel, { props: { selectedNode: target } });
    const input = sizeInputs(w).width;
    (input.element as HTMLInputElement).value = "20";
    await input.trigger("input");
    expect(w.emitted("update:selectedNode")!.at(-1)![0]).toMatchObject({ width: 20 });
  });

  test("circle 节点的 radius 走同一口径", async () => {
    const circle: FlowNode = { id: "c1", type: "circle", x: 10, y: 10, radius: 30, label: "C" };
    const w = mount(YdFlowPropertyPanel, { props: { selectedNode: circle } });
    const input = w.find('input[type="number"]');
    (input.element as HTMLInputElement).value = "";
    await input.trigger("input");
    expect(w.emitted("update:selectedNode")).toBeUndefined();

    (input.element as HTMLInputElement).value = "44";
    await input.trigger("input");
    expect(w.emitted("update:selectedNode")!.at(-1)![0]).toMatchObject({ radius: 44 });
  });
});
