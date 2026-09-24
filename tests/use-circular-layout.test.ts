/**
 * Circular Layout 单元测试 — multi-root non-overlap, ring radius, single-node, single-level
 */
import { expect, test, describe } from "vite-plus/test";
import { ref, defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";
import { useCircularLayout } from "../src/components/data-display/flow-chart/use-circular-layout";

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

function node(id: string, x = 0, y = 0): FlowNode {
  return { id, type: "rect", x, y, width: 120, height: 60, label: id };
}

function conn(from: string, to: string): FlowConnection {
  return { id: `conn-${from}-${to}`, from, to, fromPort: "out", toPort: "in" };
}

// ─── Empty graph ─────────────────────────────────────────────────────

describe("empty graph", () => {
  test("returns empty array for no nodes", () => {
    const nodesRef = ref<FlowNode[]>([]);
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useCircularLayout(nodesRef, connsRef));
    const result = api.runCircularLayout();

    expect(result).toEqual([]);
    expect(api.positionedNodes.value).toEqual([]);
  });
});

// ─── Single node ─────────────────────────────────────────────────────

describe("single node", () => {
  test("single root node is placed at center", () => {
    const nodesRef = ref([node("a")]);
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useCircularLayout(nodesRef, connsRef));
    const result = api.runCircularLayout();

    expect(result.length).toBe(1);
    // Single root (numRings=1) → r=0 → centered at (400, 300)
    expect(result[0]!.x).toBeCloseTo(400 - 60, 0); // centerX - width/2
    expect(result[0]!.y).toBeCloseTo(300 - 30, 0); // centerY - height/2
  });
});

// ─── Linear chain (single level group) ──────────────────────────────

describe("linear chain", () => {
  test("3-node chain places all nodes on concentric rings", () => {
    const nodesRef = ref([node("a"), node("b"), node("c")]);
    const connsRef = ref([conn("a", "b"), conn("b", "c")]);

    const { api } = withSetup(() => useCircularLayout(nodesRef, connsRef));
    const result = api.runCircularLayout();

    expect(result.length).toBe(3);

    // Check all nodes have non-NaN positions
    for (const n of result) {
      expect(Number.isNaN(n.x)).toBe(false);
      expect(Number.isNaN(n.y)).toBe(false);
    }
  });
});

// ─── Multi-root non-overlap ─────────────────────────────────────────

describe("multi-root non-overlap", () => {
  test("multiple root nodes do not overlap at center", () => {
    // Two disconnected roots: a and b, both with inDegree=0
    const nodesRef = ref([node("a"), node("b"), node("c"), node("d")]);
    const connsRef = ref([conn("a", "c"), conn("b", "d")]);

    const { api } = withSetup(() => useCircularLayout(nodesRef, connsRef));
    const result = api.runCircularLayout();

    expect(result.length).toBe(4);

    // Get center positions of root nodes (level 0)
    const rootA = result.find((n) => n.id === "a")!;
    const rootB = result.find((n) => n.id === "b")!;

    const centerAx = rootA.x + 60; // width/2
    const centerAy = rootA.y + 30; // height/2
    const centerBx = rootB.x + 60;
    const centerBy = rootB.y + 30;

    // Distance between roots should be > 0 (not overlapping)
    const dist = Math.sqrt((centerAx - centerBx) ** 2 + (centerAy - centerBy) ** 2);
    expect(dist).toBeGreaterThan(0);
  });

  test("three root nodes are all at different positions", () => {
    const nodesRef = ref([node("a"), node("b"), node("c")]);
    const connsRef = ref<FlowConnection[]>([]); // no edges → 3 roots

    const { api } = withSetup(() => useCircularLayout(nodesRef, connsRef));
    const result = api.runCircularLayout();

    expect(result.length).toBe(3);

    // All 3 should have distinct center positions
    const centers = result.map((n) => `${n.x + 60},${n.y + 30}`);
    const unique = new Set(centers);
    expect(unique.size).toBe(3);
  });
});

// ─── Ring radius computation ─────────────────────────────────────────

describe("ring radius", () => {
  test("level 1 nodes are farther from center than level 0", () => {
    const nodesRef = ref([node("a"), node("b"), node("c")]);
    const connsRef = ref([conn("a", "b"), conn("a", "c")]);

    const { api } = withSetup(() => useCircularLayout(nodesRef, connsRef));
    const result = api.runCircularLayout();

    const rootA = result.find((n) => n.id === "a")!;
    const childB = result.find((n) => n.id === "b")!;

    const distA = Math.sqrt((rootA.x + 60 - 400) ** 2 + (rootA.y + 30 - 300) ** 2);
    const distB = Math.sqrt((childB.x + 60 - 400) ** 2 + (childB.y + 30 - 300) ** 2);

    // Child (level 1) should be at same or greater radius than root (level 0)
    expect(distB).toBeGreaterThanOrEqual(distA);
  });

  test("custom radius config is respected", () => {
    const nodesRef = ref([node("a"), node("b"), node("c")]);
    const connsRef = ref([conn("a", "b"), conn("a", "c")]);

    const { api } = withSetup(() => useCircularLayout(nodesRef, connsRef, { radius: 200 }));
    const result = api.runCircularLayout();

    const childB = result.find((n) => n.id === "b")!;
    const dist = Math.sqrt((childB.x + 60 - 400) ** 2 + (childB.y + 30 - 300) ** 2);

    // With radius=200, level 1 node should be ~200px from center
    expect(dist).toBeGreaterThan(100);
    expect(dist).toBeLessThan(400);
  });
});

// ─── Cycle handling ──────────────────────────────────────────────────

describe("cycle handling", () => {
  test("handles circular connections without crashing", () => {
    const nodesRef = ref([node("a"), node("b"), node("c")]);
    const connsRef = ref([conn("a", "b"), conn("b", "c"), conn("c", "a")]);

    const { api } = withSetup(() => useCircularLayout(nodesRef, connsRef));
    const result = api.runCircularLayout();

    expect(result.length).toBe(3);
    // All positions should be valid numbers
    for (const n of result) {
      expect(Number.isNaN(n.x)).toBe(false);
      expect(Number.isNaN(n.y)).toBe(false);
    }
  });
});

// ─── applyLayout ─────────────────────────────────────────────────────

describe("applyLayout", () => {
  test("applyLayout updates the nodes ref", () => {
    const nodesRef = ref([node("a", 0, 0), node("b", 0, 0)]);
    const connsRef = ref([conn("a", "b")]);

    const { api } = withSetup(() => useCircularLayout(nodesRef, connsRef));
    api.applyLayout();

    // After applyLayout, nodes should have new positions (not 0,0)
    const a = nodesRef.value.find((n) => n.id === "a")!;
    const b = nodesRef.value.find((n) => n.id === "b")!;

    // At least one node should have moved from origin
    const moved = a.x !== 0 || a.y !== 0 || b.x !== 0 || b.y !== 0;
    expect(moved).toBe(true);
  });
});

// ─── Start angle ─────────────────────────────────────────────────────

describe("start angle", () => {
  test("custom start angle rotates positions", () => {
    const nodesRef = ref([node("a"), node("b"), node("c")]);
    const connsRef = ref<FlowConnection[]>([]);

    const { api: api1 } = withSetup(() => useCircularLayout(nodesRef, connsRef, { startAngle: 0 }));
    const result1 = api1.runCircularLayout();

    const { api: api2 } = withSetup(() =>
      useCircularLayout(nodesRef, connsRef, { startAngle: Math.PI }),
    );
    const result2 = api2.runCircularLayout();

    // Different start angles should produce different positions
    const pos1 = result1.map((n) => `${n.x},${n.y}`).join("|");
    const pos2 = result2.map((n) => `${n.x},${n.y}`).join("|");
    expect(pos1).not.toBe(pos2);
  });
});
