import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";
import { useForceLayout } from "../src/components/data-display/flow-chart/use-force-layout";
import { useCircularLayout } from "../src/components/data-display/flow-chart/use-circular-layout";
import { useJsonSerializer } from "../src/components/data-display/flow-chart/use-json-serializer";

function makeNodes(): FlowNode[] {
  return [
    { id: "n1", type: "rect", x: 0, y: 0, width: 120, height: 60, label: "A" },
    { id: "n2", type: "rect", x: 300, y: 0, width: 120, height: 60, label: "B" },
    { id: "n3", type: "rect", x: 150, y: 200, width: 120, height: 60, label: "C" },
  ];
}

function makeConnections(): FlowConnection[] {
  return [
    { id: "c1", from: "n1", to: "n2" },
    { id: "c2", from: "n2", to: "n3" },
  ];
}

describe("S-6: flow-chart composables behavior tests", () => {
  describe("useForceLayout", () => {
    test("runForceLayout returns nodes with valid coordinates (no NaN)", () => {
      const nodesRef = ref(makeNodes());
      const connsRef = ref(makeConnections());
      const { runForceLayout } = useForceLayout(nodesRef, connsRef, {
        width: 800,
        height: 600,
        maxIterations: 50, // fewer iterations for faster test
      });

      const result = runForceLayout();

      expect(result.length).toBe(3);
      for (const node of result) {
        expect(Number.isNaN(node.x)).toBe(false);
        expect(Number.isNaN(node.y)).toBe(false);
        expect(node.x).toBeGreaterThanOrEqual(0);
        expect(node.y).toBeGreaterThanOrEqual(0);
        expect(node.x).toBeLessThanOrEqual(800);
        expect(node.y).toBeLessThanOrEqual(600);
      }
    });

    test("runForceLayout handles empty nodes gracefully", () => {
      const nodesRef = ref<FlowNode[]>([]);
      const connsRef = ref<FlowConnection[]>([]);
      const { runForceLayout } = useForceLayout(nodesRef, connsRef);

      const result = runForceLayout();
      expect(result).toEqual([]);
    });
  });

  describe("useCircularLayout", () => {
    test("runCircularLayout arranges nodes in a circular pattern", () => {
      const nodesRef = ref(makeNodes());
      const connsRef = ref(makeConnections());
      const { runCircularLayout } = useCircularLayout(nodesRef, connsRef, {
        radius: 200,
      });

      const result = runCircularLayout();

      expect(result.length).toBe(3);
      for (const node of result) {
        expect(Number.isNaN(node.x)).toBe(false);
        expect(Number.isNaN(node.y)).toBe(false);
        // Nodes should be positioned within reasonable bounds
        expect(Math.abs(node.x)).toBeLessThan(1000);
        expect(Math.abs(node.y)).toBeLessThan(1000);
      }
    });

    test("runCircularLayout handles single node", () => {
      const nodesRef = ref<FlowNode[]>([
        { id: "solo", type: "rect", x: 0, y: 0, width: 100, height: 50 },
      ]);
      const connsRef = ref<FlowConnection[]>([]);
      const { runCircularLayout } = useCircularLayout(nodesRef, connsRef);

      const result = runCircularLayout();
      expect(result.length).toBe(1);
      expect(Number.isNaN(result[0]!.x)).toBe(false);
      expect(Number.isNaN(result[0]!.y)).toBe(false);
    });
  });

  describe("useJsonSerializer", () => {
    test("serialize and deserialize round-trip preserves data", () => {
      const nodesRef = ref(makeNodes());
      const connsRef = ref(makeConnections());
      const { serialize, deserialize } = useJsonSerializer(nodesRef, connsRef);

      const serialized = serialize({
        meta: { name: "test-flow" },
      });

      expect(serialized.version).toBeGreaterThan(0);
      expect(serialized.nodes.length).toBe(3);
      expect(serialized.connections.length).toBe(2);
      expect(serialized.meta?.name).toBe("test-flow");

      // Deserialize and verify
      const jsonStr = JSON.stringify(serialized);
      const parsed = JSON.parse(jsonStr);
      const deserialized = deserialize(parsed);

      expect(deserialized.success).toBe(true);
      expect(deserialized.data?.nodes.length).toBe(3);
      expect(deserialized.data?.connections.length).toBe(2);
      expect(deserialized.data?.nodes[0]?.id).toBe("n1");
      expect(deserialized.data?.connections[0]?.from).toBe("n1");
    });

    test("deserialize handles invalid JSON gracefully", () => {
      const nodesRef = ref<FlowNode[]>([]);
      const connsRef = ref<FlowConnection[]>([]);
      const { deserialize } = useJsonSerializer(nodesRef, connsRef);

      const result = deserialize(null as any);
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    test("deserialize handles missing version field", () => {
      const nodesRef = ref<FlowNode[]>([]);
      const connsRef = ref<FlowConnection[]>([]);
      const { deserialize } = useJsonSerializer(nodesRef, connsRef);

      const result = deserialize({ nodes: [], connections: [] });
      // Should still succeed with migration or default version
      expect(result.success).toBe(true);
    });
  });
});
