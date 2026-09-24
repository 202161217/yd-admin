/**
 * Data Validation 单元测试 — validators, composable, createDefaultRules, helper methods
 */
import { expect, test, describe } from "vite-plus/test";
import { ref, defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import type {
  FlowNode,
  FlowConnection,
  ValidationRule,
} from "../src/components/data-display/flow-chart/types";
import { useDataValidation } from "../src/components/data-display/flow-chart/use-data-validation";

/** Mount a component to run composable inside setup() context */
function withSetup<T>(factory: () => T): { api: T } {
  let result: T;
  const Comp = defineComponent({
    setup() {
      result = factory();
      return () => h("div");
    },
  });
  mount(Comp);
  return { api: result! };
}

// ─── Test Data ────────────────────────────────────────────────────────

function makeNodes(count: number): FlowNode[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `node-${i}`,
    type: "rect" as const,
    x: i * 200,
    y: 0,
    width: 120,
    height: 60,
    label: `Node ${i}`,
  }));
}

// ─── useDataValidation composable ─────────────────────────────────────

describe("useDataValidation", () => {
  test("returns valid=true with no rules", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef));

    expect(api.validationResult.value.valid).toBe(true);
    expect(api.validationResult.value.issues.length).toBe(0);
    expect(api.validationResult.value.errorCount).toBe(0);
  });

  test("returns valid=true when enabled=false", () => {
    const nodesRef = ref([
      { id: "n1", type: "rect" as const, x: 0, y: 0, width: 120, height: 60, label: "" }, // invalid
    ]);
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { enabled: false }));

    expect(api.validationResult.value.valid).toBe(true);
    expect(api.validationResult.value.issues.length).toBe(0);
  });

  test("detects required-label violations", () => {
    const nodesRef = ref([
      { id: "n1", type: "rect" as const, x: 0, y: 0, width: 120, height: 60, label: "" },
      { id: "n2", type: "rect" as const, x: 200, y: 0, width: 120, height: 60, label: "Valid" },
    ]);
    const connsRef = ref<FlowConnection[]>([]);
    const rules: ValidationRule[] = [
      {
        id: "req-label",
        name: "Required Label",
        target: "node",
        ruleType: "required-label",
        severity: "error",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.valid).toBe(false);
    expect(api.validationResult.value.errorCount).toBe(1);
    expect(api.getNodeIssues("n1").length).toBe(1);
    expect(api.getNodeIssues("n2").length).toBe(0);
  });

  test("detects valid-position violations", () => {
    const nodesRef = ref([
      {
        id: "n1",
        type: "rect" as const,
        x: -99999,
        y: 0,
        width: 120,
        height: 60,
        label: "Out of bounds",
      },
    ]);
    const connsRef = ref<FlowConnection[]>([]);
    const rules: ValidationRule[] = [
      {
        id: "valid-pos",
        name: "Valid Position",
        target: "node",
        ruleType: "valid-position",
        severity: "error",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.valid).toBe(false);
    expect(api.validationResult.value.errorCount).toBe(1);
  });

  test("detects valid-size violations", () => {
    // width=0 is treated as "not set" (valid by implementation).
    // Use negative values to trigger invalid size.
    const nodesRef = ref([
      {
        id: "n1",
        type: "rect" as const,
        x: 0,
        y: 0,
        width: -10,
        height: -5,
        label: "Negative size",
      },
    ]);
    const connsRef = ref<FlowConnection[]>([]);
    const rules: ValidationRule[] = [
      {
        id: "valid-size",
        name: "Valid Size",
        target: "node",
        ruleType: "valid-size",
        severity: "error",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.valid).toBe(false);
  });

  test("detects orphan nodes", () => {
    const nodesRef = ref([
      { id: "n1", type: "rect" as const, x: 0, y: 0, width: 120, height: 60, label: "Connected" },
      { id: "n2", type: "rect" as const, x: 200, y: 0, width: 120, height: 60, label: "Orphan" },
    ]);
    const connsRef = ref<FlowConnection[]>([
      { id: "c1", from: "n1", to: "n1" }, // self-loop for n1
    ]);
    const rules: ValidationRule[] = [
      {
        id: "orphan",
        name: "No Orphans",
        target: "graph",
        ruleType: "no-orphan-nodes",
        severity: "warning",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.warningCount).toBe(1);
    expect(api.isNodeValid("n1")).toBe(true);
    expect(api.isNodeValid("n2")).toBe(true); // orphan is warning, not error
    expect(api.getNodeSeverity("n2")).toBe("warning");
  });

  test("detects self-connections", () => {
    const nodesRef = ref(makeNodes(2));
    const connsRef = ref<FlowConnection[]>([{ id: "c1", from: "node-0", to: "node-0" }]);
    const rules: ValidationRule[] = [
      {
        id: "no-self",
        name: "No Self",
        target: "connection",
        ruleType: "no-self-connection",
        severity: "error",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.valid).toBe(false);
    expect(api.validationResult.value.errorCount).toBe(1);
    expect(api.isConnectionValid("c1")).toBe(false);
    expect(api.getConnectionSeverity("c1")).toBe("error");
  });

  test("detects duplicate connections", () => {
    const nodesRef = ref(makeNodes(2));
    const connsRef = ref<FlowConnection[]>([
      { id: "c1", from: "node-0", to: "node-1" },
      { id: "c2", from: "node-0", to: "node-1" },
    ]);
    const rules: ValidationRule[] = [
      {
        id: "no-dup",
        name: "No Duplicates",
        target: "connection",
        ruleType: "no-duplicate",
        severity: "warning",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.warningCount).toBe(2);
    expect(api.getConnectionSeverity("c1")).toBe("warning");
  });

  test("detects cycle in graph", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([
      { id: "c1", from: "node-0", to: "node-1" },
      { id: "c2", from: "node-1", to: "node-2" },
      { id: "c3", from: "node-2", to: "node-0" }, // cycle
    ]);
    const rules: ValidationRule[] = [
      {
        id: "no-cycles",
        name: "No Cycles",
        target: "graph",
        ruleType: "no-cycles",
        severity: "error",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.valid).toBe(false);
    expect(api.validationResult.value.errorCount).toBe(1);
  });

  test("no cycle in DAG", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([
      { id: "c1", from: "node-0", to: "node-1" },
      { id: "c2", from: "node-1", to: "node-2" },
    ]);
    const rules: ValidationRule[] = [
      {
        id: "no-cycles",
        name: "No Cycles",
        target: "graph",
        ruleType: "no-cycles",
        severity: "error",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.valid).toBe(true);
  });

  test("detects disconnected graph", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([
      { id: "c1", from: "node-0", to: "node-1" },
      // node-2 is disconnected
    ]);
    const rules: ValidationRule[] = [
      {
        id: "connected",
        name: "Connected",
        target: "graph",
        ruleType: "connected-graph",
        severity: "error",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.valid).toBe(false);
  });

  test("valid-connections rule detects nodes with no connections", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([
      { id: "c1", from: "node-0", to: "node-1" },
      // node-2 has no connections
    ]);
    const rules: ValidationRule[] = [
      {
        id: "valid-conn",
        name: "Valid Connections",
        target: "node",
        ruleType: "valid-connections",
        severity: "warning",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.warningCount).toBe(1);
    expect(api.getNodeSeverity("node-2")).toBe("warning");
  });

  test("valid-endpoints rule detects connection to non-existent node", () => {
    const nodesRef = ref(makeNodes(2));
    const connsRef = ref<FlowConnection[]>([
      { id: "c1", from: "node-0", to: "node-999" }, // non-existent
    ]);
    const rules: ValidationRule[] = [
      {
        id: "valid-endpoints",
        name: "Valid Endpoints",
        target: "connection",
        ruleType: "valid-endpoints",
        severity: "error",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.valid).toBe(false);
    expect(api.isConnectionValid("c1")).toBe(false);
  });

  test("custom node rule is executed", () => {
    const nodesRef = ref([
      { id: "n1", type: "rect" as const, x: 0, y: 0, width: 120, height: 60, label: "Bad" },
    ]);
    const connsRef = ref<FlowConnection[]>([]);
    const rules: ValidationRule[] = [
      {
        id: "custom",
        name: "Custom Rule",
        target: "node",
        ruleType: "custom",
        severity: "info",
        validate: (node) => node.label !== "Bad",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.infoCount).toBe(1);
    expect(api.getNodeSeverity("n1")).toBe("info");
  });

  test("custom connection rule is executed", () => {
    const nodesRef = ref(makeNodes(2));
    const connsRef = ref<FlowConnection[]>([
      { id: "c1", from: "node-0", to: "node-1", label: "bad" },
    ]);
    const rules: ValidationRule[] = [
      {
        id: "custom",
        name: "Custom Rule",
        target: "connection",
        ruleType: "custom",
        severity: "info",
        validate: (conn) => conn.label !== "bad",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.infoCount).toBe(1);
  });

  test("custom graph rule is executed", () => {
    const nodesRef = ref(makeNodes(2));
    const connsRef = ref<FlowConnection[]>([]);
    const rules: ValidationRule[] = [
      {
        id: "custom",
        name: "Custom Rule",
        target: "graph",
        ruleType: "custom",
        severity: "warning",
        validate: (nodes) => nodes.length <= 1,
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.warningCount).toBe(1);
  });

  test("skips rules with enabled=false", () => {
    const nodesRef = ref([
      { id: "n1", type: "rect" as const, x: 0, y: 0, width: 120, height: 60, label: "" },
    ]);
    const connsRef = ref<FlowConnection[]>([]);
    const rules: ValidationRule[] = [
      {
        id: "disabled",
        name: "Disabled Rule",
        target: "node",
        ruleType: "required-label",
        severity: "error",
        enabled: false,
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.valid).toBe(true);
  });

  test("multiple rules run together", () => {
    const nodesRef = ref([
      { id: "n1", type: "rect" as const, x: 0, y: 0, width: 120, height: 60, label: "" },
      { id: "n2", type: "rect" as const, x: 99999, y: 0, width: 120, height: 60, label: "OK" },
    ]);
    const connsRef = ref<FlowConnection[]>([]);
    const rules: ValidationRule[] = [
      {
        id: "label",
        name: "Label",
        target: "node",
        ruleType: "required-label",
        severity: "error",
      },
      {
        id: "position",
        name: "Position",
        target: "node",
        ruleType: "valid-position",
        severity: "error",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.errorCount).toBe(2);
    expect(api.validationResult.value.issues.length).toBe(2);
  });

  test("issues are grouped by target ID", () => {
    const nodesRef = ref([
      { id: "n1", type: "rect" as const, x: 0, y: 0, width: 120, height: 60, label: "" },
    ]);
    const connsRef = ref<FlowConnection[]>([]);
    const rules: ValidationRule[] = [
      {
        id: "r1",
        name: "Rule 1",
        target: "node",
        ruleType: "required-label",
        severity: "error",
      },
      {
        id: "r2",
        name: "Rule 2",
        target: "node",
        ruleType: "valid-position",
        severity: "error",
        enabled: false, // disabled, so n1 won't get this issue
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    const n1Issues = api.getNodeIssues("n1");
    expect(n1Issues.length).toBe(1);
    expect(n1Issues[0]!.ruleId).toBe("r1");
  });

  test("max-connections rule detects excessive connections", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([
      { id: "c1", from: "node-0", to: "node-1" },
      { id: "c2", from: "node-0", to: "node-2" },
      { id: "c3", from: "node-0", to: "node-1" }, // duplicate + exceeds max=2
    ]);
    const rules: ValidationRule[] = [
      {
        id: "max-conn",
        name: "Max Connections",
        target: "connection",
        ruleType: "max-connections",
        severity: "warning",
        maxConnections: 2,
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.warningCount).toBeGreaterThan(0);
  });

  test("getNodeIssues returns empty for valid node", () => {
    const nodesRef = ref(makeNodes(2));
    const connsRef = ref<FlowConnection[]>([{ id: "c1", from: "node-0", to: "node-1" }]);
    const rules: ValidationRule[] = [
      {
        id: "label",
        name: "Label",
        target: "node",
        ruleType: "required-label",
        severity: "error",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.getNodeIssues("node-0").length).toBe(0);
    expect(api.getNodeIssues("node-1").length).toBe(0);
  });

  test("no-overlap rule detects overlapping nodes", () => {
    const nodesRef = ref([
      { id: "n1", type: "rect" as const, x: 0, y: 0, width: 120, height: 60, label: "A" },
      { id: "n2", type: "rect" as const, x: 60, y: 30, width: 120, height: 60, label: "B" }, // overlaps n1
    ]);
    const connsRef = ref<FlowConnection[]>([]);
    const rules: ValidationRule[] = [
      {
        id: "no-overlap",
        name: "No Overlap",
        target: "node",
        ruleType: "no-overlap",
        severity: "error",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.valid).toBe(false);
  });

  test("nodeTypes filter on node rules", () => {
    const nodesRef = ref([
      { id: "n1", type: "rect" as const, x: 0, y: 0, width: 120, height: 60, label: "" },
      { id: "n2", type: "diamond" as const, x: 200, y: 0, width: 80, height: 80, label: "" },
    ]);
    const connsRef = ref<FlowConnection[]>([]);
    const rules: ValidationRule[] = [
      {
        id: "label-rect-only",
        name: "Label Rect Only",
        target: "node",
        ruleType: "required-label",
        severity: "error",
        nodeTypes: ["rect"],
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    // Only rect nodes are checked — n1 is rect with empty label → error
    // n2 is diamond → not checked
    expect(api.validationResult.value.errorCount).toBe(1);
    expect(api.getNodeIssues("n1").length).toBe(1);
    expect(api.getNodeIssues("n2").length).toBe(0);
  });

  test("createDefaultRules returns 6 rules", () => {
    const nodesRef = ref<FlowNode[]>([]);
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef));

    const defaults = api.createDefaultRules();
    expect(defaults.length).toBe(6);

    const targets = defaults.map((r) => r.target);
    expect(targets).toContain("node");
    expect(targets).toContain("connection");
    expect(targets).toContain("graph");
  });

  test("getNodeSeverity returns null for valid node", () => {
    const nodesRef = ref(makeNodes(2));
    const connsRef = ref<FlowConnection[]>([{ id: "c1", from: "node-0", to: "node-1" }]);
    const rules: ValidationRule[] = [
      {
        id: "label",
        name: "Label",
        target: "node",
        ruleType: "required-label",
        severity: "error",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.getNodeSeverity("node-0")).toBeNull();
  });

  test("getNodeSeverity returns highest severity", () => {
    const nodesRef = ref([
      { id: "n1", type: "rect" as const, x: 0, y: 0, width: 120, height: 60, label: "" },
    ]);
    const connsRef = ref<FlowConnection[]>([]);
    const rules: ValidationRule[] = [
      {
        id: "r1",
        name: "Rule 1",
        target: "node",
        ruleType: "required-label",
        severity: "warning",
      },
      {
        id: "r2",
        name: "Rule 2",
        target: "node",
        ruleType: "custom",
        severity: "error",
        validate: () => false,
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.getNodeSeverity("n1")).toBe("error");
  });

  test("valid connection has no issues", () => {
    const nodesRef = ref(makeNodes(2));
    const connsRef = ref<FlowConnection[]>([{ id: "c1", from: "node-0", to: "node-1" }]);
    const rules: ValidationRule[] = [
      {
        id: "no-self",
        name: "No Self",
        target: "connection",
        ruleType: "no-self-connection",
        severity: "error",
      },
      {
        id: "valid-ep",
        name: "Valid Endpoints",
        target: "connection",
        ruleType: "valid-endpoints",
        severity: "error",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.isConnectionValid("c1")).toBe(true);
    expect(api.getConnectionSeverity("c1")).toBeNull();
  });

  test("result.valid is false only when errors exist (not warnings)", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([
      { id: "c1", from: "node-0", to: "node-1" },
      { id: "c2", from: "node-0", to: "node-1" }, // duplicate → warning
    ]);
    const rules: ValidationRule[] = [
      {
        id: "dup",
        name: "Duplicate",
        target: "connection",
        ruleType: "no-duplicate",
        severity: "warning",
      },
    ];

    const { api } = withSetup(() => useDataValidation(nodesRef, connsRef, { rules }));

    expect(api.validationResult.value.valid).toBe(true); // warnings don't make it invalid
    expect(api.validationResult.value.warningCount).toBe(2);
  });
});
