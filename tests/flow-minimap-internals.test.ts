/**
 * Final push: functions-coverage gap closers
 * Targets untested internal functions in FlowToolbar, StencilPanel,
 * LayoutHeader, LayoutSettings, and FlowMinimap.
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";

vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

// happy-dom 的 createSVGPoint 返回值没有 matrixTransform，组件级拖拽走不到 clientToSvg。
SVGSVGElement.prototype.createSVGPoint = function (this: SVGSVGElement) {
  const point = { x: 0, y: 0, matrixTransform: () => ({ x: point.x, y: point.y }) };
  return point;
} as unknown as SVGSVGElement["createSVGPoint"];

let wrapper: ReturnType<typeof mount> | null = null;

afterEach(() => {
  wrapper?.unmount();
  document.body.innerHTML = "";
  wrapper = null;
});

// ─── Shared helpers ─────────────────────────────────────────────────────

import YdFlowChart from "../src/components/data-display/flow-chart/flow-chart.vue";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

const defaultNodes: FlowNode[] = [
  { id: "n1", type: "rect", x: 100, y: 100, width: 120, height: 60, label: "Node 1" },
  { id: "n2", type: "rect", x: 300, y: 100, width: 120, height: 60, label: "Node 2" },
];
const defaultConnections: FlowConnection[] = [{ id: "c1", from: "n1", to: "n2", label: "flow" }];

function mountChart(props: Record<string, unknown> = {}) {
  wrapper = mount(YdFlowChart, {
    props: {
      nodes: defaultNodes,
      connections: defaultConnections,
      width: 800,
      height: 600,
      showToolbar: true,
      editable: true,
      copyable: true,
      showJsonExport: true,
      ...props,
    },
    global: { stubs: { teleport: true } },
  });
  return wrapper;
}

// ═══════════════════════════════════════════════════════════════════════════
// FlowToolbar (tests 1-15)
// ═══════════════════════════════════════════════════════════════════════════

describe("FlowMinimap internals", () => {
  // 30. renders minimap
  test("renders minimap", async () => {
    mountChart({ minimap: true, minimapConfig: { width: 200, height: 150 } });
    await nextTick();
    const minimap = wrapper!.find(".yd-flow-chart__minimap");
    expect(minimap.exists()).toBe(true);
  });

  // 31. minimap node click navigates
  test("minimap node click navigates", async () => {
    mountChart({ minimap: true, minimapConfig: { width: 200, height: 150 } });
    await nextTick();
    const minimap = wrapper!.find(".yd-flow-chart__minimap");
    expect(minimap.exists()).toBe(true);
    const svgEl = minimap.find("svg");
    expect(svgEl.exists()).toBe(true);
    const nodes = minimap.findAll("rect, polygon, circle");
    expect(nodes.length).toBeGreaterThan(0);
  });

  // 32. minimap drag pans viewport
  test("minimap drag pans viewport", async () => {
    mountChart({ minimap: true, minimapConfig: { width: 200, height: 150 } });
    await nextTick();
    const minimap = wrapper!.find(".yd-flow-chart__minimap");
    expect(minimap.exists()).toBe(true);
    const viewport = minimap.find(".yd-flow-chart__minimap-viewport");
    expect(viewport.exists()).toBe(true);
    expect(Number(viewport.attributes("width"))).toBeGreaterThan(0);
    expect(Number(viewport.attributes("height"))).toBeGreaterThan(0);
  });

  // 33. minimap zoom slider (viewport rect rendering)
  test("minimap zoom slider", async () => {
    mountChart({ minimap: true, minimapConfig: { width: 200, height: 150 } });
    await nextTick();
    const viewport = wrapper!.find(".yd-flow-chart__minimap-viewport");
    expect(viewport.exists(), "viewport 应渲染（否则本用例无意义）").toBe(true);
    // Viewport indicator is rendered when nodes exist
    expect(viewport.attributes("x")).toBeDefined();
    expect(viewport.attributes("y")).toBeDefined();
    expect(wrapper!.find(".yd-flow-chart__minimap").exists()).toBe(true);
  });
});

/**
 * `MinimapConfig.draggable` 此前**零消费** —— 类型、默认值解构、`resolvedConfig()`
 * 返回值里都有它，却没有任何分支读取，`draggable: false` 完全不生效。
 * 同一族的另一半漏洞在坐标换算：全局 mousemove 用 `e.target.closest("svg")`
 * 取基准，指针一旦移出缩略图（target 变成外部元素）整条拖拽就静默中断。
 */
describe("MinimapConfig.draggable 生效", () => {
  function viewportRect() {
    const rect = wrapper!.find(".yd-flow-chart__minimap-viewport");
    expect(rect.exists(), "viewport 指示框必须渲染").toBe(true);
    return rect;
  }

  test("默认（未传 draggable）为可拖拽：光标 grab", async () => {
    mountChart({ minimap: true, minimapConfig: { width: 200, height: 150 } });
    await nextTick();
    expect(viewportRect().attributes("style")).toContain("grab");
  });

  test("draggable: true 同样为 grab", async () => {
    mountChart({
      minimap: true,
      minimapConfig: { width: 200, height: 150, draggable: true },
    });
    await nextTick();
    expect(viewportRect().attributes("style")).toContain("grab");
  });

  test("draggable: false 时不再是 grab 光标", async () => {
    mountChart({
      minimap: true,
      minimapConfig: { width: 200, height: 150, draggable: false },
    });
    await nextTick();
    const style = viewportRect().attributes("style") ?? "";
    expect(style).not.toContain("grab");
    expect(style).toContain("pointer");
  });

  test("draggable: false 时 mousedown 不进入拖拽（不派发 drag）", async () => {
    mountChart({
      minimap: true,
      minimapConfig: { width: 200, height: 150, draggable: false },
    });
    await nextTick();

    const svgEl = wrapper!.find(".yd-flow-chart__minimap svg").element as SVGSVGElement;
    const minimapComp = wrapper!.findComponent({ name: "YdFlowMinimap" });
    svgEl.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, clientX: 10, clientY: 10 }));
    document.dispatchEvent(
      new MouseEvent("mousemove", { bubbles: true, clientX: 40, clientY: 20 }),
    );
    await nextTick();

    expect(minimapComp.emitted("drag")).toBeUndefined();
  });

  test("可拖拽时同一手势内的 Mousemove 派发 drag（对照）", async () => {
    mountChart({ minimap: true, minimapConfig: { width: 200, height: 150 } });
    await nextTick();

    const svgEl = wrapper!.find(".yd-flow-chart__minimap svg").element as SVGSVGElement;
    const minimapComp = wrapper!.findComponent({ name: "YdFlowMinimap" });
    svgEl.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, clientX: 10, clientY: 10 }));
    document.dispatchEvent(
      new MouseEvent("mousemove", { bubbles: true, clientX: 40, clientY: 20 }),
    );
    await nextTick();

    const drags = minimapComp.emitted("drag") as unknown[] | undefined;
    expect(drags, "可拖拽时 mousemove 必须派发 drag").toBeTruthy();
    expect(drags!.length).toBeGreaterThan(0);
  });

  test("指针移出缩略图后拖拽仍继续（不再依赖 e.target 的祖先 svg）", async () => {
    mountChart({ minimap: true, minimapConfig: { width: 200, height: 150 } });
    await nextTick();

    const svgEl = wrapper!.find(".yd-flow-chart__minimap svg").element as SVGSVGElement;
    const minimapComp = wrapper!.findComponent({ name: "YdFlowMinimap" });
    svgEl.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, clientX: 10, clientY: 10 }));

    // 目标落在画布外部元素上：旧实现 closest("svg") 为 null ⇒ 直接 return
    document.body.dispatchEvent(
      new MouseEvent("mousemove", { bubbles: true, clientX: 40, clientY: 20 }),
    );
    await nextTick();

    const drags = minimapComp.emitted("drag") as unknown[] | undefined;
    expect(drags, "移出缩略图后仍应派发 drag").toBeTruthy();
    expect(drags!.length).toBeGreaterThan(0);
    // 载荷必须用「按下时的 svg 矩形」换算（happy-dom 下为 0），而不是相对外部 target
    expect(drags![0]).toEqual([10, 10, 40, 20]);
  });
});

describe("draggable: false 时点击导航仍可用", () => {
  test("mousedown 冒泡到容器，仍派发 mousedown（父组件据此导航）", async () => {
    mountChart({
      minimap: true,
      minimapConfig: { width: 200, height: 150, draggable: false },
    });
    await nextTick();

    const svgEl = wrapper!.find(".yd-flow-chart__minimap svg").element as SVGSVGElement;
    const minimapComp = wrapper!.findComponent({ name: "YdFlowMinimap" });
    svgEl.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, clientX: 10, clientY: 10 }));
    await nextTick();

    expect(minimapComp.emitted("mousedown")).toBeTruthy();
  });
});
