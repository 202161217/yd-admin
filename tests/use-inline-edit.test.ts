/**
 * use-inline-edit 测试 — 节点/连线重命名、输入聚焦、确认与快捷键。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref, nextTick } from "vue";
import { useInlineEdit } from "../src/components/data-display/flow-chart/use-inline-edit";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

function fakeSvg(): SVGSVGElement {
  const pt: { x: number; y: number; matrixTransform: () => { x: number; y: number } } = {
    x: 0,
    y: 0,
    matrixTransform: () => ({ x: pt.x * 2, y: pt.y * 2 }),
  };
  return {
    createSVGPoint: () => pt,
    getScreenCTM: () => ({}),
  } as unknown as SVGSVGElement;
}

function makeHarness() {
  const nodes = ref<FlowNode[]>([{ id: "n1", label: "Old Label", type: "rect", x: 10, y: 20 }]);
  const connections = ref<FlowConnection[]>([
    { id: "c1", from: "n1", to: "n1", label: "Old Conn" },
  ]);
  const onConfirm = vi.fn();
  const api = useInlineEdit(nodes, connections, { onConfirm });
  return { nodes, connections, onConfirm, api };
}

describe("useInlineEdit", () => {
  test("startEditNode sets node editing state", () => {
    const h = makeHarness();
    h.api.startEditNode(h.nodes.value[0]!);
    expect(h.api.editState.value).toMatchObject({
      active: true,
      targetType: "node",
      targetId: "n1",
      value: "Old Label",
      x: 10,
      y: 20,
      width: 120,
    });
  });

  test("startEditNode converts to screen coords with svg", () => {
    const h = makeHarness();
    h.api.startEditNode(h.nodes.value[0]!, fakeSvg());
    expect(h.api.editState.value.x).toBe(20);
    expect(h.api.editState.value.y).toBe(40);
  });

  test("startEditNode ignores falsy node", () => {
    const h = makeHarness();
    h.api.startEditNode(null as unknown as FlowNode);
    expect(h.api.editState.value.active).toBe(false);
  });

  test("startEditConnection sets connection editing state", () => {
    const h = makeHarness();
    h.api.startEditConnection(h.connections.value[0]!, 200, 100);
    expect(h.api.editState.value).toMatchObject({
      active: true,
      targetType: "connection",
      targetId: "c1",
      value: "Old Conn",
      x: 140,
      y: 86,
      width: 120,
    });
  });

  test("startEditConnection with svg converts position before offset", () => {
    const h = makeHarness();
    h.api.startEditConnection(h.connections.value[0]!, 200, 100, fakeSvg());
    expect(h.api.editState.value.x).toBe(340);
    expect(h.api.editState.value.y).toBe(186);
  });

  test("startEditNode/startEditConnection apply pan+zoom (R9)", () => {
    const nodes = ref<FlowNode[]>([{ id: "n1", label: "L", type: "rect", x: 10, y: 20 }]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "n1", to: "n1", label: "C" }]);
    const api = useInlineEdit(nodes, connections, {
      worldTransform: { panX: 50, panY: 20, zoom: 2 },
    });

    // 世界 (10,20) → 根空间 (70,60) → 视口 (140,120)；宽度随 zoom 放大
    api.startEditNode(nodes.value[0]!, fakeSvg());
    expect(api.editState.value).toMatchObject({ x: 140, y: 120, width: 480 });

    // 世界 (200,100) → 根空间 (450,220) → 视口 (900,440)，再减去浮层居中偏移
    api.startEditConnection(connections.value[0]!, 200, 100, fakeSvg());
    expect(api.editState.value).toMatchObject({ x: 840, y: 426 });
  });

  test("confirmEdit calls onConfirm with changed value then cancels", () => {
    const h = makeHarness();
    h.api.startEditNode(h.nodes.value[0]!);
    h.api.editState.value.value = "  New Label  ";
    h.api.confirmEdit();
    expect(h.onConfirm).toHaveBeenCalledWith("node", "n1", "New Label");
    expect(h.api.editState.value.active).toBe(false);
  });

  test("confirmEdit skips onConfirm for unchanged or empty value", () => {
    const h = makeHarness();
    h.api.startEditNode(h.nodes.value[0]!);
    h.api.confirmEdit();
    expect(h.onConfirm).not.toHaveBeenCalled();
    expect(h.api.editState.value.active).toBe(false);

    h.api.startEditConnection(h.connections.value[0]!, 0, 0);
    h.api.editState.value.value = "   ";
    h.api.confirmEdit();
    expect(h.onConfirm).not.toHaveBeenCalled();
  });

  test("confirmEdit resolves original label from connections", () => {
    const h = makeHarness();
    h.api.startEditConnection(h.connections.value[0]!, 0, 0);
    h.api.editState.value.value = "Renamed";
    h.api.confirmEdit();
    expect(h.onConfirm).toHaveBeenCalledWith("connection", "c1", "Renamed");
  });

  test("confirmEdit without active edit is a no-op", () => {
    const h = makeHarness();
    h.api.confirmEdit();
    expect(h.onConfirm).not.toHaveBeenCalled();
  });

  test("focusInput focuses the overlay input", async () => {
    const input = document.createElement("input");
    input.className = "yd-flow-chart__inline-input";
    document.body.appendChild(input);
    const h = makeHarness();
    h.api.startEditNode(h.nodes.value[0]!);
    await nextTick();
    expect(document.activeElement).toBe(input);
    document.body.removeChild(input);
  });

  test("handleKeydown Enter confirms and Escape cancels", () => {
    const h = makeHarness();
    h.api.startEditNode(h.nodes.value[0]!);
    h.api.editState.value.value = "Changed";
    const enter = { key: "Enter", preventDefault: vi.fn() } as unknown as KeyboardEvent;
    h.api.handleKeydown(enter);
    expect((enter as any).preventDefault).toHaveBeenCalled();
    expect(h.onConfirm).toHaveBeenCalledWith("node", "n1", "Changed");
    expect(h.api.editState.value.active).toBe(false);

    h.api.startEditNode(h.nodes.value[0]!);
    const esc = { key: "Escape", preventDefault: vi.fn() } as unknown as KeyboardEvent;
    h.api.handleKeydown(esc);
    expect(h.api.editState.value.active).toBe(false);
  });

  test("handleKeydown ignores keys when inactive", () => {
    const h = makeHarness();
    const enter = { key: "Enter", preventDefault: vi.fn() } as unknown as KeyboardEvent;
    h.api.handleKeydown(enter);
    expect((enter as any).preventDefault).not.toHaveBeenCalled();
    expect(h.onConfirm).not.toHaveBeenCalled();
  });
});
