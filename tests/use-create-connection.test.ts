/**
 * use-create-connection 测试 — 连接创建状态机、边缘点计算与临时路径。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";
import { useCreateConnection } from "../src/components/data-display/flow-chart/use-create-connection";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

function makeHarness(options?: Parameters<typeof useCreateConnection>[2]) {
  const nodes = ref<FlowNode[]>([
    { id: "a", label: "A", type: "rect", x: 100, y: 100 },
    { id: "b", label: "B", type: "rect", x: 400, y: 100 },
  ]);
  const connections = ref<FlowConnection[]>([]);
  const onConnectionCreate = vi.fn();
  const api = useCreateConnection(nodes, connections, options ?? { onConnectionCreate });
  return { nodes, connections, onConnectionCreate, api };
}

describe("useCreateConnection", () => {
  test("enabled defaults to true and can be disabled", () => {
    const h1 = makeHarness();
    h1.api.startCreate("a", 0, 0);
    expect(h1.api.state.value.active).toBe(true);

    const h2 = makeHarness({ enabled: false });
    h2.api.startCreate("a", 0, 0);
    expect(h2.api.state.value.active).toBe(false);
  });

  test("startCreate sets from state and mirrors current position", () => {
    const h = makeHarness();
    h.api.startCreate("a", 10, 20);
    expect(h.api.state.value).toMatchObject({
      active: true,
      fromNodeId: "a",
      fromX: 10,
      fromY: 20,
      currentX: 10,
      currentY: 20,
    });
  });

  test("getClosestEdgePoint picks horizontal or vertical edge", () => {
    const h = makeHarness();
    const node = h.nodes.value[0]!; // (100,100) 120x60 → center (160,130)
    expect(h.api.getClosestEdgePoint(node, 300, 130)).toEqual({ x: 220, y: 130 });
    expect(h.api.getClosestEdgePoint(node, 160, 50)).toEqual({ x: 160, y: 100 });
  });

  test("getNodeCenter delegates to shared util", () => {
    const h = makeHarness();
    expect(h.api.getNodeCenter(h.nodes.value[0]!)).toEqual({ x: 160, y: 130 });
  });

  test("updateCreatePosition requires an active state", () => {
    const h = makeHarness();
    h.api.updateCreatePosition(50, 60);
    expect(h.api.state.value.currentX).toBe(0);

    h.api.startCreate("a", 0, 0);
    h.api.updateCreatePosition(50, 60);
    expect(h.api.state.value.currentX).toBe(50);
    expect(h.api.state.value.currentY).toBe(60);
  });

  test("completeCreate guards against invalid targets", () => {
    const h = makeHarness();
    h.api.startCreate("a", 0, 0);

    expect(h.api.completeCreate(null)).toBeNull();
    expect(h.api.state.value.active).toBe(false);

    h.api.startCreate("a", 0, 0);
    expect(h.api.completeCreate("a")).toBeNull();
  });

  test("completeCreate rejects duplicates and reverse duplicates", () => {
    const h = makeHarness();
    h.connections.value = [{ id: "c1", from: "a", to: "b" }];

    h.api.startCreate("a", 0, 0);
    expect(h.api.completeCreate("b")).toBeNull();

    h.api.startCreate("b", 0, 0);
    expect(h.api.completeCreate("a")).toBeNull();
  });

  test("completeCreate without active state returns null", () => {
    const h = makeHarness();
    expect(h.api.completeCreate("b")).toBeNull();
    expect(h.onConnectionCreate).not.toHaveBeenCalled();
  });

  test("completeCreate creates a connection and notifies", () => {
    const h = makeHarness();
    h.api.startCreate("a", 0, 0);
    const created = h.api.completeCreate("b");
    expect(created).not.toBeNull();
    expect(created!.from).toBe("a");
    expect(created!.to).toBe("b");
    expect(created!.id).toMatch(/^conn-a-b-\d+$/);
    expect(h.onConnectionCreate).toHaveBeenCalledWith("a", "b");
    expect(h.api.state.value.active).toBe(false);
  });

  test("cancelCreate resets the state", () => {
    const h = makeHarness();
    h.api.startCreate("a", 5, 5);
    h.api.cancelCreate();
    expect(h.api.state.value).toEqual({
      active: false,
      fromNodeId: null,
      fromX: 0,
      fromY: 0,
      currentX: 0,
      currentY: 0,
    });
  });

  test("tempConnectionPath renders a bezier while dragging", () => {
    const h = makeHarness();
    expect(h.api.tempConnectionPath.value).toBe("");

    h.api.startCreate("a", 0, 0);
    h.api.updateCreatePosition(300, 200);
    expect(h.api.tempConnectionPath.value).toMatch(/^M 160 160 C /);

    h.api.cancelCreate();
    h.api.startCreate("ghost", 0, 0);
    expect(h.api.tempConnectionPath.value).toBe("");
  });
});
