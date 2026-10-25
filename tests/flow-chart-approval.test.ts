/**
 * 审批流预设测试（R5）——语义渲染器注册、stencil 调色板、流程结构校验规则、
 * 领域配置在序列化中的透传。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { ref, h, defineComponent } from "vue";
import {
  isApprovalNodeType,
  isStartNode,
  isEndNode,
  createApprovalStencilGroups,
  registerApprovalNodeRenderers,
  createApprovalFlowRules,
  applyApprovalInstanceState,
} from "../src/components/data-display/flow-chart/approval";
import {
  getRegisteredNode,
  clearRegisteredNodes,
} from "../src/components/data-display/flow-chart/register-node";
import { useJsonSerializer } from "../src/components/data-display/flow-chart/use-json-serializer";
import type {
  ApprovalAssigneeOptions,
  ApproverAssignee,
  FlowConnection,
  FlowNode,
} from "../src/components/data-display/flow-chart/types";

function makeNode(id: string, type: string, approval?: FlowNode["approval"]): FlowNode {
  return { id, label: id, type: type as FlowNode["type"], x: 0, y: 0, approval };
}

function makeFlow(): { nodes: FlowNode[]; connections: FlowConnection[] } {
  return {
    nodes: [
      makeNode("s", "start"),
      makeNode("a", "approver"),
      makeNode("c", "condition"),
      makeNode("e", "end"),
    ],
    connections: [{ id: "c1", from: "s", to: "a" }],
  };
}

afterEach(() => {
  clearRegisteredNodes();
});

describe("approval types helpers", () => {
  test("isApprovalNodeType recognizes semantic types only", () => {
    for (const t of ["start", "approver", "cc", "condition", "parallel", "end"]) {
      expect(isApprovalNodeType(t)).toBe(true);
    }
    expect(isApprovalNodeType("rect")).toBe(false);
    expect(isApprovalNodeType(undefined)).toBe(false);
    expect(isStartNode(makeNode("s", "start"))).toBe(true);
    expect(isEndNode(makeNode("e", "end"))).toBe(true);
  });
});

describe("approval stencil palette", () => {
  test("palette carries the six semantic templates", () => {
    const groups = createApprovalStencilGroups();
    expect(groups).toHaveLength(1);
    const types = groups[0]!.nodes.map((n) => n.type);
    expect(types).toEqual(["start", "approver", "cc", "condition", "parallel", "end"]);
    expect(groups[0]!.nodes.every((n) => n.width && n.height)).toBe(true);
  });
});

describe("approval renderers", () => {
  test("registers a renderer per semantic type", () => {
    registerApprovalNodeRenderers();
    for (const t of ["start", "approver", "cc", "condition", "parallel", "end"]) {
      expect(getRegisteredNode(t)).toBeTypeOf("function");
    }
    // 渲染产出 SVG VNode（g 根）
    const vnode = getRegisteredNode("approver")!({
      node: makeNode("a", "approver"),
      selected: false,
      editable: false,
    });
    expect(vnode.type).toBe("g");
  });

  test("approver renderer summary reflects assignee config", () => {
    registerApprovalNodeRenderers();
    const vnode = getRegisteredNode("approver")!({
      node: makeNode("a", "approver", {
        approver: {
          assignees: [
            { type: "user", value: "u1", label: "张三" },
            { type: "role", value: "manager", label: "经理" },
            { type: "role", value: "hr" },
          ],
          mode: "all",
        },
      }),
      selected: false,
      editable: false,
    });
    const texts = (vnode.children as unknown[])
      .map((c) => (typeof c === "object" && c !== null && "children" in c ? c.children : ""))
      .filter((s): s is string => typeof s === "string");
    expect(texts.some((s) => s.includes("张三"))).toBe(true);
    expect(texts.some((s) => s.includes("会签"))).toBe(true);
  });
});

describe("approval flow structure rules", () => {
  const rules = createApprovalFlowRules();
  const byId = (id: string) => rules.find((r) => r.id === id)!;
  const evalGraph = (ruleId: string, nodes: FlowNode[], connections: FlowConnection[]) =>
    byId(ruleId).validate!(nodes, connections);

  test("unique-start: rejects zero or multiple starts", () => {
    const { nodes, connections } = makeFlow();
    expect(evalGraph("approval-unique-start", nodes, connections)).toBe(true);

    const noStart = nodes.map((n) => (n.type === "start" ? { ...n, type: "rect" } : n));
    expect(evalGraph("approval-unique-start", noStart, connections)).toBe(false);

    const twoStarts = [...nodes, makeNode("s2", "start")];
    expect(evalGraph("approval-unique-start", twoStarts, connections)).toBe(false);
  });

  test("has-end: rejects flows without an end node", () => {
    const { nodes, connections } = makeFlow();
    expect(evalGraph("approval-has-end", nodes, connections)).toBe(true);
    const noEnd = nodes.filter((n) => n.type !== "end");
    expect(evalGraph("approval-has-end", noEnd, connections)).toBe(false);
  });

  test("reachable-from-start: rejects unreachable nodes, tolerates cycles", () => {
    const { nodes, connections } = makeFlow();
    expect(evalGraph("approval-reachable-from-start", nodes, connections)).toBe(false);

    const connected = [
      { id: "c1", from: "s", to: "a" },
      { id: "c2", from: "a", to: "c" },
      { id: "c3", from: "c", to: "e" },
    ];
    expect(evalGraph("approval-reachable-from-start", nodes, connected)).toBe(true);

    // 环路（退回环）也应通过
    const cyclic = [
      { id: "c1", from: "s", to: "a" },
      { id: "c2", from: "a", to: "c" },
      { id: "c3", from: "c", to: "a" },
      { id: "c4", from: "c", to: "e" },
    ];
    expect(evalGraph("approval-reachable-from-start", nodes, cyclic)).toBe(true);
  });

  test("condition-required: condition branches need expressions unless default", () => {
    const rule = byId("approval-condition-required");
    const nodes = makeFlow().nodes;
    const fromCondition = { id: "x", from: "c", to: "e" };
    expect(rule.validate!({ ...fromCondition, condition: "amount > 5000" }, nodes, [])).toBe(true);
    expect(rule.validate!({ ...fromCondition, branchType: "default" }, nodes, [])).toBe(true);
    expect(rule.validate!({ ...fromCondition }, nodes, [])).toBe(false);
    // 非条件节点出边不受约束
    expect(rule.validate!({ id: "x", from: "s", to: "a" }, nodes, [])).toBe(true);
  });

  test("start/end edge constraints", () => {
    const startRule = byId("approval-start-no-incoming");
    const endRule = byId("approval-end-no-outgoing");
    const nodes = makeFlow().nodes;
    expect(startRule.validate!({ id: "x", from: "a", to: "s" }, nodes, [])).toBe(false);
    expect(startRule.validate!({ id: "x", from: "s", to: "a" }, nodes, [])).toBe(true);
    expect(endRule.validate!({ id: "x", from: "e", to: "a" }, nodes, [])).toBe(false);
    expect(endRule.validate!({ id: "x", from: "a", to: "e" }, nodes, [])).toBe(true);
  });

  test("approver nodes must have assignees configured", () => {
    const rule = byId("approval-approver-config");
    const ok = makeNode("a", "approver", {
      approver: { assignees: [{ type: "user", value: "u1" }] },
    });
    const missing = makeNode("a", "approver");
    expect(rule.validate!(ok, [ok], [])).toBe(true);
    expect(rule.validate!(missing, [missing], [])).toBe(false);
  });

  test("cc nodes warn when empty", () => {
    const rule = byId("approval-cc-config");
    const ok = makeNode("n", "cc", { cc: [{ type: "role", value: "finance" }] });
    const missing = makeNode("n", "cc");
    expect(rule.validate!(ok, [ok], [])).toBe(true);
    expect(rule.validate!(missing, [missing], [])).toBe(false);
  });
});

describe("approval fields survive serialization", () => {
  test("serialize keeps node approval config and connection condition/priority", () => {
    const nodes = ref<FlowNode[]>([
      makeNode("a", "approver", {
        approver: { assignees: [{ type: "leader", value: "supervisor" }], mode: "sequential" },
      }),
    ]);
    const connections = ref<FlowConnection[]>([
      { id: "c1", from: "a", to: "a", condition: "amount > 5000", priority: 1 },
    ]);
    const api = useJsonSerializer(nodes, connections);
    const data = api.serialize();
    expect(data.nodes[0]!.approval?.approver?.mode).toBe("sequential");
    expect(data.connections[0]!.condition).toBe("amount > 5000");
    expect(data.connections[0]!.priority).toBe(1);
  });
});

describe("approval instance state (R5 Phase 2)", () => {
  test("applyApprovalInstanceState decorates nodes and edges immutably", () => {
    const { nodes, connections } = makeFlow();
    const { nodes: n2, connections: c2 } = applyApprovalInstanceState(nodes, connections, {
      nodes: { a: "running" },
      edges: { c1: "passed" },
    });
    expect(n2[1]!.approval?.state).toBe("running");
    expect(n2[0]!.approval?.state).toBeUndefined(); // 未标记的节点不动
    expect(c2[0]!.color).toContain("success");
    // 不可变：原数组对象未被修改
    expect(nodes[1]!.approval?.state).toBeUndefined();
    expect(connections[0]!.color).toBeUndefined();
  });

  test("rejected edges get danger color and dashed", () => {
    const { nodes, connections } = makeFlow();
    const { connections: c2 } = applyApprovalInstanceState(nodes, connections, {
      edges: { c1: "rejected" },
    });
    expect(c2[0]!.color).toContain("danger");
    expect(c2[0]!.dashed).toBe(true);
  });

  test("renderers show status badge for nodes with instance state", () => {
    registerApprovalNodeRenderers();
    const node = makeNode("a", "approver", {
      approver: { assignees: [{ type: "user", value: "u1" }] },
      state: "approved",
    });
    const vnode = getRegisteredNode("approver")!({ node, selected: false, editable: false });
    const flat = JSON.stringify(vnode);
    expect(flat).toContain("✓");
    // running 状态描边加重
    const running = makeNode("a", "approver", { state: "running" });
    const rv = getRegisteredNode("approver")!({ node: running, selected: false, editable: false });
    expect(JSON.stringify(rv)).toContain("2.5");
  });
});

describe("approval config panel (R5 Phase 2)", () => {
  test("editing mode and assignees emits updated approval config", async () => {
    const { mount } = await import("@vue/test-utils");
    const FlowPropertyPanel = (
      await import("../src/components/data-display/flow-chart/components/flow-property-panel.vue")
    ).default;
    // 面板为非受控挂载（emit 不回填 props）：预置一行规则以驱动 DOM 编辑
    const node = makeNode("a", "approver", {
      approver: { assignees: [{ type: "user", value: "" }] },
    });
    const wrapper = mount(FlowPropertyPanel, {
      props: { selectedNode: node, selectedConnection: null },
    });

    // 审批方式 → 会签（面板第一个 select 是节点 Type，需按选项特征定位）
    const modeSelect = wrapper
      .findAll("select")
      .find((s) => s.findAll("option").some((o) => o.element.value === "sequential"))!;
    await modeSelect.setValue("all");
    let emitted = wrapper.emitted("update:selectedNode")!.at(-1)![0] as FlowNode;
    expect(emitted.approval?.approver?.mode).toBe("all");

    // 填写规则值
    const valueInput = wrapper.find("input[placeholder='规则值']");
    await valueInput.setValue("u001");
    emitted = wrapper.emitted("update:selectedNode")!.at(-1)![0] as FlowNode;
    expect(emitted.approval?.approver?.assignees?.[0]?.value).toBe("u001");

    // 移除
    const removeBtn = wrapper.findAll("button").find((b) => b.attributes("title") === "移除")!;
    await removeBtn.trigger("click");
    emitted = wrapper.emitted("update:selectedNode")!.at(-1)![0] as FlowNode;
    expect(emitted.approval?.approver?.assignees).toHaveLength(0);
  });

  test("cc panel edits cc users", async () => {
    const { mount } = await import("@vue/test-utils");
    const FlowPropertyPanel = (
      await import("../src/components/data-display/flow-chart/components/flow-property-panel.vue")
    ).default;
    const node = makeNode("n", "cc");
    const wrapper = mount(FlowPropertyPanel, {
      props: { selectedNode: node, selectedConnection: null },
    });
    const addBtn = wrapper.findAll("button").find((b) => b.attributes("title") === "添加抄送人")!;
    await addBtn.trigger("click");
    const emitted = wrapper.emitted("update:selectedNode")!.at(-1)![0] as FlowNode;
    expect(emitted.approval?.cc).toHaveLength(1);
  });
});

describe("assignee option protocol (R5 Phase 2 通用化)", () => {
  const users = [
    { value: "u1", label: "张三" },
    { value: "u2", label: "李四" },
  ];
  const roles = [{ value: "r1", label: "财务" }];
  const options = { users, roles };

  async function mountPanel(selectedNode: FlowNode, withOptions = true) {
    const { mount } = await import("@vue/test-utils");
    const FlowPropertyPanel = (
      await import("../src/components/data-display/flow-chart/components/flow-property-panel.vue")
    ).default;
    return mount(FlowPropertyPanel, {
      props: {
        selectedNode,
        selectedConnection: null,
        ...(withOptions ? { approvalAssigneeOptions: options } : {}),
      },
    });
  }

  test("users 选项源把审批人规则值升级为下拉并写回展示名", async () => {
    const node = makeNode("a", "approver", {
      approver: { assignees: [{ type: "user", value: "" }] },
    });
    const wrapper = await mountPanel(node);
    // 有选项源时自由输入不再呈现
    expect(wrapper.find("input[placeholder='规则值']").exists()).toBe(false);

    const valueSelect = wrapper
      .findAll("select")
      .find((s) => s.findAll("option").some((o) => o.element.value === "u2"))!;
    expect(valueSelect.findAll("option").map((o) => o.element.value)).toEqual(["", "u1", "u2"]);

    await valueSelect.setValue("u1");
    const emitted = wrapper.emitted("update:selectedNode")!.at(-1)![0] as FlowNode;
    expect(emitted.approval?.approver?.assignees?.[0]).toEqual({
      type: "user",
      value: "u1",
      label: "张三",
    });
  });

  test("列表外的历史值置顶保留，不被下拉静默清空", async () => {
    const node = makeNode("a", "approver", {
      approver: { assignees: [{ type: "role", value: "legacy_role" }] },
    });
    const wrapper = await mountPanel(node);
    const valueSelect = wrapper
      .findAll("select")
      .find((s) => s.findAll("option").some((o) => o.element.value === "legacy_role"))!;
    expect(valueSelect.element.value).toBe("legacy_role");
    expect(valueSelect.findAll("option").map((o) => o.element.value)).toEqual([
      "",
      "legacy_role",
      "r1",
    ]);
  });

  test("未提供选项源或无选项类型（直属上级）维持自由输入", async () => {
    const node = makeNode("a", "approver", {
      approver: { assignees: [{ type: "user", value: "u1" }] },
    });
    const plain = await mountPanel(node, false);
    expect(plain.find("input[placeholder='规则值']").exists()).toBe(true);

    const leaderNode = makeNode("b", "approver", {
      approver: { assignees: [{ type: "leader", value: "deptLeader" }] },
    });
    const withOptions = await mountPanel(leaderNode);
    expect(withOptions.find("input[placeholder='规则值']").exists()).toBe(true);
  });

  test("cc 节点共用同一选项源", async () => {
    const wrapper = await mountPanel(makeNode("n", "cc", { cc: [{ type: "role", value: "" }] }));
    const valueSelect = wrapper
      .findAll("select")
      .find((s) => s.findAll("option").some((o) => o.element.value === "r1"))!;
    await valueSelect.setValue("r1");
    const emitted = wrapper.emitted("update:selectedNode")!.at(-1)![0] as FlowNode;
    expect(emitted.approval?.cc?.[0]).toEqual({ type: "role", value: "r1", label: "财务" });
  });
});

describe("condition expression builder (R5 Phase 2)", () => {
  /** 受控宿主：复刻 flow-chart.vue 的写回链路（emit → 替换模型 → 再喂回面板） */
  async function mountWithCondition(condition?: string) {
    const { mount } = await import("@vue/test-utils");
    const FlowPropertyPanel = (
      await import("../src/components/data-display/flow-chart/components/flow-property-panel.vue")
    ).default;
    const model = ref<FlowConnection>({ id: "c1", from: "a", to: "b", condition });
    const Host = defineComponent({
      setup() {
        return {
          model,
          onUpdated: (conn: FlowConnection) => {
            model.value = { ...conn };
          },
        };
      },
      render() {
        return h(FlowPropertyPanel, {
          selectedNode: null,
          selectedConnection: this.model,
          "onUpdate:selectedConnection": this.onUpdated,
        });
      },
    });
    const wrapper = mount(Host);
    return { wrapper, panel: wrapper.findComponent(FlowPropertyPanel), model };
  }

  test("simple condition renders structured builder and edits recombine", async () => {
    const { panel, model } = await mountWithCondition("amount > 5000");
    // 结构化形态：字段/值输入 + 操作符下拉（含 contains）
    const inputs = panel.findAll("input[placeholder='字段'], input[placeholder='值']");
    expect(inputs).toHaveLength(2);
    const opSelect = panel
      .findAll("select")
      .find((s) => s.findAll("option").some((o) => o.element.value === "contains"))!;
    expect(opSelect.element.value).toBe(">");

    // 改值 → 重新组合
    await inputs[1]!.setValue("6000");
    expect(model.value.condition).toBe("amount > 6000");
  });

  test("complex expression falls back to raw input", async () => {
    const { panel, model } = await mountWithCondition("a > 1 && b < 2");
    expect(panel.find("input[placeholder='字段']").exists()).toBe(false);
    const raw = panel.find("input[placeholder='如: amount > 5000（由流程引擎求值）']");
    expect(raw.exists()).toBe(true);
    await raw.setValue("score >= 60");
    expect(model.value.condition).toBe("score >= 60");
  });

  test("partial input keeps the draft but produces no half-baked condition", async () => {
    const { panel, model } = await mountWithCondition(undefined);
    const field = panel.find("input[placeholder='字段']");
    expect(field.exists()).toBe(true);
    await field.setValue("amount");
    // 只有字段没有值 → 模型保持空，但已录入的字段不能被回填冲掉
    expect(model.value.condition).toBeUndefined();
    expect(field.element.value).toBe("amount");
  });

  test("field then value on an empty condition composes an expression", async () => {
    const { panel, model } = await mountWithCondition(undefined);
    await panel.find("input[placeholder='字段']").setValue("amount");
    await panel.find("input[placeholder='值']").setValue("5000");
    expect(model.value.condition).toBe("amount > 5000");

    // 换操作符后重新组合，三段都跟随最新草稿
    const opSelect = panel
      .findAll("select")
      .find((s) => s.findAll("option").some((o) => o.element.value === "contains"))!;
    await opSelect.setValue(">=");
    expect(model.value.condition).toBe("amount >= 5000");
  });
});

describe("审批人规则行编辑（S-1 类型切换 / S-2 稳定 key）", () => {
  async function mountRules(modelValue: ApproverAssignee[], options?: ApprovalAssigneeOptions) {
    const { mount } = await import("@vue/test-utils");
    const AssigneeRules = (
      await import("../src/components/data-display/flow-chart/components/approval-assignee-rules.vue")
    ).default;
    const wrapper = mount(AssigneeRules, {
      props: { modelValue, title: "审批人", addTitle: "添加审批人", options },
    });
    // 受控回填：把最后一次 emit 写回 props，模拟真实父组件的数据流
    async function applyLast() {
      const payload = wrapper.emitted("update:modelValue")?.at(-1)?.[0] as ApproverAssignee[];
      await wrapper.setProps({ modelValue: payload });
      return payload;
    }
    return { wrapper, applyLast };
  }

  const typeSelectOf = (wrapper: Awaited<ReturnType<typeof mountRules>>["wrapper"]) =>
    wrapper
      .findAll("select")
      .find((s) =>
        s
          .findAll("option")
          .every((o) => ["user", "role", "leader", "formField"].includes(o.element.value)),
      )!;

  test("切换规则类型清空上一类型的 value 与 label，不残留串味数据", async () => {
    const { wrapper, applyLast } = await mountRules(
      [{ type: "user", value: "u1", label: "张三" }],
      {
        users: [{ value: "u1", label: "张三" }],
        roles: [{ value: "r1", label: "财务" }],
      },
    );

    await typeSelectOf(wrapper).setValue("role");
    const payload = await applyLast();

    expect(payload[0]).toEqual({ type: "role", value: "" });
    expect(payload[0]!.label).toBeUndefined();
    // 旧 user id 不得作为「清单外历史值」被置顶进角色下拉
    const valueSelect = wrapper.findAll("select").at(-1)!;
    expect(valueSelect.element.value).toBe("");
    expect(valueSelect.findAll("option").map((o) => o.element.value)).toEqual(["", "r1"]);
  });

  test("编辑规则值不重建行 DOM，输入焦点得以保持", async () => {
    const { wrapper, applyLast } = await mountRules([
      { type: "user", value: "u1" },
      { type: "user", value: "u2" },
    ]);
    const before = wrapper.findAll(".yd-flow-chart__property-color-row");
    const el0 = before[0]!.element;
    const el1 = before[1]!.element;

    await before[0]!.find("input").setValue("u1-edited");
    const payload = await applyLast();

    expect(payload[0]!.value).toBe("u1-edited");
    const after = wrapper.findAll(".yd-flow-chart__property-color-row");
    expect(after[0]!.element).toBe(el0);
    expect(after[1]!.element).toBe(el1);
  });

  test("删除首行后其余行沿用自身 DOM 节点而非错位复用", async () => {
    const { wrapper, applyLast } = await mountRules([
      { type: "user", value: "a" },
      { type: "user", value: "b" },
    ]);
    const before = wrapper.findAll(".yd-flow-chart__property-color-row");
    const elB = before[1]!.element;

    await before[0]!.find("button").trigger("click");
    const payload = await applyLast();

    expect(payload.map((a) => a.value)).toEqual(["b"]);
    const after = wrapper.findAll(".yd-flow-chart__property-color-row");
    expect(after).toHaveLength(1);
    expect(after[0]!.element).toBe(elB);
  });
});

describe("审批预设文案随语言切换（S-5）", () => {
  test("computed 承载工厂调用时标签跟随语言，且无注入告警", async () => {
    const { mount } = await import("@vue/test-utils");
    const { computed, h, defineComponent, nextTick } = await import("vue");
    const { setLocale } = await import("../src/locales/index.js");
    const logs: string[] = [];
    const orig = { warn: console.warn, error: console.error };
    console.warn = (...a: unknown[]) => logs.push(a.map(String).join(" "));
    console.error = (...a: unknown[]) => logs.push(a.map(String).join(" "));
    try {
      const Probe = defineComponent({
        setup() {
          const groups = computed(() => createApprovalStencilGroups());
          const rules = computed(() => createApprovalFlowRules());
          return () => h("div", `${groups.value[0]?.label}|${rules.value[0]?.name}`);
        },
      });
      const wrapper = mount(Probe);
      expect(wrapper.text()).toBe("审批节点|审批节点未配置审批人");

      await setLocale("en-US");
      await nextTick();
      expect(wrapper.text()).toBe("Approval Nodes|Approver node has no assignees configured");
      expect(logs).toEqual([]);
    } finally {
      console.warn = orig.warn;
      console.error = orig.error;
      await setLocale("zh-CN");
    }
  });

  test("一次性常量写法在语言切换后文案不更新（故文档要求 computed）", async () => {
    const { nextTick } = await import("vue");
    const { setLocale } = await import("../src/locales/index.js");
    const frozen = createApprovalStencilGroups();
    try {
      await setLocale("en-US");
      await nextTick();
      expect(frozen[0]?.label).toBe("审批节点");
      expect(createApprovalStencilGroups()[0]?.label).toBe("Approval Nodes");
    } finally {
      await setLocale("zh-CN");
    }
  });
});

describe("approvalAssigneeOptions 组件级透传（S-6）", () => {
  async function mountChartWithApprover(options?: {
    users: { value: string; label: string }[];
    roles: { value: string; label: string }[];
  }) {
    const { mount } = await import("@vue/test-utils");
    const { nextTick } = await import("vue");
    const YdFlowChart = (await import("../src/components/data-display/flow-chart/flow-chart.vue"))
      .default;
    const AssigneeRules = (
      await import("../src/components/data-display/flow-chart/components/approval-assignee-rules.vue")
    ).default;
    const wrapper = mount(YdFlowChart, {
      props: {
        nodes: [
          makeNode("a1", "approver", {
            approver: { assignees: [{ type: "user", value: "" }] },
          }),
        ],
        connections: [],
        width: 800,
        height: 600,
        editable: true,
        ...(options ? { approvalAssigneeOptions: options } : {}),
      },
      global: { stubs: { teleport: true } },
    });
    await wrapper.find("[data-node-id='a1']").trigger("click");
    await nextTick();
    // 面板内 .yd-flow-chart__property-color-row 类名不唯一（颜色行共用），故按子组件定位审批人行
    return { wrapper, rules: wrapper.findComponent(AssigneeRules), nextTick };
  }

  test("选项源经 prop 下达到面板并把规则值升级为下拉", async () => {
    const { wrapper, rules } = await mountChartWithApprover({
      users: [{ value: "u1", label: "张三" }],
      roles: [{ value: "r1", label: "财务" }],
    });
    const panel = wrapper.findComponent({ name: "YdFlowPropertyPanel" });
    expect(panel.exists()).toBe(true);
    expect(panel.props("approvalAssigneeOptions")?.users).toEqual([{ value: "u1", label: "张三" }]);

    expect(rules.exists()).toBe(true);
    const selects = rules.findAll("select");
    expect(selects).toHaveLength(2);
    expect(selects[1]!.findAll("option").map((o) => o.text())).toContain("张三");
  });

  test("未传选项源时规则值维持自由输入", async () => {
    const { rules } = await mountChartWithApprover();
    expect(rules.findAll("select")).toHaveLength(1);
    expect(rules.find("input").exists()).toBe(true);
  });

  test("下拉选中后经组件写回链路同时落 value 与 label", async () => {
    const { wrapper, rules, nextTick } = await mountChartWithApprover({
      users: [{ value: "u1", label: "张三" }],
      roles: [],
    });
    await rules.findAll("select")[1]!.setValue("u1");
    await nextTick();

    const emitted = wrapper.emitted("update:nodes")?.at(-1)?.[0] as FlowNode[];
    expect(emitted[0]?.approval?.approver?.assignees?.[0]).toEqual({
      type: "user",
      value: "u1",
      label: "张三",
    });
  });
});

describe("连线运行态装饰兜底（S-4）", () => {
  test("未知连线状态保持连线原样且不抛错", () => {
    const conns: FlowConnection[] = [{ id: "c1", from: "s", to: "a" }];
    const result = applyApprovalInstanceState(
      [makeNode("s", "start"), makeNode("a", "approver")],
      conns,
      { edges: { c1: "exploded" as never } },
    );
    expect(result.connections[0]).toEqual(conns[0]);
    expect(result.connections[0]?.color).toBeUndefined();
  });
});

describe("运行态装饰不共享源对象（N-3）", () => {
  test("装饰结果的审批规则可安全改写，不回写源图数据", () => {
    const source = makeNode("a", "approver", {
      approver: { assignees: [{ type: "user", value: "u1", label: "张三" }] },
      cc: [{ type: "role", value: "finance", label: "财务" }],
    });

    const { nodes } = applyApprovalInstanceState([source], [], { nodes: { a: "running" } });
    const decorated = nodes[0]!;
    expect(decorated.approval?.state).toBe("running");
    expect(decorated.approval?.approver?.assignees).not.toBe(source.approval?.approver?.assignees);
    expect(decorated.approval?.approver?.assignees?.[0]).not.toBe(
      source.approval?.approver?.assignees?.[0],
    );
    expect(decorated.approval?.cc).not.toBe(source.approval?.cc);

    decorated.approval!.approver!.assignees[0]!.value = "hacked";
    decorated.approval!.cc!.pop();
    expect(source.approval?.approver?.assignees?.[0]?.value).toBe("u1");
    expect(source.approval?.cc).toHaveLength(1);
  });

  test("未命中状态的节点保持原引用（零开销）", () => {
    const source = makeNode("a", "approver", {
      approver: { assignees: [{ type: "user", value: "u1" }] },
    });
    const { nodes } = applyApprovalInstanceState([source], [], {});
    expect(nodes[0]).toBe(source);
  });
});
