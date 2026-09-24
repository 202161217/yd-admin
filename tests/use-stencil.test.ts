/**
 * use-stencil 测试 — 模板拖拽、坐标转换、节点创建与取消。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";
import { useStencil } from "../src/components/data-display/flow-chart/use-stencil";
import type { FlowNode, StencilNode } from "../src/components/data-display/flow-chart/types";

const TEMPLATE: StencilNode = {
  id: "rect",
  label: "Rectangle",
  type: "rect",
  width: 120,
  height: 60,
};

function fakeSvg(): SVGSVGElement {
  const pt: { x: number; y: number; matrixTransform: () => { x: number; y: number } } = {
    x: 0,
    y: 0,
    matrixTransform: () => ({ x: pt.x + 5, y: pt.y + 10 }),
  };
  return {
    createSVGPoint: () => pt,
    getScreenCTM: () => ({ inverse: () => ({}) }),
  } as unknown as SVGSVGElement;
}

function mouse(clientX: number, clientY: number): MouseEvent {
  return { clientX, clientY, preventDefault: vi.fn() } as unknown as MouseEvent;
}

describe("useStencil", () => {
  test("isDragging reflects drag state", () => {
    const nodes = ref<FlowNode[]>([]);
    const api = useStencil(nodes);
    expect(api.isDragging.value).toBe(false);

    api.handleDragStart(TEMPLATE, mouse(0, 0));
    expect(api.isDragging.value).toBe(true);
    expect(api.state.value.draggingTemplate).toEqual(TEMPLATE);

    api.cancelDrag();
    expect(api.isDragging.value).toBe(false);
  });

  test("drag move converts client coords to svg coords", () => {
    const nodes = ref<FlowNode[]>([]);
    const api = useStencil(nodes);
    api.handleDragStart(TEMPLATE, mouse(0, 0));

    api.handleDragMove(mouse(100, 50), fakeSvg());
    expect(api.state.value.dropX).toBe(105);
    expect(api.state.value.dropY).toBe(60);
  });

  test("drag move falls back to client coords without svg", () => {
    const nodes = ref<FlowNode[]>([]);
    const api = useStencil(nodes);
    api.handleDragStart(TEMPLATE, mouse(0, 0));

    api.handleDragMove(mouse(100, 50));
    expect(api.state.value.dropX).toBe(100);
    expect(api.state.value.dropY).toBe(50);
  });

  test("drag move supports touch events and ignores when inactive", () => {
    const nodes = ref<FlowNode[]>([]);
    const api = useStencil(nodes);
    api.handleDragMove({ touches: [{ clientX: 7, clientY: 8 }] } as unknown as TouchEvent);
    expect(api.state.value.dropX).toBe(0);

    api.handleDragStart(TEMPLATE, mouse(0, 0));
    api.handleDragMove({ touches: [{ clientX: 7, clientY: 8 }] } as unknown as TouchEvent);
    expect(api.state.value.dropX).toBe(7);
    expect(api.state.value.dropY).toBe(8);
  });

  test("drag end creates a node and pushes it to the list", () => {
    const nodes = ref<FlowNode[]>([]);
    const api = useStencil(nodes);
    api.handleDragStart(TEMPLATE, mouse(0, 0));
    api.handleDragMove(mouse(120, 80), fakeSvg());

    const created = api.handleDragEnd();
    expect(created).not.toBeNull();
    expect(created!.label).toBe("Rectangle");
    expect(created!.x).toBe(125);
    expect(created!.y).toBe(90);
    expect(created!.width).toBe(120);
    expect(nodes.value).toHaveLength(1);
    expect(nodes.value[0]!.id).toMatch(/^rect_\d+_\d+$/);
    expect(api.isDragging.value).toBe(false);
  });

  test("drag end uses custom idGenerator", () => {
    const nodes = ref<FlowNode[]>([]);
    const api = useStencil(nodes, { idGenerator: (t) => `${t.id}-custom` });
    api.handleDragStart(TEMPLATE, mouse(0, 0));
    api.handleDragEnd();
    expect(nodes.value[0]!.id).toBe("rect-custom");
  });

  test("onNodeCreate can replace or cancel the node", () => {
    const nodes = ref<FlowNode[]>([]);
    const replaced: FlowNode = { id: "replaced", label: "R", type: "rect", x: 1, y: 2 };
    const api1 = useStencil(nodes, { onNodeCreate: () => replaced });
    api1.handleDragStart(TEMPLATE, mouse(0, 0));
    api1.handleDragEnd();
    expect(nodes.value).toEqual([replaced]);

    const api2 = useStencil(nodes, { onNodeCreate: () => null });
    api2.handleDragStart(TEMPLATE, mouse(0, 0));
    expect(api2.handleDragEnd()).toBeNull();
    expect(nodes.value).toHaveLength(1);
  });

  test("drag end without active drag cancels and returns null", () => {
    const nodes = ref<FlowNode[]>([]);
    const api = useStencil(nodes);
    expect(api.handleDragEnd()).toBeNull();
    expect(nodes.value).toHaveLength(0);
  });
});
