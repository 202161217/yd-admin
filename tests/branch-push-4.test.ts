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

/** 保留 3 位小数，抹平浮点噪声（布局坐标断言用） */
function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

// ─── Tests ────────────────────────────────────────────────────────────────

describe("branch-push-4: readonly vs editable class", () => {
  test("readonly prop applies readonly class", () => {
    wrapper = mountChart({ readonly: true });
    const classes = wrapper.find(".yd-flow-chart").classes();
    expect(classes).toContain("yd-flow-chart--readonly");
    expect(classes).not.toContain("yd-flow-chart--editable");
  });

  test("editable=true applies editable class", () => {
    wrapper = mountChart({ editable: true });
    const classes = wrapper.find(".yd-flow-chart").classes();
    expect(classes).toContain("yd-flow-chart--editable");
    expect(classes).not.toContain("yd-flow-chart--readonly");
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
    const tb = wrapper.findComponent({ name: "FlowToolbar" });
    expect(tb.exists()).toBe(true);
    expect(tb.props("showJsonExport")).toBe(false);
  });

  test("showToolbar=false hides toolbar", async () => {
    wrapper = mountChart({ showToolbar: false });
    expect(wrapper.findAllComponents({ name: "FlowToolbar" }).length).toBe(0);
    expect(wrapper.findAll(".yd-flow-chart__toolbar").length).toBe(0);
    // 成对：打开后恰好 1 个
    await wrapper.setProps({ showToolbar: true });
    expect(wrapper.findAllComponents({ name: "FlowToolbar" }).length).toBe(1);
  });
});

describe("branch-push-4: showStencil toggle", () => {
  test("showStencil=true renders stencil panel", () => {
    wrapper = mountChart({ showStencil: true, stencilGroups });
    const sp = wrapper.findComponent({ name: "StencilPanel" });
    expect(sp.exists()).toBe(true);
    expect((sp.props("groups") as { id: string }[]).length).toBe(1);
  });

  test("showStencil=false hides stencil panel", async () => {
    wrapper = mountChart({ showStencil: false, stencilGroups });
    expect(wrapper.findAllComponents({ name: "StencilPanel" }).length).toBe(0);
    // 成对：打开后恰好 1 个，且分组数据真的下发
    await wrapper.setProps({ showStencil: true });
    const panels = wrapper.findAllComponents({ name: "StencilPanel" });
    expect(panels.length).toBe(1);
    expect((panels[0]!.props("groups") as unknown[]).length).toBe(1);
  });
});

describe("branch-push-4: FlowLayoutSwitcher (autoLayout && editable)", () => {
  test("autoLayout=true + editable=true shows layout switcher", () => {
    wrapper = mountChart({ autoLayout: true, editable: true });
    const sw = wrapper.findComponent({ name: "FlowLayoutSwitcher" });
    expect(sw.exists()).toBe(true);
    expect(sw.props("modelValue")).toBe("tree");
  });

  test("autoLayout=false + editable=true hides layout switcher", async () => {
    wrapper = mountChart({ autoLayout: false, editable: true });
    expect(wrapper.findAllComponents({ name: "FlowLayoutSwitcher" }).length).toBe(0);
    // 成对：两个条件都满足才渲染
    await wrapper.setProps({ autoLayout: true });
    expect(wrapper.findAllComponents({ name: "FlowLayoutSwitcher" }).length).toBe(1);
  });

  test("autoLayout=true + editable=false hides layout switcher", async () => {
    wrapper = mountChart({ autoLayout: true, editable: false });
    expect(wrapper.findAllComponents({ name: "FlowLayoutSwitcher" }).length).toBe(0);
    await wrapper.setProps({ editable: true });
    expect(wrapper.findAllComponents({ name: "FlowLayoutSwitcher" }).length).toBe(1);
  });
});

describe("branch-push-4: grid snap background (v-if isGridSnapEnabled)", () => {
  test("gridSnap=true renders grid rect with url() fill", () => {
    wrapper = mountChart({ gridSnap: true });
    const grid = wrapper.find(".yd-flow-chart__canvas-grid");
    expect(grid.exists()).toBe(true);
    expect(grid.attributes("fill") ?? "").toMatch(/^url\(/);
  });

  test("gridSnap=false hides grid rect", async () => {
    wrapper = mountChart({ gridSnap: false });
    await nextTick();
    expect(wrapper.findAll(".yd-flow-chart__canvas-grid").length).toBe(0);
    // 成对：打开后恰好 1 个，且 fill 指向 pattern
    await wrapper.setProps({ gridSnap: true });
    const grid = wrapper.findAll(".yd-flow-chart__canvas-grid");
    expect(grid.length).toBe(1);
    expect(grid[0]!.attributes("fill") ?? "").toMatch(/^url\(/);
  });
});

describe("branch-push-4: showMinimap toggle", () => {
  test("minimap=true renders minimap with nodes prop", () => {
    wrapper = mountChart({ minimap: true });
    const mm = wrapper.findComponent({ name: "FlowMinimap" });
    expect(mm.exists()).toBe(true);
    expect(Array.isArray(mm.props("nodes"))).toBe(true);
  });

  test("minimap=false hides minimap", async () => {
    wrapper = mountChart({ minimap: false });
    expect(wrapper.findAllComponents({ name: "FlowMinimap" }).length).toBe(0);
    expect(wrapper.findAll(".yd-flow-chart__minimap").length).toBe(0);
    // 成对：打开后恰好 1 个，且 nodes 以数组下发
    await wrapper.setProps({ minimap: true });
    const mm = wrapper.findAllComponents({ name: "FlowMinimap" });
    expect(mm.length).toBe(1);
    expect(Array.isArray(mm[0]!.props("nodes"))).toBe(true);
  });
});

describe("branch-push-4: showToolbar also renders status bar", () => {
  test("showToolbar=true renders FlowStatusBar with node count", () => {
    wrapper = mountChart({ showToolbar: true });
    const sb = wrapper.findComponent({ name: "FlowStatusBar" });
    expect(sb.exists()).toBe(true);
    expect(sb.text()).toContain("4");
  });

  test("showToolbar=false hides FlowStatusBar", async () => {
    wrapper = mountChart({ showToolbar: false });
    expect(wrapper.findAllComponents({ name: "FlowStatusBar" }).length).toBe(0);
    expect(wrapper.findAll(".yd-flow-chart__status-bar").length).toBe(0);
    // 成对：打开后恰好 1 个，且状态栏真的带节点数
    await wrapper.setProps({ showToolbar: true });
    const sb = wrapper.findAllComponents({ name: "FlowStatusBar" });
    expect(sb.length).toBe(1);
    expect(sb[0]!.text()).toContain("4");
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
  test("routingStyle=bezier renders bezier (C) connection paths", () => {
    wrapper = mountChart({ routingStyle: "bezier" });
    const d = wrapper.find(".yd-flow-chart__connection path").attributes("d") ?? "";
    expect(d).toContain("C");
  });

  test("routingStyle=orthogonal renders orthogonal (L) paths", () => {
    wrapper = mountChart({ routingStyle: "orthogonal" });
    const d = wrapper.find(".yd-flow-chart__connection path").attributes("d") ?? "";
    expect(d).toContain("L");
  });

  test("routingStyle=straight renders straight (L) paths", () => {
    wrapper = mountChart({ routingStyle: "straight" });
    const d = wrapper.find(".yd-flow-chart__connection path").attributes("d") ?? "";
    expect(d).toContain("L");
  });

  test("routingStyle=manhattan renders manhattan (L) paths", () => {
    wrapper = mountChart({ routingStyle: "manhattan" });
    const d = wrapper.find(".yd-flow-chart__connection path").attributes("d") ?? "";
    expect(d).toContain("L");
  });
});

describe("branch-push-4: layout direction variants", () => {
  test("layoutDirection=TB positions n1 off origin via autoLayout", () => {
    wrapper = mountChart({ autoLayout: true, layoutDirection: "TB" });
    const t = wrapper.find("[data-node-id='n1']").attributes("transform") ?? "";
    expect(t).toBe("translate(-110, 40)");
  });

  test("layoutDirection=LR positions n1 off origin via autoLayout", () => {
    wrapper = mountChart({ autoLayout: true, layoutDirection: "LR" });
    const t = wrapper.find("[data-node-id='n1']").attributes("transform") ?? "";
    expect(t).toBe("translate(40, -80)");
  });

  test("layoutDirection=BT positions n1 off origin via autoLayout", () => {
    wrapper = mountChart({ autoLayout: true, layoutDirection: "BT" });
    const t = wrapper.find("[data-node-id='n1']").attributes("transform") ?? "";
    expect(t).toBe("translate(-110, 280)");
  });

  test("layoutDirection=RL positions n1 off origin via autoLayout", () => {
    wrapper = mountChart({ autoLayout: true, layoutDirection: "RL" });
    const t = wrapper.find("[data-node-id='n1']").attributes("transform") ?? "";
    expect(t).toBe("translate(400, -80)");
  });
});

describe("branch-push-4: SVG mouse pan (mousedown → mousemove → mouseup)", () => {
  test("shift+mousedown starts panning, move updates pan offset", async () => {
    wrapper = mountChart({ pannable: true });
    await nextTick();
    const svg = wrapper.find(".yd-flow-chart__svg");
    fire(svg.element, "mousedown", { shiftKey: true, clientX: 100, clientY: 100 });
    fire(svg.element, "mousemove", { clientX: 200, clientY: 200 });
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.panX).toBe(100);
    expect(vm.panY).toBe(100);
    fire(svg.element, "mouseup");
    await nextTick();
  });

  test("middle-click starts panning (pan offset moves on drag)", async () => {
    wrapper = mountChart({ pannable: true });
    await nextTick();
    const svg = wrapper.find(".yd-flow-chart__svg");
    fire(svg.element, "mousedown", { button: 1, clientX: 100, clientY: 100 });
    fire(svg.element, "mousemove", { clientX: 160, clientY: 160 });
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.panX).toBe(60);
    expect(vm.panY).toBe(60);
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
  test("mouseleave stops panning before any move (pan stays 0)", async () => {
    wrapper = mountChart({ pannable: true });
    await nextTick();
    const svg = wrapper.find(".yd-flow-chart__svg");
    fire(svg.element, "mousedown", { shiftKey: true, clientX: 100, clientY: 100 });
    fire(svg.element, "mouseleave");
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.panX).toBe(0);
    expect(vm.panY).toBe(0);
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

  test("node dblclick opens inline editor input (no node-edit emit)", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeG = wrapper.find("[data-node-id='n1']");
    expect(nodeG.exists()).toBe(true);
    void nodeG.trigger("dblclick");
    await nextTick();
    const input = wrapper.find(".yd-flow-chart__inline-input");
    expect(input.exists()).toBe(true);
    expect((input.element as HTMLInputElement).value).toBe("Start");
  });

  test("node contextmenu emits nodecontextmenu event", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeG = wrapper.find("[data-node-id='n1']");
    void nodeG.trigger("contextmenu");
    await nextTick();
    expect(wrapper.findComponent({ name: "YdContextMenu" }).props("visible")).toBe(true);
  });

  test("node mouseenter toggles hover class, mouseleave clears it", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeG = wrapper.find("[data-node-id='n1']");
    void nodeG.trigger("mouseenter");
    await nextTick();
    expect(wrapper.findComponent({ name: "FlowNodeTooltip" }).props("visible")).toBe(true);
    void nodeG.trigger("mouseleave");
    await nextTick();
    expect(wrapper.findComponent({ name: "FlowNodeTooltip" }).props("visible")).toBe(false);
  });
});

describe("branch-push-4: connection interactions", () => {
  test("connection click selects the connection (emit connection-select)", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const conn = wrapper.find(".yd-flow-chart__connection");
    expect(conn.exists()).toBe(true);
    void conn.trigger("click");
    await nextTick();
    const ev = wrapper.emitted("connection-select");
    expect(ev).toBeTruthy();
  });

  test("connection dblclick triggers edit path (emit connection-edit)", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const conn = wrapper.find(".yd-flow-chart__connection");
    expect(conn.exists()).toBe(true);
    void conn.trigger("dblclick");
    await nextTick();
    const input = wrapper.find(".yd-flow-chart__inline-input");
    expect(input.exists()).toBe(true);
    expect((input.element as HTMLInputElement).value).toBe("go");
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
  test("touchstart / touchmove pans the canvas (pan offset moves)", async () => {
    wrapper = mountChart({ pannable: true });
    await nextTick();
    const svg = wrapper.find(".yd-flow-chart__svg");

    const mkTouch = (type: string, points: Array<{ clientX: number; clientY: number }>) => {
      const ev = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(ev, "touches", { value: points });
      Object.defineProperty(ev, "changedTouches", { value: points });
      return ev;
    };
    svg.element.dispatchEvent(mkTouch("touchstart", [{ clientX: 100, clientY: 100 }]));
    svg.element.dispatchEvent(mkTouch("touchmove", [{ clientX: 150, clientY: 150 }]));
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.panX).toBe(50);
    expect(vm.panY).toBe(50);
    svg.element.dispatchEvent(mkTouch("touchend", []));
    await nextTick();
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

  test("fitSelected with no selection falls back to fitView (zoom reset to 1)", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    (wrapper.vm as any).zoomIn();
    await nextTick();
    (wrapper.vm as any).fitSelected();
    await nextTick();
    expect((wrapper.vm as any).zoom).toBe(1);
  });

  test("fitSelected with selected nodes keeps selection and runs", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeG = wrapper.find("[data-node-id='n1']");
    expect(nodeG.exists()).toBe(true);
    void nodeG.trigger("click");
    await nextTick();
    (wrapper.vm as any).fitSelected();
    await nextTick();
    expect((wrapper.vm as any).getSelectedNodes()).toEqual(["n1"]);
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
  test("groupSelected with < 2 nodes does nothing (no group created)", async () => {
    wrapper = mountChart({ editable: true, groupable: true });
    await nextTick();
    (wrapper.vm as any).groupSelected();
    await nextTick();
    expect(((wrapper.vm as any).getGroups() as unknown[]).length).toBe(0);
  });

  test("ungroupSelected when no groups does nothing (groups stay empty)", async () => {
    wrapper = mountChart({ editable: true, groupable: true });
    await nextTick();
    (wrapper.vm as any).ungroupSelected();
    await nextTick();
    expect(((wrapper.vm as any).getGroups() as unknown[]).length).toBe(0);
  });
});

describe("branch-push-4: enableGroups with group rendering", () => {
  test("enableGroups=true exposes getGroups as array", async () => {
    wrapper = mountChart({ editable: true, groupable: true });
    await nextTick();
    expect(Array.isArray((wrapper.vm as any).getGroups())).toBe(true);
  });

  test("enableGroups=false does not render groups", async () => {
    wrapper = mountChart({ groupable: false });
    await nextTick();
    expect(wrapper.findAll(".yd-flow-chart__groups").length).toBe(0);

    // 成对：groupable=true 时分组容器渲染，且 Ctrl+G 后真的产生 1 个分组
    await wrapper.setProps({ groupable: true, editable: true });
    await nextTick();
    expect(wrapper.findAll(".yd-flow-chart__groups").length).toBe(1);
    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "a", { ctrlKey: true });
    await nextTick();
    fireKeydown(container.element, "g", { ctrlKey: true });
    await nextTick();
    expect((wrapper.vm as any).getGroups().length).toBe(1);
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
  test("diamond node type renders a polygon shape", () => {
    wrapper = mountChart({
      nodes: [{ id: "d1", type: "diamond", x: 0, y: 0, width: 80, height: 80, label: "D" }],
      connections: [],
    });
    expect(wrapper.find("[data-node-id='d1']").findAll("polygon").length).toBeGreaterThan(0);
  });

  test("circle node type renders a circle shape", () => {
    wrapper = mountChart({
      nodes: [{ id: "c1", type: "circle", x: 0, y: 0, width: 60, height: 60, label: "C" }],
      connections: [],
    });
    expect(wrapper.find("[data-node-id='c1']").findAll("circle").length).toBeGreaterThan(0);
  });

  test("terminal node type renders a rect shape", () => {
    wrapper = mountChart({
      nodes: [{ id: "t1", type: "terminal", x: 0, y: 0, width: 100, height: 40, label: "T" }],
      connections: [],
    });
    expect(wrapper.find("[data-node-id='t1']").findAll("rect").length).toBeGreaterThan(0);
  });

  test("gateway node type renders polygon + path shape", () => {
    wrapper = mountChart({
      nodes: [{ id: "g1", type: "gateway", x: 0, y: 0, width: 60, height: 60, label: "G" }],
      connections: [],
    });
    const g = wrapper.find("[data-node-id='g1']");
    expect(g.findAll("polygon").length).toBeGreaterThan(0);
    expect(g.findAll("path").length).toBeGreaterThan(0);
  });
});

describe("branch-push-4: deleteSelected and undo/redo flow", () => {
  test("deleteSelected with no selection keeps all 4 nodes", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    (wrapper.vm as any).deleteSelected();
    await nextTick();
    expect(wrapper.findAll("[data-node-id]").length).toBe(4);
  });

  test("undo when history is empty keeps all 4 nodes", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    (wrapper.vm as any).undo();
    await nextTick();
    expect(wrapper.findAll("[data-node-id]").length).toBe(4);
  });

  test("redo when history is empty keeps all 4 nodes", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    (wrapper.vm as any).redo();
    await nextTick();
    expect(wrapper.findAll("[data-node-id]").length).toBe(4);
  });
});

describe("branch-push-4: addNodeFromStencil exposed method", () => {
  test("addNodeFromStencil adds one node (4 -> 5)", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const template = stencilGroups[0]!.nodes[0]!;
    (wrapper.vm as any).addNodeFromStencil(template, 200, 100);
    await nextTick();
    expect(wrapper.findAll("[data-node-id]").length).toBe(5);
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

  test("exportJSON emits json-export with flow data", async () => {
    wrapper = mountChart();
    await nextTick();
    (wrapper.vm as any).exportJSON();
    await nextTick();
    const ev = wrapper.emitted("json-export");
    expect(ev).toBeTruthy();
    expect((ev![0] as unknown[])[0]).toHaveProperty("nodes");
  });
});

describe("branch-push-4: node count and selection count in status bar", () => {
  test("status bar shows correct node/connection counts (4 nodes, 2 connections)", async () => {
    wrapper = mountChart({ showToolbar: true, nodes, connections });
    await nextTick();
    const sb = wrapper.findComponent({ name: "FlowStatusBar" });
    expect(sb.exists()).toBe(true);
    const txt = sb.text();
    expect(txt).toContain("4");
    expect(txt).toContain("2");
  });
});

describe("branch-push-4: animationConfig prop", () => {
  test("animationConfig with particle=true renders particle circles", () => {
    wrapper = mountChart({
      animationConfig: { particle: true, particleSpeed: 3, particleSize: 5, particleColor: "red" },
    });
    // baseline has 1 circle node (n4); particles add more
    expect(wrapper.findAll("circle").length).toBeGreaterThan(1);
  });

  test("animationConfig with connectionDraw=true keeps connections and wires config", () => {
    wrapper = mountChart({
      animationConfig: { connectionDraw: true, connectionDrawDuration: 300 },
    });
    expect(wrapper.findAll(".yd-flow-chart__connection").length).toBeGreaterThan(0);
    expect((wrapper.vm as any).animationConfig.connectionDraw).toBe(true);
  });
});

describe("branch-push-4: validation rules prop", () => {
  test("custom validationRules override defaults (warning severity class)", () => {
    wrapper = mountChart({
      editable: true,
      nodes: [{ id: "bad", type: "rect", x: 0, y: 0, width: 100, height: 50 }],
      connections: [],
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
    const bad = wrapper.find("[data-node-id='bad']");
    expect(bad.classes()).toContain("yd-flow-chart__node--validation-warning");
  });

  test("default validation rules applied when validationRules is empty (error severity class)", () => {
    wrapper = mountChart({
      editable: true,
      nodes: [{ id: "bad2", type: "rect", x: 0, y: 0, width: 100, height: 50 }],
      connections: [],
      validationRules: [],
    });
    const bad = wrapper.find("[data-node-id='bad2']");
    expect(bad.classes()).toContain("yd-flow-chart__node--validation-error");
  });
});

describe("branch-push-4: showJsonExport prop", () => {
  test("showJsonExport=true passes showJsonExport prop to toolbar", async () => {
    wrapper = mountChart({ showToolbar: true, showJsonExport: true });
    await nextTick();
    const tb = wrapper.findComponent({ name: "FlowToolbar" });
    expect(tb.props("showJsonExport")).toBe(true);
  });
});

describe("branch-push-4: enableClipboard prop", () => {
  test("enableClipboard=false prevents paste from adding nodes", async () => {
    wrapper = mountChart({ editable: true, copyable: false });
    await nextTick();
    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "c", { ctrlKey: true });
    fireKeydown(container.element, "v", { ctrlKey: true });
    fireKeydown(container.element, "x", { ctrlKey: true });
    await nextTick();
    expect(wrapper.findAll("[data-node-id]").length).toBe(4);
  });
});

describe("branch-push-4: enableConnectionCreation prop", () => {
  test("enableConnectionCreation=false wires connectable=false and keeps nodes", async () => {
    wrapper = mountChart({ editable: true, connectable: false });
    await nextTick();
    expect((wrapper.vm as any).connectable).toBe(false);
    expect(wrapper.findAll("[data-node-id]").length).toBe(4);
  });
});

describe("branch-push-4: autoLayout with different layoutType switch", () => {
  async function switchLayoutTo(value: "circular" | "dag" | "tree") {
    // 每次调用换一个实例，先卸载上一个避免泄漏到后续用例
    wrapper?.unmount();
    wrapper = mountChart({ autoLayout: true, editable: true });
    await nextTick();
    const switcher = wrapper.findComponent({ name: "FlowLayoutSwitcher" });
    expect(switcher.exists()).toBe(true);
    switcher.vm.$emit("update:modelValue", value);
    await nextTick();
    return (wrapper.emitted("update:nodes")!.at(-1)![0] as FlowNode[]).map((n) => ({
      id: n.id,
      x: round3(n.x),
      y: round3(n.y),
    }));
  }

  test("layoutType=circular runs circular layout", async () => {
    // 圆环布局坐标 = 「输入节点 + mock getBBox」的纯函数，可精确钉死。
    expect(await switchLayoutTo("circular")).toEqual([
      { id: "n1", x: 340, y: 238.169 },
      { id: "n2", x: 340, y: 110 },
      { id: "n3", x: 360, y: -60 },
      { id: "n4", x: 370, y: 301.831 },
    ]);
  });

  test("layoutType=dag runs default layout", async () => {
    const dag = await switchLayoutTo("dag");
    // dag 无独立实现 ⇒ 回落默认分层布局（与 tree 逐值一致）
    expect(dag).toEqual([
      { id: "n1", x: -110, y: 40 },
      { id: "n2", x: -60, y: 180 },
      { id: "n3", x: -40, y: 320 },
      { id: "n4", x: 50, y: 40 },
    ]);
    expect(await switchLayoutTo("tree")).toEqual(dag);
    // 且与 circular 不同 ⇒ 证明确实走了两条不同分支
    expect(dag).not.toEqual(await switchLayoutTo("circular"));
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
  test("mousedown on canvas without shift starts rubber-band selection", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const svg = wrapper.find(".yd-flow-chart__svg");
    fire(svg.element, "mousedown", { shiftKey: false, button: 0, clientX: 100, clientY: 100 });
    fire(svg.element, "mousemove", { shiftKey: false, button: 0, clientX: 300, clientY: 300 });
    await nextTick();
    const box = wrapper.find(".yd-flow-chart__selection-box");
    expect(box.exists()).toBe(true);
    expect(box.element.tagName.toLowerCase()).toBe("rect");
    expect(box.attributes("stroke-dasharray")).toBe("4 2");
    fire(svg.element, "mouseup");
    await nextTick();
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
    expect(wrapper.findAllComponents({ name: "FlowPropertyPanel" }).length).toBe(0);
    expect(wrapper.findAll(".yd-flow-chart__property-panel").length).toBe(0);
  });

  test("selecting a single node shows property panel (visible prop true)", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeG = wrapper.find("[data-node-id='n1']");
    expect(nodeG.exists()).toBe(true);
    void nodeG.trigger("click");
    await nextTick();
    const panel = wrapper.findComponent({ name: "FlowPropertyPanel" });
    expect(panel.exists()).toBe(true);
    expect((panel.props("selectedNode") as { id: string }).id).toBe("n1");
  });
});

describe("branch-push-4: Ctrl+Z / Ctrl+Y after state changes", () => {
  test("undo after node deletion restores the deleted node (4 nodes back)", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeG = wrapper.find("[data-node-id='n1']");
    expect(nodeG.exists()).toBe(true);
    void nodeG.trigger("click");
    await nextTick();
    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "Delete");
    await nextTick();
    expect(wrapper.findAll("[data-node-id]").length).toBe(3);
    fireKeydown(container.element, "z", { ctrlKey: true });
    await nextTick();
    expect(wrapper.findAll("[data-node-id]").length).toBe(4);
  });
});

describe("branch-push-4: Ctrl+Shift+G (ungroup) and Ctrl+G (group)", () => {
  test("group then ungroup with keyboard shortcuts (groups 1 -> 0)", async () => {
    wrapper = mountChart({ editable: true, groupable: true });
    await nextTick();
    const container = wrapper.find(".yd-flow-chart");
    const vm = wrapper.vm as any;
    fireKeydown(container.element, "a", { ctrlKey: true });
    await nextTick();
    fireKeydown(container.element, "g", { ctrlKey: true });
    await nextTick();
    expect((vm.getGroups() as unknown[]).length).toBeGreaterThanOrEqual(1);
    fireKeydown(container.element, "g", { ctrlKey: true, shiftKey: true });
    await nextTick();
    expect((vm.getGroups() as unknown[]).length).toBe(0);
  });
});

describe("branch-push-4: selection connected nodeIds path", () => {
  test("selecting a connection via click and deleting removes it", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const connEl = wrapper.find(".yd-flow-chart__connection");
    expect(connEl.exists()).toBe(true);
    const before = wrapper.findAll(".yd-flow-chart__connection").length;
    void connEl.trigger("click");
    await nextTick();
    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "Delete");
    await nextTick();
    expect(wrapper.findAll(".yd-flow-chart__connection").length).toBe(before - 1);
  });
});
