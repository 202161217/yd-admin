/**
 * use-canvas-events 测试 — 滚轮缩放、平移、橡皮筋框选、双击复位与触摸手势。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";
import {
  useCanvasEvents,
  type CanvasEventsOptions,
} from "../src/components/data-display/flow-chart/use-canvas-events";
import type { FlowNode } from "../src/components/data-display/flow-chart/types";

function fakeSvg(withCtm = true): SVGSVGElement {
  const ctm = withCtm ? { inverse: () => ({}) } : null;
  return {
    getScreenCTM: () => ctm,
    createSVGPoint: () => ({
      x: 0,
      y: 0,
      matrixTransform: () => ({ x: 123, y: 456 }),
    }),
    getBoundingClientRect: () => ({ left: 100, top: 50, width: 200, height: 200 }) as DOMRect,
  } as unknown as SVGSVGElement;
}

interface Harness {
  opts: CanvasEventsOptions;
  api: ReturnType<typeof useCanvasEvents>;
  svgRef: ReturnType<typeof ref<SVGSVGElement | null>>;
  zoom: ReturnType<typeof ref<number>>;
  panX: ReturnType<typeof ref<number>>;
  panY: ReturnType<typeof ref<number>>;
  isPanning: ReturnType<typeof ref<boolean>>;
  panStartX: ReturnType<typeof ref<number>>;
  panStartY: ReturnType<typeof ref<number>>;
  selectionBox: ReturnType<
    typeof ref<{ startX: number; startY: number; endX: number; endY: number } | null>
  >;
  isSelectionBoxActive: ReturnType<typeof ref<boolean>>;
  displayNodes: ReturnType<typeof ref<FlowNode[]>>;
  clearSelection: ReturnType<typeof vi.fn>;
  selectNodes: ReturnType<typeof vi.fn>;
}

function makeHarness(overrides: Partial<CanvasEventsOptions> = {}): Harness {
  const svgRef = ref<SVGSVGElement | null>(null);
  const zoom = ref(1);
  const panX = ref(0);
  const panY = ref(0);
  const isPanning = ref(false);
  const panStartX = ref(0);
  const panStartY = ref(0);
  const selectionBox = ref<{ startX: number; startY: number; endX: number; endY: number } | null>(
    null,
  );
  const isSelectionBoxActive = ref(false);
  const displayNodes = ref<FlowNode[]>([{ id: "n1", label: "N1", type: "rect", x: 100, y: 100 }]);
  const clearSelection = vi.fn();
  const selectNodes = vi.fn();

  const base: CanvasEventsOptions = {
    svgRef,
    zoom,
    panX,
    panY,
    isPanning,
    panStartX,
    panStartY,
    selectionBox,
    isSelectionBoxActive,
    displayNodes,
    readonly: false,
    editable: true,
    pannable: true,
    autoFit: false,
    zoomable: true,
    minZoom: 0.5,
    maxZoom: 3,
    clearSelection,
    selectNodes,
    updateConnectionPosition: vi.fn(),
    isConnectionActive: () => false,
  };
  const opts = { ...base, ...overrides };
  return {
    opts,
    api: useCanvasEvents(opts),
    svgRef,
    zoom,
    panX,
    panY,
    isPanning,
    panStartX,
    panStartY,
    selectionBox,
    isSelectionBoxActive,
    displayNodes,
    clearSelection,
    selectNodes,
  };
}

function canvasTarget(): HTMLElement {
  return document.createElement("div");
}

function nodeTarget(): HTMLElement {
  const el = document.createElement("div");
  el.setAttribute("data-node-id", "n1");
  return el;
}

function wheelEvent(overrides: Partial<WheelEvent> = {}): WheelEvent {
  const currentTarget = {
    getBoundingClientRect: () => ({ left: 100, top: 50 }),
  } as unknown as HTMLElement;
  return {
    currentTarget,
    clientX: 150,
    clientY: 90,
    deltaY: 100,
    preventDefault: vi.fn(),
    ...overrides,
  } as unknown as WheelEvent;
}

function mouseEvent(overrides: Partial<MouseEvent> = {}): MouseEvent {
  return {
    button: 0,
    target: canvasTarget(),
    clientX: 150,
    clientY: 90,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    ...overrides,
  } as MouseEvent;
}

function touchEvent(touches: Array<{ clientX: number; clientY: number }>): TouchEvent {
  return { touches, preventDefault: vi.fn() } as unknown as TouchEvent;
}

describe("useCanvasEvents — handleWheel", () => {
  test("zoomable=false and autoFit=true early-return", () => {
    const h1 = makeHarness({ zoomable: false });
    const e1 = wheelEvent();
    h1.api.handleWheel(e1);
    expect(h1.zoom.value).toBe(1);
    expect(e1.preventDefault).not.toHaveBeenCalled();

    const h2 = makeHarness({ autoFit: true });
    const e2 = wheelEvent();
    h2.api.handleWheel(e2);
    expect(h2.zoom.value).toBe(1);
    expect(e2.preventDefault).not.toHaveBeenCalled();
  });

  test("scroll down zooms out toward mouse position", () => {
    const h = makeHarness();
    const e = wheelEvent({ deltaY: 100 });
    h.api.handleWheel(e);
    const expected = 1 / 1.15;
    expect(h.zoom.value).toBeCloseTo(expected, 5);
    expect(h.panX.value).toBeCloseTo(50 - 50 * (expected / 1), 5);
    expect(h.panY.value).toBeCloseTo(40 - 40 * (expected / 1), 5);
    // 真正缩放了才吞掉页面滚动
    expect(e.preventDefault).toHaveBeenCalledTimes(1);
  });

  test("scroll up zooms in, clamped by min/max", () => {
    const h = makeHarness({ minZoom: 0.5, maxZoom: 3 });
    h.api.handleWheel(wheelEvent({ deltaY: -100 }));
    expect(h.zoom.value).toBeCloseTo(1.15, 5);

    const h2 = makeHarness({ maxZoom: 1.05 });
    for (let i = 0; i < 5; i++) h2.api.handleWheel(wheelEvent({ deltaY: -100 }));
    expect(h2.zoom.value).toBe(1.05);

    const h3 = makeHarness({ minZoom: 0.9 });
    for (let i = 0; i < 5; i++) h3.api.handleWheel(wheelEvent({ deltaY: 100 }));
    expect(h3.zoom.value).toBe(0.9);
  });
});

describe("useCanvasEvents — mouse down", () => {
  test("readonly returns early", () => {
    const h = makeHarness({ readonly: true });
    h.api.handleSvgMouseDown(mouseEvent());
    expect(h.isPanning.value).toBe(false);
    expect(h.selectionBox.value).toBeNull();
  });

  test("middle button starts panning", () => {
    const h = makeHarness();
    h.api.handleSvgMouseDown(mouseEvent({ button: 1, clientX: 200, clientY: 120 }));
    expect(h.isPanning.value).toBe(true);
    expect(h.panStartX.value).toBe(200);
    expect(h.panStartY.value).toBe(120);
  });

  test("right-click is ignored", () => {
    const h = makeHarness();
    h.api.handleSvgMouseDown(mouseEvent({ button: 2 }));
    expect(h.isPanning.value).toBe(false);
    expect(h.selectionBox.value).toBeNull();
  });

  test("clicking a node is ignored", () => {
    const h = makeHarness();
    h.api.handleSvgMouseDown(mouseEvent({ target: nodeTarget() }));
    expect(h.isPanning.value).toBe(false);
    expect(h.selectionBox.value).toBeNull();
  });

  test("shift+click on canvas pans", () => {
    const h = makeHarness();
    h.api.handleSvgMouseDown(mouseEvent({ shiftKey: true, clientX: 200, clientY: 120 }));
    expect(h.isPanning.value).toBe(true);
    expect(h.panStartX.value).toBe(200);
    expect(h.panStartY.value).toBe(120);
  });

  test("editable click starts rubber band and clears selection without ctrl", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    h.api.handleSvgMouseDown(mouseEvent());
    expect(h.selectionBox.value).toEqual({ startX: 123, startY: 456, endX: 123, endY: 456 });
    expect(h.isSelectionBoxActive.value).toBe(true);
    expect(h.clearSelection).toHaveBeenCalledTimes(1);
  });

  test("ctrl+click keeps selection", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    h.api.handleSvgMouseDown(mouseEvent({ ctrlKey: true }));
    expect(h.clearSelection).not.toHaveBeenCalled();
  });

  test("non-editable canvas click pans", () => {
    const h = makeHarness({ editable: false });
    h.api.handleSvgMouseDown(mouseEvent());
    expect(h.isPanning.value).toBe(true);
    expect(h.selectionBox.value).toBeNull();
  });

  test("no svg element skips selection start", () => {
    const h = makeHarness();
    h.api.handleSvgMouseDown(mouseEvent());
    expect(h.selectionBox.value).toBeNull();
    expect(h.isSelectionBoxActive.value).toBe(false);
    expect(h.clearSelection).not.toHaveBeenCalled();
  });

  test("svg without CTM falls back to rect translation", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg(false);
    h.api.handleSvgMouseDown(mouseEvent());
    expect(h.selectionBox.value).toEqual({ startX: 50, startY: 40, endX: 50, endY: 40 });
  });

  test("not pannable or autoFit skips", () => {
    const h = makeHarness({ pannable: false });
    h.api.handleSvgMouseDown(mouseEvent());
    expect(h.isPanning.value).toBe(false);
    expect(h.selectionBox.value).toBeNull();

    const h2 = makeHarness({ autoFit: true });
    h2.api.handleSvgMouseDown(mouseEvent());
    expect(h2.isPanning.value).toBe(false);
  });
});

describe("useCanvasEvents — mouse move / up", () => {
  test("move while panning updates pan offsets", () => {
    const h = makeHarness();
    h.isPanning.value = true;
    h.panStartX.value = 100;
    h.panStartY.value = 50;
    h.api.handleSvgMouseMove(mouseEvent({ clientX: 300, clientY: 200 }));
    expect(h.panX.value).toBe(200);
    expect(h.panY.value).toBe(150);
  });

  test("move while selection active updates box end", () => {
    const h = makeHarness();
    h.isSelectionBoxActive.value = true;
    h.selectionBox.value = { startX: 0, startY: 0, endX: 0, endY: 0 };
    h.svgRef.value = fakeSvg();
    h.api.handleSvgMouseMove(mouseEvent({ clientX: 300, clientY: 200 }));
    expect(h.selectionBox.value!.endX).toBe(123);
    expect(h.selectionBox.value!.endY).toBe(456);
  });

  test("mouse up completes selection and selects contained nodes", () => {
    const h = makeHarness();
    h.isSelectionBoxActive.value = true;
    h.selectionBox.value = { startX: 0, startY: 0, endX: 200, endY: 200 };
    h.api.handleSvgMouseUp();
    expect(h.isPanning.value).toBe(false);
    expect(h.selectNodes).toHaveBeenCalledWith(["n1"], false);
    expect(h.selectionBox.value).toBeNull();
    expect(h.isSelectionBoxActive.value).toBe(false);
  });

  test("selection box converts root coords to world before hit test (R9)", () => {
    const transform = { panX: 50, panY: 20, zoom: 2 };

    // 节点中心世界 (160,130) → 根空间 (370,280)：只有反算后才是正确选区
    const h = makeHarness({ worldTransform: transform });
    h.isSelectionBoxActive.value = true;
    h.selectionBox.value = { startX: 300, startY: 200, endX: 450, endY: 350 };
    h.api.handleSvgMouseUp();
    expect(h.selectNodes).toHaveBeenCalledWith(["n1"], false);

    // 同一根空间选区在恒等变换下会命中，反算后落在世界 (-25,-10)-(75,90)，不应命中
    const h2 = makeHarness({ worldTransform: transform });
    h2.isSelectionBoxActive.value = true;
    h2.selectionBox.value = { startX: 0, startY: 0, endX: 200, endY: 200 };
    h2.api.handleSvgMouseUp();
    expect(h2.selectNodes).not.toHaveBeenCalled();
  });

  test("small selection box is treated as click (no selection)", () => {
    const h = makeHarness();
    h.isSelectionBoxActive.value = true;
    h.selectionBox.value = { startX: 0, startY: 0, endX: 3, endY: 3 };
    h.api.handleSvgMouseUp();
    expect(h.selectNodes).not.toHaveBeenCalled();
    expect(h.selectionBox.value).toBeNull();
  });

  test("non-editable mouse up leaves box untouched", () => {
    const h = makeHarness({ editable: false });
    h.isSelectionBoxActive.value = true;
    h.selectionBox.value = { startX: 0, startY: 0, endX: 200, endY: 200 };
    h.api.handleSvgMouseUp();
    expect(h.selectNodes).not.toHaveBeenCalled();
    expect(h.selectionBox.value).not.toBeNull();
    expect(h.isPanning.value).toBe(false);
  });

  test("mouse up without active box does nothing", () => {
    const h = makeHarness();
    h.api.handleSvgMouseUp();
    expect(h.selectNodes).not.toHaveBeenCalled();
  });
});

describe("useCanvasEvents — double click", () => {
  test("double-click on canvas resets viewport", () => {
    const h = makeHarness();
    h.zoom.value = 2;
    h.panX.value = 30;
    h.panY.value = 40;
    h.api.handleSvgDblClick(mouseEvent());
    expect(h.zoom.value).toBe(1);
    expect(h.panX.value).toBe(0);
    expect(h.panY.value).toBe(0);
  });

  test("double-click on node does not reset", () => {
    const h = makeHarness();
    h.zoom.value = 2;
    h.api.handleSvgDblClick(mouseEvent({ target: nodeTarget() }));
    expect(h.zoom.value).toBe(2);
  });
});

describe("useCanvasEvents — touch", () => {
  test("touch start/end guards", () => {
    const h = makeHarness({ readonly: true });
    h.api.handleTouchStart(touchEvent([{ clientX: 10, clientY: 10 }]));
    expect(h.isPanning.value).toBe(false);

    const h2 = makeHarness({ autoFit: true });
    h2.api.handleTouchStart(touchEvent([{ clientX: 10, clientY: 10 }]));
    expect(h2.isPanning.value).toBe(false);

    const h3 = makeHarness({ pannable: false });
    h3.api.handleTouchStart(touchEvent([{ clientX: 10, clientY: 10 }]));
    expect(h3.isPanning.value).toBe(false);

    const h4 = makeHarness();
    h4.api.handleTouchStart(touchEvent([{ clientX: 10, clientY: 10 }]));
    expect(h4.isPanning.value).toBe(false);
  });

  test("single-finger pan round trip", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    h.api.handleTouchStart(touchEvent([{ clientX: 10, clientY: 20 }]));
    h.api.handleTouchMove(touchEvent([{ clientX: 60, clientY: 70 }]));
    expect(h.panX.value).toBe(50);
    expect(h.panY.value).toBe(50);
    h.api.handleTouchEnd(touchEvent([]));
    h.api.handleTouchMove(touchEvent([{ clientX: 100, clientY: 100 }]));
    expect(h.panX.value).toBe(50);
  });

  test("two-finger pinch zoom", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    h.zoom.value = 1.5;
    const t1 = { clientX: 100, clientY: 200 };
    const t2 = { clientX: 150, clientY: 200 };
    h.api.handleTouchStart(touchEvent([t1, t2]));
    h.api.handleTouchMove(
      touchEvent([
        { clientX: 50, clientY: 200 },
        { clientX: 150, clientY: 200 },
      ]),
    );
    expect(h.zoom.value).toBeCloseTo(3, 5);
    expect(h.panX.value).toBeCloseTo(-50, 5);
    expect(h.panY.value).toBeCloseTo(-150, 5);
  });

  test("pinch zoom is clamped and touch end switches to single-finger pan", () => {
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    const t1 = { clientX: 100, clientY: 200 };
    const t2 = { clientX: 200, clientY: 200 };
    h.api.handleTouchStart(touchEvent([t1, t2]));
    h.api.handleTouchMove(
      touchEvent([
        { clientX: 100, clientY: 200 },
        { clientX: 110, clientY: 200 },
      ]),
    );
    expect(h.zoom.value).toBeCloseTo(0.5, 5);
    expect(h.panX.value).toBeCloseTo(-20, 5);
    expect(h.panY.value).toBeCloseTo(75, 5);

    h.api.handleTouchEnd(touchEvent([{ clientX: 60, clientY: 70 }]));
    h.api.handleTouchMove(touchEvent([{ clientX: 90, clientY: 100 }]));
    expect(h.panX.value).toBe(10);
    expect(h.panY.value).toBe(105);
  });

  test("touch move without panning or pinch does nothing", () => {
    const h = makeHarness();
    h.api.handleTouchMove(touchEvent([{ clientX: 60, clientY: 70 }]));
    expect(h.panX.value).toBe(0);
  });

  test("pannable=false 时双指捏合仍可缩放（缩放开关注入不依赖平移开关）", () => {
    const h = makeHarness({ pannable: false });
    h.svgRef.value = fakeSvg();
    h.zoom.value = 1;
    const t1 = { clientX: 100, clientY: 200 };
    const t2 = { clientX: 200, clientY: 200 };
    h.api.handleTouchStart(touchEvent([t1, t2]));
    h.api.handleTouchMove(
      touchEvent([
        { clientX: 50, clientY: 200 },
        { clientX: 250, clientY: 200 },
      ]),
    );
    // 距离翻倍 → 缩放翻倍；文档中 pannable / zoomable 是两个独立开关
    expect(h.zoom.value).toBeCloseTo(2, 5);
  });

  test("pannable=false 时单指移动不平移（含双指松开回单指）", () => {
    const h = makeHarness({ pannable: false });
    h.svgRef.value = fakeSvg();
    // 直接进入双指 → 松开一根
    h.api.handleTouchStart(
      touchEvent([
        { clientX: 100, clientY: 200 },
        { clientX: 200, clientY: 200 },
      ]),
    );
    h.api.handleTouchEnd(touchEvent([{ clientX: 60, clientY: 70 }]));
    h.api.handleTouchMove(touchEvent([{ clientX: 300, clientY: 300 }]));
    expect(h.panX.value).toBe(0);
    expect(h.panY.value).toBe(0);
  });

  test("双指起点重合时本次手势不缩放（避免除零打满 maxZoom）", () => {
    // 缺陷形态：`touchStartDistance = 0` 时 `currentDistance / 0` 是 `Infinity`，
    // 经 `Math.min(maxZoom, Infinity)` 直接落到缩放上限 —— 用户只是把双指从同一点
    // 张开，视图瞬间放大到最大。移动端把触点量化到同一像素时同样命中。
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    h.api.handleTouchStart(
      touchEvent([
        { clientX: 150, clientY: 200 },
        { clientX: 150, clientY: 200 },
      ]),
    );
    h.api.handleTouchMove(
      touchEvent([
        { clientX: 50, clientY: 200 },
        { clientX: 250, clientY: 200 },
      ]),
    );
    expect(h.zoom.value).toBe(1);
    expect(Number.isFinite(h.zoom.value)).toBe(true);
  });

  test("对照：起点间距极小但非零时也按比例缩放，不跳到上限", () => {
    // 只夹「基数到 1px」仍然不够：1px → 200px 是 200 倍，同样打满上限。
    // 判据落在「缩放值必须是有限且与距离比一致」，而不是「没有 Infinity」。
    const h = makeHarness();
    h.svgRef.value = fakeSvg();
    h.api.handleTouchStart(
      touchEvent([
        { clientX: 100, clientY: 200 },
        { clientX: 101, clientY: 200 },
      ]),
    );
    h.api.handleTouchMove(
      touchEvent([
        { clientX: 100, clientY: 200 },
        { clientX: 102, clientY: 200 },
      ]),
    );
    // 1px → 2px，scale = 2
    expect(h.zoom.value).toBeCloseTo(2, 5);
  });
});
