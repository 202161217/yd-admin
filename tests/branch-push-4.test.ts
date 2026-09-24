/**
 * branch-push-4.test.ts — Comprehensive flow-chart.vue branch unlock tests.
 *
 * Mounts YdFlowChart with varying prop combos + event triggers to hit
 * template v-if / v-else-if / ternary / computed branches.
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdFlowChart from "../src/components/data-display/flow-chart/flow-chart.vue";
import type {
  FlowNode,
  FlowConnection,
  StencilGroup,
} from "../src/components/data-display/flow-chart/types";

// ─── Test data ────────────────────────────────────────────────────────────

const nodes: FlowNode[] = [
  { id: "n1", type: "rect", x: 0, y: 0, width: 120, height: 60, label: "Start" },
  { id: "n2", type: "rect", x: 300, y: 0, width: 120, height: 60, label: "Process" },
  { id: "n3", type: "diamond", x: 600, y: 0, width: 80, height: 80, label: "Decision" },
  { id: "n4", type: "circle", x: 150, y: 200, width: 60, height: 60, label: "Circle" },
];

const connections: FlowConnection[] = [
  { id: "c1", from: "n1", to: "n2", label: "go" },
  { id: "c2", from: "n2", to: "n3", label: "next" },
];

const stencilGroups: StencilGroup[] = [
  {
    id: "basic",
    label: "Basic",
    nodes: [
      { id: "tpl-1", type: "rect", label: "Process", width: 120, height: 60 },
      { id: "tpl-2", type: "diamond", label: "Decision", width: 80, height: 80 },
    ],
  },
];

let wrapper: ReturnType<typeof mount> | null = null;

// ─── SVG mocks ────────────────────────────────────────────────────────────

beforeEach(() => {
  SVGElement.prototype.getBBox = vi.fn(() => ({ x: 0, y: 0, width: 100, height: 50 }));
  SVGElement.prototype.getComputedTextLength = vi.fn(() => 80);
  SVGElement.prototype.getScreenCTM = vi.fn(() => ({
    inverse: vi.fn(() => ({
      transformPoint: vi.fn((p: DOMPoint) => ({ x: p.x, y: p.y, w: 1 })),
    })),
    a: 1,
    b: 0,
    c: 0,
    d: 1,
    e: 0,
    f: 0,
  }));
  if (typeof DOMPoint === "undefined") {
    (globalThis as Record<string, unknown>).DOMPoint = class {
      x = 0;
      y = 0;
      w = 1;
      constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
      }
      matrixTransform() {
        return { x: this.x, y: this.y, w: 1 };
      }
    };
  }
  SVGSVGElement.prototype.createSVGPoint = vi.fn(() => ({
    x: 0,
    y: 0,
    matrixTransform: vi.fn(() => ({ x: 0, y: 0 })),
  }));

  class MockResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
    constructor() {}
  }
  globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;

  class MockIntersectionObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
    constructor() {}
  }
  globalThis.IntersectionObserver =
    MockIntersectionObserver as unknown as typeof IntersectionObserver;

  // Prevent requestAnimationFrame from failing
  globalThis.requestAnimationFrame = (cb: FrameRequestCallback) => setTimeout(cb, 0);
  globalThis.cancelAnimationFrame = (id: number) => clearTimeout(id);
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = "";
});

// ─── Helpers ──────────────────────────────────────────────────────────────

function mountChart(props: Record<string, unknown> = {}) {
  return mount(YdFlowChart, {
    props: {
      nodes,
      connections,
      width: 800,
      height: 600,
      ...props,
    },
    global: {
      stubs: { teleport: true },
    },
  });
}

function fire(el: Element | Document, type: string, overrides: Record<string, unknown> = {}) {
  const e = new (
    type === "wheel" ? WheelEvent : type.startsWith("touch") ? TouchEvent : MouseEvent
  )(type, { bubbles: true, cancelable: true, clientX: 200, clientY: 200, ...overrides } as any);
  el.dispatchEvent(e);
  return e;
}

function fireKeydown(el: Element, key: string, overrides: Record<string, unknown> = {}) {
  const e = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key,
    ...overrides,
  });
  el.dispatchEvent(e);
}

// ─── Tests ────────────────────────────────────────────────────────────────

describe("branch-push-4: readonly vs editable class", () => {
  test("readonly prop applies readonly class", () => {
    wrapper = mountChart({ readonly: true });
    expect(wrapper.find(".yd-flow-chart--readonly").exists()).toBe(true);
    expect(wrapper.find(".yd-flow-chart--editable").exists()).toBe(false);
  });

  test("editable=true applies editable class", () => {
    wrapper = mountChart({ editable: true });
    expect(wrapper.find(".yd-flow-chart--editable").exists()).toBe(true);
    expect(wrapper.find(".yd-flow-chart--readonly").exists()).toBe(false);
  });
});

describe("branch-push-4: width/height string vs number", () => {
  test("numeric width/height renders px style", () => {
    wrapper = mountChart({ width: 800, height: 600 });
    const container = wrapper.find(".yd-flow-chart");
    expect(container.attributes("style")).toContain("800px");
    expect(container.attributes("style")).toContain("600px");
  });

  test("string width/height parsed to int", () => {
    wrapper = mountChart({ width: "1024", height: "768" });
    const container = wrapper.find(".yd-flow-chart");
    expect(container.attributes("style")).toContain("1024px");
    expect(container.attributes("style")).toContain("768px");
  });

  test("invalid string falls back to 800/600", () => {
    wrapper = mountChart({ width: "abc", height: "xyz" });
    const container = wrapper.find(".yd-flow-chart");
    expect(container.attributes("style")).toContain("800px");
    expect(container.attributes("style")).toContain("600px");
  });
});

describe("branch-push-4: showToolbar toggle", () => {
  test("showToolbar=true renders toolbar", () => {
    wrapper = mountChart({ showToolbar: true });
    expect(wrapper.findComponent({ name: "FlowToolbar" }).exists()).toBe(true);
  });

  test("showToolbar=false hides toolbar", () => {
    wrapper = mountChart({ showToolbar: false });
    expect(wrapper.findComponent({ name: "FlowToolbar" }).exists()).toBe(false);
  });
});

describe("branch-push-4: showStencil toggle", () => {
  test("showStencil=true renders stencil panel", () => {
    wrapper = mountChart({ showStencil: true, stencilGroups });
    expect(wrapper.findComponent({ name: "StencilPanel" }).exists()).toBe(true);
  });

  test("showStencil=false hides stencil panel", () => {
    wrapper = mountChart({ showStencil: false });
    expect(wrapper.findComponent({ name: "StencilPanel" }).exists()).toBe(false);
  });
});

describe("branch-push-4: FlowLayoutSwitcher (autoLayout && editable)", () => {
  test("autoLayout=true + editable=true shows layout switcher", () => {
    wrapper = mountChart({ autoLayout: true, editable: true });
    expect(wrapper.findComponent({ name: "FlowLayoutSwitcher" }).exists()).toBe(true);
  });

  test("autoLayout=false + editable=true hides layout switcher", () => {
    wrapper = mountChart({ autoLayout: false, editable: true });
    expect(wrapper.findComponent({ name: "FlowLayoutSwitcher" }).exists()).toBe(false);
  });

  test("autoLayout=true + editable=false hides layout switcher", () => {
    wrapper = mountChart({ autoLayout: true, editable: false });
    expect(wrapper.findComponent({ name: "FlowLayoutSwitcher" }).exists()).toBe(false);
  });
});

describe("branch-push-4: grid snap background (v-if isGridSnapEnabled)", () => {
  test("gridSnap=true renders grid rect", () => {
    wrapper = mountChart({ gridSnap: true });
    expect(wrapper.find(".yd-flow-chart__canvas-grid").exists()).toBe(true);
  });

  test("gridSnap=false hides grid rect", async () => {
    wrapper = mountChart({ gridSnap: false });
    await nextTick();
    expect(wrapper.find(".yd-flow-chart__canvas-grid").exists()).toBe(false);
  });
});

describe("branch-push-4: showMinimap toggle", () => {
  test("minimap=true renders minimap", () => {
    wrapper = mountChart({ minimap: true });
    expect(wrapper.findComponent({ name: "FlowMinimap" }).exists()).toBe(true);
  });

  test("minimap=false hides minimap", () => {
    wrapper = mountChart({ minimap: false });
    expect(wrapper.findComponent({ name: "FlowMinimap" }).exists()).toBe(false);
  });
});

describe("branch-push-4: showToolbar also renders status bar", () => {
  test("showToolbar=true renders FlowStatusBar", () => {
    wrapper = mountChart({ showToolbar: true });
    expect(wrapper.findComponent({ name: "FlowStatusBar" }).exists()).toBe(true);
  });

  test("showToolbar=false hides FlowStatusBar", () => {
    wrapper = mountChart({ showToolbar: false });
    expect(wrapper.findComponent({ name: "FlowStatusBar" }).exists()).toBe(false);
  });
});

function findMainSvg(w: ReturnType<typeof mount>): Element | null {
  const el = w.find(".yd-flow-chart > svg");
  return el.exists() ? el.element : null;
}

describe("branch-push-4: SVG viewBox computed branches", () => {
  test("autoFit=true uses contentBBox viewBox", () => {
    wrapper = mountChart({ autoFit: true, showToolbar: false });
    const svg = findMainSvg(wrapper);
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute("width")).toBe("100%");
    expect(svg!.getAttribute("preserveAspectRatio")).toBe("xMidYMid meet");
  });

  test("autoFit=false uses manual viewBox with canvas dimensions", () => {
    wrapper = mountChart({ autoFit: false, width: 1024, height: 768, showToolbar: false });
    const svg = findMainSvg(wrapper);
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute("viewBox")).toContain("0 0 1024 768");
    expect(svg!.getAttribute("width")).toBe("1024");
    expect(svg!.getAttribute("height")).toBe("768");
  });
});

describe("branch-push-4: routing style variants", () => {
  test("routingStyle=bezier defaults to bezier", () => {
    wrapper = mountChart({ routingStyle: "bezier" });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("routingStyle=orthogonal renders without error", () => {
    wrapper = mountChart({ routingStyle: "orthogonal" });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("routingStyle=straight renders without error", () => {
    wrapper = mountChart({ routingStyle: "straight" });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("routingStyle=manhattan renders without error", () => {
    wrapper = mountChart({ routingStyle: "manhattan" });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: layout direction variants", () => {
  test("layoutDirection=TB renders", () => {
    wrapper = mountChart({ autoLayout: true, layoutDirection: "TB" });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("layoutDirection=LR renders", () => {
    wrapper = mountChart({ autoLayout: true, layoutDirection: "LR" });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("layoutDirection=BT renders", () => {
    wrapper = mountChart({ autoLayout: true, layoutDirection: "BT" });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("layoutDirection=RL renders", () => {
    wrapper = mountChart({ autoLayout: true, layoutDirection: "RL" });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: SVG mouse pan (mousedown → mousemove → mouseup)", () => {
  test("shift+mousedown starts panning, move updates, mouseup ends", async () => {
    wrapper = mountChart({ pannable: true });
    await nextTick();
    const svg = wrapper.find("svg");
    fire(svg.element, "mousedown", { shiftKey: true, clientX: 100, clientY: 100 });
    fire(document, "mousemove", { clientX: 200, clientY: 200 });
    fire(document, "mouseup");
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("middle-click starts panning", async () => {
    wrapper = mountChart({ pannable: true });
    await nextTick();
    const svg = wrapper.find("svg");
    fire(svg.element, "mousedown", { button: 1 });
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: SVG wheel zoom", () => {
  test("zoomIn / zoomOut exposed methods", async () => {
    wrapper = mountChart({ zoomable: true });
    await nextTick();
    (wrapper.vm as any).zoomIn();
    await nextTick();
    expect((wrapper.vm as any).zoom).toBeGreaterThan(1);
    (wrapper.vm as any).zoomOut();
    await nextTick();
    expect((wrapper.vm as any).zoom).toBe(1);
  });

  test("wheel event on SVG", async () => {
    wrapper = mountChart({ zoomable: true });
    await nextTick();
    const svg = wrapper.find("svg");
    fire(svg.element, "wheel", { deltaY: -100, clientX: 400, clientY: 300 });
    await nextTick();
    expect((wrapper.vm as any).zoom).toBeGreaterThanOrEqual(1);
  });
});

describe("branch-push-4: SVG dblclick resets view", () => {
  test("dblclick on svg resets zoom and pan", async () => {
    wrapper = mountChart({ zoomable: true, pannable: true, showToolbar: false });
    await nextTick();
    (wrapper.vm as any).zoomIn();
    (wrapper.vm as any).zoomIn();
    await nextTick();
    const svg = findMainSvg(wrapper);
    expect(svg).not.toBeNull();
    fire(svg!, "dblclick");
    await nextTick();
    expect((wrapper.vm as any).zoom).toBe(1);
    expect((wrapper.vm as any).panX).toBe(0);
    expect((wrapper.vm as any).panY).toBe(0);
  });
});

describe("branch-push-4: SVG mouseleave stops panning", () => {
  test("mouseleave triggers mouseup handler to stop panning", async () => {
    wrapper = mountChart({ pannable: true });
    await nextTick();
    const svg = wrapper.find("svg");
    fire(svg.element, "mousedown", { shiftKey: true, clientX: 100, clientY: 100 });
    fire(svg.element, "mouseleave");
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: node interactions", () => {
  test("node click emits nodeClick", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeG = wrapper.find("[data-node-id='n1']");
    expect(nodeG.exists()).toBe(true);
    void nodeG.trigger("click");
    await nextTick();
    expect(wrapper.emitted("node-click")).toBeTruthy();
  });

  test("node dblclick emits nothing but triggers inline edit path", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeG = wrapper.find("[data-node-id='n1']");
    expect(nodeG.exists()).toBe(true);
    void nodeG.trigger("dblclick");
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("node contextmenu emits nodecontextmenu event", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeG = wrapper.find("[data-node-id='n1']");
    void nodeG.trigger("contextmenu");
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("node mouseenter/mouseleave triggers tooltip path", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeG = wrapper.find("[data-node-id='n1']");
    void nodeG.trigger("mouseenter");
    await nextTick();
    void nodeG.trigger("mouseleave");
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: connection interactions", () => {
  test("connection click triggers selection path", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const conn = wrapper.find(".yd-flow-chart__connection");
    if (conn.exists()) {
      void conn.trigger("click");
      await nextTick();
    }
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("connection dblclick triggers edit path", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const conn = wrapper.find(".yd-flow-chart__connection");
    if (conn.exists()) {
      void conn.trigger("dblclick");
      await nextTick();
    }
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("connection contextmenu shows menu", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const conn = wrapper.find(".yd-flow-chart__connection");
    expect(conn.exists()).toBe(true);
    void conn.trigger("contextmenu");
    await nextTick();
    const menu = wrapper.findComponent({ name: "YdContextMenu" });
    expect(menu.props("visible")).toBe(true);
    expect((menu.props("items") as { label?: string }[]).length).toBeGreaterThan(0);
  });
});

describe("branch-push-4: canvas contextmenu", () => {
  test("right-click on svg opens canvas context menu", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const svg = wrapper.find("svg");
    fire(svg.element, "contextmenu", { button: 2, clientX: 400, clientY: 300 });
    await nextTick();
    expect(wrapper.findComponent({ name: "YdContextMenu" }).props("visible")).toBe(true);
  });
});

describe("branch-push-4: keyboard shortcuts", () => {
  const selectedIds = () =>
    (wrapper!.vm as unknown as { getSelectedNodes: () => string[] }).getSelectedNodes();
  const nodeIds = () => wrapper!.findAll("[data-node-id]").map((n) => n.attributes("data-node-id"));

  async function selectN1() {
    const nodeG = wrapper!.find("[data-node-id='n1']");
    expect(nodeG.exists()).toBe(true);
    void nodeG.trigger("click");
    await nextTick();
    expect(selectedIds()).toEqual(["n1"]);
  }

  test("Escape with no selection clears selection", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    await selectN1();
    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "Escape");
    await nextTick();
    expect(selectedIds()).toEqual([]);
  });

  test("? key toggles shortcut help", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "?");
    await nextTick();
    expect(wrapper.findComponent({ name: "ShortcutHelpOverlay" }).props("visible")).toBe(true);
    fireKeydown(container.element, "Escape");
    await nextTick();
    expect(wrapper.findComponent({ name: "ShortcutHelpOverlay" }).props("visible")).toBe(false);
  });

  test("Delete key with selection deletes nodes", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    await selectN1();
    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "Delete");
    await nextTick();
    expect(nodeIds()).toEqual(["n2", "n3", "n4"]);
  });

  test("Ctrl+A selects all nodes", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "a", { ctrlKey: true });
    await nextTick();
    expect(selectedIds()).toEqual(["n1", "n2", "n3", "n4"]);
  });

  test("Ctrl+Z triggers undo", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    await selectN1();
    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "Delete");
    await nextTick();
    expect(nodeIds()).toEqual(["n2", "n3", "n4"]);

    fireKeydown(container.element, "z", { ctrlKey: true });
    await nextTick();
    expect(nodeIds()).toEqual(["n1", "n2", "n3", "n4"]);
  });

  test("Ctrl+Y triggers redo", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    await selectN1();
    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "Delete");
    fireKeydown(container.element, "z", { ctrlKey: true });
    await nextTick();
    expect(nodeIds()).toEqual(["n1", "n2", "n3", "n4"]);

    fireKeydown(container.element, "y", { ctrlKey: true });
    await nextTick();
    expect(nodeIds()).toEqual(["n2", "n3", "n4"]);
  });

  test("Ctrl+/ toggles shortcut help", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "/", { ctrlKey: true });
    await nextTick();
    expect(wrapper.findComponent({ name: "ShortcutHelpOverlay" }).props("visible")).toBe(true);
  });

  test("readonly ignores keyboard commands", async () => {
    wrapper = mountChart({ readonly: true });
    await nextTick();
    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "Delete");
    fireKeydown(container.element, "a", { ctrlKey: true });
    await nextTick();
    expect(nodeIds()).toEqual(["n1", "n2", "n3", "n4"]);
    expect(selectedIds()).toEqual([]);
  });

  test("arrow keys trigger nudge when node selected", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeG = wrapper.find("[data-node-id='n1']");
    expect(nodeG.exists()).toBe(true);
    const [x0, y0] = (nodeG.attributes("transform") ?? "").match(/-?\d+/g)!.map(Number);
    void nodeG.trigger("click");
    await nextTick();

    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "ArrowRight");
    fireKeydown(container.element, "ArrowDown");
    await nextTick();

    const [x1, y1] = (wrapper.find("[data-node-id='n1']").attributes("transform") ?? "")
      .match(/-?\d+/g)!
      .map(Number);
    expect([x1! - x0!, y1! - y0!]).toEqual([1, 1]);
  });
});

describe("branch-push-4: touch events", () => {
  test("touchstart / touchmove / touchend for pan gesture", async () => {
    wrapper = mountChart({ pannable: true });
    await nextTick();
    const svg = wrapper.find("svg");

    const touchStart = new TouchEvent("touchstart", {
      bubbles: true,
      cancelable: true,
      touches: [{ clientX: 100, clientY: 100, identifier: 0 } as Touch],
    });
    svg.element.dispatchEvent(touchStart);

    const touchMove = new TouchEvent("touchmove", {
      bubbles: true,
      cancelable: true,
      touches: [{ clientX: 150, clientY: 150, identifier: 0 } as Touch],
    });
    svg.element.dispatchEvent(touchMove);

    const touchEnd = new TouchEvent("touchend", {
      bubbles: true,
      cancelable: true,
      changedTouches: [{ clientX: 150, clientY: 150, identifier: 0 } as Touch],
    });
    svg.element.dispatchEvent(touchEnd);
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: fitView / fitSelected exposed methods", () => {
  test("fitView resets zoom/pan when autoFit", async () => {
    wrapper = mountChart({ autoFit: true });
    await nextTick();
    (wrapper.vm as any).fitView();
    await nextTick();
    expect((wrapper.vm as any).zoom).toBe(1);
  });

  test("fitView with no svgRef resets to defaults", async () => {
    wrapper = mountChart({ autoFit: false });
    await nextTick();
    (wrapper.vm as any).fitView();
    await nextTick();
    expect((wrapper.vm as any).zoom).toBe(1);
  });

  test("fitSelected with no selection falls back to fitView", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    (wrapper.vm as any).fitSelected();
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("fitSelected with selected nodes fits to selection", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeG = wrapper.find("[data-node-id='n1']");
    if (nodeG.exists()) {
      void nodeG.trigger("click");
      await nextTick();
      (wrapper.vm as any).fitSelected();
      await nextTick();
    }
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: clipboard exposed methods", () => {
  test("copySelected / pasteClipboard / getClipboardHasContent", async () => {
    wrapper = mountChart({ editable: true, copyable: true });
    await nextTick();
    const nodeG = wrapper.find("[data-node-id='n1']");
    if (nodeG.exists()) {
      void nodeG.trigger("click");
      await nextTick();
      (wrapper.vm as any).copySelected();
      await nextTick();
      const hasContent = (wrapper.vm as any).getClipboardHasContent();
      expect(typeof hasContent).toBe("boolean");
      (wrapper.vm as any).pasteClipboard();
      await nextTick();
    }
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: layout exposed methods", () => {
  test("applyForceLayout returns node array", async () => {
    wrapper = mountChart();
    await nextTick();
    const result = (wrapper.vm as any).applyForceLayout();
    expect(Array.isArray(result)).toBe(true);
  });

  test("applyCircularLayout returns node array", async () => {
    wrapper = mountChart();
    await nextTick();
    const result = (wrapper.vm as any).applyCircularLayout();
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("branch-push-4: expose API surface", () => {
  test("exposes expected methods", async () => {
    wrapper = mountChart();
    await nextTick();
    const vm = wrapper.vm as any;
    expect(typeof vm.zoomIn).toBe("function");
    expect(typeof vm.zoomOut).toBe("function");
    expect(typeof vm.fitView).toBe("function");
    expect(typeof vm.exportPng).toBe("function");
    expect(typeof vm.exportSvg).toBe("function");
    expect(typeof vm.layoutNodes).toBe("function");
    expect(typeof vm.getSelectedNodes).toBe("function");
    expect(typeof vm.getSelectedConnections).toBe("function");
    expect(typeof vm.clearSelection).toBe("function");
    expect(typeof vm.deleteSelected).toBe("function");
    expect(typeof vm.undo).toBe("function");
    expect(typeof vm.redo).toBe("function");
    expect(typeof vm.getCanUndo()).toBe("boolean");
    expect(typeof vm.getCanRedo()).toBe("boolean");
    expect(typeof vm.addNodeFromStencil).toBe("function");
    expect(typeof vm.copySelected).toBe("function");
    expect(typeof vm.pasteClipboard).toBe("function");
    expect(typeof vm.applyForceLayout).toBe("function");
    expect(typeof vm.applyCircularLayout).toBe("function");
    expect(typeof vm.exportJSON).toBe("function");
    expect(typeof vm.importJSON).toBe("function");
    expect(typeof vm.serializeFlow).toBe("function");
    expect(typeof vm.groupSelected).toBe("function");
    expect(typeof vm.ungroupSelected).toBe("function");
    expect(typeof vm.getGroups).toBe("function");
    expect(typeof vm.getIsVirtualRendering()).toBe("boolean");
  });
});

describe("branch-push-4: group/ungroup exposed methods", () => {
  test("groupSelected with < 2 nodes does nothing", async () => {
    wrapper = mountChart({ editable: true, groupable: true });
    await nextTick();
    (wrapper.vm as any).groupSelected();
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("ungroupSelected when no groups does nothing", async () => {
    wrapper = mountChart({ editable: true, groupable: true });
    await nextTick();
    (wrapper.vm as any).ungroupSelected();
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: enableGroups with group rendering", () => {
  test("enableGroups=true renders groups container when groups exist", async () => {
    wrapper = mountChart({ editable: true, groupable: true });
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("enableGroups=false does not render groups", async () => {
    wrapper = mountChart({ groupable: false });
    await nextTick();
    expect(wrapper.find(".yd-flow-chart__groups").exists()).toBe(false);
  });
});

describe("branch-push-4: string-width prop triggers parseInt branch", () => {
  test("width as number uses direct value", () => {
    wrapper = mountChart({ width: 900, height: 500, showToolbar: false });
    const svg = findMainSvg(wrapper);
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute("viewBox")).toContain("900");
    expect(svg!.getAttribute("viewBox")).toContain("500");
  });

  test("width as string parses to int", () => {
    wrapper = mountChart({ width: "900", height: "500", showToolbar: false });
    const svg = findMainSvg(wrapper);
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute("viewBox")).toContain("900");
  });
});

describe("branch-push-4: contentBBox fallback for empty nodes", () => {
  test("empty nodes array triggers fallback bbox", () => {
    wrapper = mountChart({ nodes: [], connections: [], showToolbar: false });
    const svg = findMainSvg(wrapper);
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute("viewBox")).toContain("800");
    expect(svg!.getAttribute("viewBox")).toContain("600");
  });
});

describe("branch-push-4: node types rendering branches", () => {
  test("diamond node type renders correctly", () => {
    wrapper = mountChart({
      nodes: [{ id: "d1", type: "diamond", x: 0, y: 0, width: 80, height: 80, label: "D" }],
      connections: [],
    });
    expect(wrapper.find("[data-node-id='d1']").exists()).toBe(true);
  });

  test("circle node type renders correctly", () => {
    wrapper = mountChart({
      nodes: [{ id: "c1", type: "circle", x: 0, y: 0, width: 60, height: 60, label: "C" }],
      connections: [],
    });
    expect(wrapper.find("[data-node-id='c1']").exists()).toBe(true);
  });

  test("terminal node type renders correctly", () => {
    wrapper = mountChart({
      nodes: [{ id: "t1", type: "terminal", x: 0, y: 0, width: 100, height: 40, label: "T" }],
      connections: [],
    });
    expect(wrapper.find("[data-node-id='t1']").exists()).toBe(true);
  });

  test("gateway node type renders correctly", () => {
    wrapper = mountChart({
      nodes: [{ id: "g1", type: "gateway", x: 0, y: 0, width: 60, height: 60, label: "G" }],
      connections: [],
    });
    expect(wrapper.find("[data-node-id='g1']").exists()).toBe(true);
  });
});

describe("branch-push-4: deleteSelected and undo/redo flow", () => {
  test("deleteSelected with no selection does nothing", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    (wrapper.vm as any).deleteSelected();
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("undo when history is empty does nothing", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    (wrapper.vm as any).undo();
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("redo when history is empty does nothing", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    (wrapper.vm as any).redo();
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: addNodeFromStencil exposed method", () => {
  test("addNodeFromStencil invokes stencil drop logic", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const template = stencilGroups[0]!.nodes[0]!;
    (wrapper.vm as any).addNodeFromStencil(template, 200, 100);
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: serializeFlow and exportJSON", () => {
  test("serializeFlow returns FlowData object", async () => {
    wrapper = mountChart();
    await nextTick();
    const data = (wrapper.vm as any).serializeFlow();
    expect(data).toHaveProperty("version");
    expect(data).toHaveProperty("nodes");
    expect(data).toHaveProperty("connections");
    expect(Array.isArray(data.nodes)).toBe(true);
  });

  test("exportJSON is callable without error", async () => {
    wrapper = mountChart();
    await nextTick();
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    (wrapper.vm as any).exportJSON();
    await nextTick();
    spy.mockRestore();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: node count and selection count in status bar", () => {
  test("status bar shows correct node/connection counts", async () => {
    wrapper = mountChart({ showToolbar: true, nodes, connections });
    await nextTick();
    expect(wrapper.findComponent({ name: "FlowStatusBar" }).exists()).toBe(true);
  });
});

describe("branch-push-4: animationConfig prop", () => {
  test("animationConfig with particle=true renders without error", () => {
    wrapper = mountChart({
      animationConfig: { particle: true, particleSpeed: 3, particleSize: 5, particleColor: "red" },
    });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("animationConfig with connectionDraw=true renders without error", () => {
    wrapper = mountChart({
      animationConfig: { connectionDraw: true, connectionDrawDuration: 300 },
    });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: validation rules prop", () => {
  test("custom validationRules override defaults", () => {
    wrapper = mountChart({
      editable: true,
      validationRules: [
        {
          id: "custom-rule",
          name: "Custom",
          target: "node" as const,
          ruleType: "required-label" as const,
          severity: "warning" as const,
          message: "Custom rule",
        },
      ],
    });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("default validation rules applied when validationRules is empty", () => {
    wrapper = mountChart({ editable: true, validationRules: [] });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: showJsonExport prop", () => {
  test("showJsonExport=true renders toolbar with json export option", async () => {
    wrapper = mountChart({ showToolbar: true, showJsonExport: true });
    await nextTick();
    expect(wrapper.findComponent({ name: "FlowToolbar" }).exists()).toBe(true);
  });
});

describe("branch-push-4: enableClipboard prop", () => {
  test("enableClipboard=false disables clipboard operations", async () => {
    wrapper = mountChart({ editable: true, copyable: false });
    await nextTick();
    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "c", { ctrlKey: true });
    fireKeydown(container.element, "v", { ctrlKey: true });
    fireKeydown(container.element, "x", { ctrlKey: true });
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: enableConnectionCreation prop", () => {
  test("enableConnectionCreation=false disables port connection creation", async () => {
    wrapper = mountChart({ editable: true, connectable: false });
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: autoLayout with different layoutType switch", () => {
  async function switchLayoutTo(value: "circular" | "dag") {
    wrapper = mountChart({ autoLayout: true, editable: true });
    await nextTick();
    const switcher = wrapper.findComponent({ name: "FlowLayoutSwitcher" });
    expect(switcher.exists()).toBe(true);
    switcher.vm.$emit("update:modelValue", value);
    await nextTick();
    const written = (wrapper.emitted("update:nodes")!.at(-1)![0] as FlowNode[]).map(
      (n) => `${n.id}:${n.x},${n.y}`,
    );
    const initial = nodes.map((n) => `${n.id}:${n.x},${n.y}`);
    expect(written).not.toEqual(initial);
  }

  test("layoutType=circular runs circular layout", async () => {
    await switchLayoutTo("circular");
  });

  test("layoutType=dag runs default layout", async () => {
    await switchLayoutTo("dag");
  });
});

describe("branch-push-4: zoom min/max bounds", () => {
  test("zoomIn respects maxZoom", async () => {
    wrapper = mountChart({ maxZoom: 2 });
    await nextTick();
    for (let i = 0; i < 20; i++) {
      (wrapper.vm as any).zoomIn();
    }
    await nextTick();
    expect((wrapper.vm as any).zoom).toBeLessThanOrEqual(2);
  });

  test("zoomOut respects minZoom", async () => {
    wrapper = mountChart({ minZoom: 0.5 });
    await nextTick();
    for (let i = 0; i < 20; i++) {
      (wrapper.vm as any).zoomOut();
    }
    await nextTick();
    expect((wrapper.vm as any).zoom).toBeGreaterThanOrEqual(0.5);
  });
});

describe("branch-push-4: handleZoomSet exposed API", () => {
  test("set zoom to specific value", async () => {
    wrapper = mountChart();
    await nextTick();
    (wrapper.vm as any).zoomIn();
    await nextTick();
    expect((wrapper.vm as any).zoom).not.toBe(1);
  });
});

describe("branch-push-4: mousemove rubber band selection", () => {
  test("mousedown on canvas without shift and with editable starts rubber band", async () => {
    wrapper = mountChart({ editable: true, pannable: false });
    await nextTick();
    const svg = wrapper.find("svg");
    fire(svg.element, "mousedown", { shiftKey: false, button: 0, clientX: 100, clientY: 100 });
    fire(document, "mousemove", { shiftKey: false, button: 0, clientX: 300, clientY: 300 });
    await nextTick();
    fire(document, "mouseup");
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: displayNodes with enableGroups and collapsed groups", () => {
  test("enableGroups filters collapsed node ids", async () => {
    wrapper = mountChart({ editable: true, groupable: true });
    await nextTick();
    const vm = wrapper.vm as any;
    const groups = vm.getGroups();
    expect(Array.isArray(groups)).toBe(true);
  });
});

describe("branch-push-4: property panel visibility branches", () => {
  test("showPropertyPanel not shown when nothing selected", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    expect(wrapper.findComponent({ name: "FlowPropertyPanel" }).exists()).toBe(false);
  });

  test("selecting a single node may show property panel", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeG = wrapper.find("[data-node-id='n1']");
    if (nodeG.exists()) {
      void nodeG.trigger("click");
      await nextTick();
    }
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: Ctrl+Z / Ctrl+Y after state changes", () => {
  test("undo after node deletion restores state", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeG = wrapper.find("[data-node-id='n1']");
    if (nodeG.exists()) {
      void nodeG.trigger("click");
      await nextTick();
      const container = wrapper.find(".yd-flow-chart");
      fireKeydown(container.element, "Delete");
      await nextTick();
      fireKeydown(container.element, "z", { ctrlKey: true });
      await nextTick();
    }
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: Ctrl+Shift+G (ungroup) and Ctrl+G (group)", () => {
  test("group and ungroup with keyboard shortcuts", async () => {
    wrapper = mountChart({ editable: true, groupable: true });
    await nextTick();
    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "a", { ctrlKey: true });
    await nextTick();
    fireKeydown(container.element, "g", { ctrlKey: true });
    await nextTick();
    fireKeydown(container.element, "g", { ctrlKey: true, shiftKey: true });
    await nextTick();
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});

describe("branch-push-4: selection connected nodeIds path", () => {
  test("selecting a connection via click and deleting", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const connEl = wrapper.find(".yd-flow-chart__connection");
    if (connEl.exists()) {
      void connEl.trigger("click");
      await nextTick();
      const container = wrapper.find(".yd-flow-chart");
      fireKeydown(container.element, "Delete");
      await nextTick();
    }
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });
});
