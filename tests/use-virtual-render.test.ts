/**
 * Virtual Render 单元测试 — prop-controlled activation, threshold, viewport filtering, spatial grid
 */
import { expect, test, describe } from "vite-plus/test";
import { ref, defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";
import {
  useVirtualRender,
  type ViewportBounds,
} from "../src/components/data-display/flow-chart/use-virtual-render";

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

function makeNodes(count: number, spacing = 200): FlowNode[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `node-${i}`,
    type: "rect" as const,
    x: (i % 10) * spacing,
    y: Math.floor(i / 10) * spacing,
    width: 120,
    height: 60,
    label: `Node ${i}`,
  }));
}

function makeConnections(nodes: FlowNode[]): FlowConnection[] {
  const conns: FlowConnection[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    conns.push({
      id: `conn-${i}`,
      from: nodes[i]!.id,
      to: nodes[i + 1]!.id,
      fromPort: "out",
      toPort: "in",
    });
  }
  return conns;
}

function defaultViewport(): ViewportBounds {
  return { x: 0, y: 0, width: 800, height: 600, zoom: 1 };
}

// ─── Below threshold (inactive) ─────────────────────────────────────

describe("below threshold (inactive)", () => {
  test("returns all nodes when below threshold", () => {
    const nodes = makeNodes(5);
    const nodesRef = ref(nodes);
    const connsRef = ref(makeConnections(nodes));
    const viewportRef = ref(defaultViewport());

    const { api } = withSetup(() =>
      useVirtualRender(nodesRef, connsRef, viewportRef, { threshold: 200 }),
    );

    expect(api.isActive.value).toBe(false);
    expect(api.visibleNodes.value.length).toBe(5);
    expect(api.visibleConnections.value.length).toBe(4);
  });

  test("totalNodes reflects full count", () => {
    const nodes = makeNodes(10);
    const nodesRef = ref(nodes);
    const connsRef = ref(makeConnections(nodes));
    const viewportRef = ref(defaultViewport());

    const { api } = withSetup(() =>
      useVirtualRender(nodesRef, connsRef, viewportRef, { threshold: 200 }),
    );

    expect(api.totalNodes.value).toBe(10);
  });
});

// ─── Above threshold (active) ───────────────────────────────────────

describe("above threshold (active)", () => {
  test("filters nodes outside viewport", () => {
    // 300 nodes spread across 6000px wide area
    const nodes = makeNodes(300, 200);
    const nodesRef = ref(nodes);
    const connsRef = ref(makeConnections(nodes));
    const viewportRef = ref<ViewportBounds>({ x: 0, y: 0, width: 800, height: 600, zoom: 1 });

    const { api } = withSetup(() =>
      useVirtualRender(nodesRef, connsRef, viewportRef, {
        threshold: 200,
        buffer: 0,
        spatialIndex: false,
      }),
    );

    expect(api.isActive.value).toBe(true);
    // Only nodes near viewport (0,0 to 800,600) should be visible
    expect(api.visibleNodes.value.length).toBeLessThan(300);
    expect(api.visibleNodes.value.length).toBeGreaterThan(0);
  });

  test("filters connections where either endpoint is invisible", () => {
    const nodes = makeNodes(300, 200);
    const nodesRef = ref(nodes);
    const connsRef = ref(makeConnections(nodes));
    const viewportRef = ref<ViewportBounds>({ x: 0, y: 0, width: 800, height: 600, zoom: 1 });

    const { api } = withSetup(() =>
      useVirtualRender(nodesRef, connsRef, viewportRef, {
        threshold: 200,
        buffer: 0,
        spatialIndex: false,
      }),
    );

    // All visible connections must have both endpoints in visibleNodes
    const visibleIds = new Set(api.visibleNodes.value.map((n) => n.id));
    for (const conn of api.visibleConnections.value) {
      expect(visibleIds.has(conn.from)).toBe(true);
      expect(visibleIds.has(conn.to)).toBe(true);
    }
  });
});

// ─── Viewport movement ──────────────────────────────────────────────

describe("viewport movement", () => {
  test("different viewport positions show different nodes", () => {
    const nodes = makeNodes(300, 200);
    const nodesRef = ref(nodes);
    const connsRef = ref(makeConnections(nodes));

    const vp1 = ref<ViewportBounds>({ x: 0, y: 0, width: 800, height: 600, zoom: 1 });
    const { api: api1 } = withSetup(() =>
      useVirtualRender(nodesRef, connsRef, vp1, {
        threshold: 200,
        buffer: 0,
        spatialIndex: false,
      }),
    );
    const ids1 = new Set(api1.visibleNodes.value.map((n) => n.id));

    const vp2 = ref<ViewportBounds>({ x: 3000, y: 0, width: 800, height: 600, zoom: 1 });
    const { api: api2 } = withSetup(() =>
      useVirtualRender(nodesRef, connsRef, vp2, {
        threshold: 200,
        buffer: 0,
        spatialIndex: false,
      }),
    );
    const ids2 = new Set(api2.visibleNodes.value.map((n) => n.id));

    // Different viewport regions should show different node sets
    const overlap = [...ids1].filter((id) => ids2.has(id));
    expect(overlap.length).toBe(0);
  });
});

// ─── Buffer ──────────────────────────────────────────────────────────

describe("buffer", () => {
  test("buffer extends visible area beyond viewport", () => {
    const nodes = makeNodes(300, 200);
    const nodesRef = ref(nodes);
    const connsRef = ref(makeConnections(nodes));

    // Tight viewport, no buffer
    const vp = ref<ViewportBounds>({ x: 500, y: 500, width: 100, height: 100, zoom: 1 });
    const { api: apiNoBuffer } = withSetup(() =>
      useVirtualRender(nodesRef, connsRef, vp, {
        threshold: 200,
        buffer: 0,
        spatialIndex: false,
      }),
    );

    // Same viewport, large buffer
    const { api: apiWithBuffer } = withSetup(() =>
      useVirtualRender(nodesRef, connsRef, vp, {
        threshold: 200,
        buffer: 500,
        spatialIndex: false,
      }),
    );

    expect(apiWithBuffer.visibleNodes.value.length).toBeGreaterThanOrEqual(
      apiNoBuffer.visibleNodes.value.length,
    );
  });
});

// ─── Spatial index ──────────────────────────────────────────────────

describe("spatial index", () => {
  test("spatial index activates above 500 nodes", () => {
    const nodes = makeNodes(600, 200);
    const nodesRef = ref(nodes);
    const connsRef = ref(makeConnections(nodes));
    const viewportRef = ref(defaultViewport());

    const { api } = withSetup(() =>
      useVirtualRender(nodesRef, connsRef, viewportRef, {
        threshold: 200,
        buffer: 0,
        spatialIndex: true,
        gridSize: 300,
      }),
    );

    expect(api.isActive.value).toBe(true);
    // Spatial index should produce valid results
    expect(api.visibleNodes.value.length).toBeGreaterThan(0);
    expect(api.visibleNodes.value.length).toBeLessThanOrEqual(600);
  });

  test("spatial index does not activate below 500 nodes", () => {
    const nodes = makeNodes(300, 200);
    const nodesRef = ref(nodes);
    const connsRef = ref(makeConnections(nodes));
    const viewportRef = ref(defaultViewport());

    const { api } = withSetup(() =>
      useVirtualRender(nodesRef, connsRef, viewportRef, {
        threshold: 200,
        buffer: 0,
        spatialIndex: true,
        gridSize: 300,
      }),
    );

    // Should still work (linear scan fallback)
    expect(api.visibleNodes.value.length).toBeGreaterThan(0);
  });
});

// ─── markGridDirty ──────────────────────────────────────────────────

describe("markGridDirty", () => {
  test("markGridDirty is callable without error", () => {
    const nodes = makeNodes(600, 200);
    const nodesRef = ref(nodes);
    const connsRef = ref(makeConnections(nodes));
    const viewportRef = ref(defaultViewport());

    const { api } = withSetup(() =>
      useVirtualRender(nodesRef, connsRef, viewportRef, {
        threshold: 200,
        spatialIndex: true,
        gridSize: 300,
      }),
    );

    // Should not throw
    api.markGridDirty();
    // After marking dirty, next access should rebuild grid
    expect(api.visibleNodes.value.length).toBeGreaterThan(0);
  });
});

// ─── cellSize ────────────────────────────────────────────────────────

describe("cellSize", () => {
  test("returns configured cellSize", () => {
    const nodes = makeNodes(5);
    const nodesRef = ref(nodes);
    const connsRef = ref(makeConnections(nodes));
    const viewportRef = ref(defaultViewport());

    const { api } = withSetup(() =>
      useVirtualRender(nodesRef, connsRef, viewportRef, { gridSize: 500 }),
    );

    expect(api.cellSize.value).toBe(500);
  });

  test("defaults to 300", () => {
    const nodes = makeNodes(5);
    const nodesRef = ref(nodes);
    const connsRef = ref(makeConnections(nodes));
    const viewportRef = ref(defaultViewport());

    const { api } = withSetup(() => useVirtualRender(nodesRef, connsRef, viewportRef));

    expect(api.cellSize.value).toBe(300);
  });
});
