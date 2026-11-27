/**
 * use-chart 测试 — CSS 变量颜色、比例尺、tooltip 定位、SVG 绘制与动画。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { ref } from "vue";
import {
  getChartBorderColor,
  getChartTextColor,
  getChartTextSubtle,
  getChartBgColor,
  getChartTooltipBg,
  getChartTooltipBorder,
  getChartGridColor,
  getChartPrimaryColor,
  getChartPrimaryAlpha,
  getChartErrorColor,
  getDefaultColors,
  getHeatmapColors,
  getDivergingColors,
  useTooltipPosition,
  useChart,
} from "../src/components/data-display/chart/composables/use-chart";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.documentElement.style.removeProperty("--yd-color-primary");
  document.documentElement.style.removeProperty("--yd-color-primary-alpha-25");
});

describe("chart CSS variable helpers", () => {
  test("return fallbacks when no CSS variables are defined", () => {
    expect(getChartBorderColor()).toBe("#e5e7eb");
    expect(getChartTextColor()).toBe("#6b7280");
    expect(getChartTextSubtle()).toBe("#9ca3af");
    expect(getChartBgColor()).toBe("#ffffff");
    expect(getChartTooltipBg()).toBe("#ffffff");
    expect(getChartTooltipBorder()).toBe("#e5e7eb");
    expect(getChartGridColor()).toBe("#f3f4f6");
    expect(getChartPrimaryColor()).toBe("#3b82f6");
    expect(getChartErrorColor()).toBe("#ef4444");
  });

  test("read CSS variables when defined", () => {
    document.documentElement.style.setProperty("--yd-color-primary", "#123456");
    expect(getChartPrimaryColor()).toBe("#123456");
    expect(getChartPrimaryAlpha(0.5)).toBe("rgba(18, 52, 86, 0.5)");
  });

  test("getChartPrimaryAlpha expands 3-digit hex shorthand", () => {
    document.documentElement.style.setProperty("--yd-color-primary", "#f00");
    expect(getChartPrimaryAlpha(0.5)).toBe("rgba(255, 0, 0, 0.5)");
  });

  test("getChartPrimaryAlpha never emits invalid channels for non-hex primaries", () => {
    document.documentElement.style.setProperty("--yd-color-primary", "rgb(255, 0, 0)");
    expect(getChartPrimaryAlpha(0.5)).not.toMatch(/NaN/);
    document.documentElement.style.setProperty("--yd-color-primary", "red");
    expect(getChartPrimaryAlpha(0.5)).not.toMatch(/NaN/);
  });

  test("getChartPrimaryAlpha prefers the alpha variable", () => {
    document.documentElement.style.setProperty(
      "--yd-color-primary-alpha-25",
      "rgba(1, 2, 3, 0.25)",
    );
    expect(getChartPrimaryAlpha(0.25)).toBe("rgba(1, 2, 3, 0.25)");
  });

  test("color palettes respect requested counts", () => {
    expect(getDefaultColors()).toHaveLength(10);
    expect(getDefaultColors(3)).toHaveLength(3);
    expect(getDefaultColors(3)[2]).toBe("#22c55e");
    expect(getHeatmapColors()).toHaveLength(5);
    expect(getDivergingColors()).toHaveLength(5);
  });
});

describe("useChart — scales", () => {
  test("createScale maps, inverts and ticks linear data", () => {
    const api = useChart(ref(null), ref(null));
    const scale = api.createScale([0, 10, 20], [0, 200]);
    expect(scale.map(10)).toBe(100);
    expect(scale.invert(100)).toBe(10);
    expect(scale.ticks(5)).toEqual([0, 4, 8, 12, 16, 20]);
  });

  test("createScale handles empty and flat data", () => {
    const api = useChart(ref(null), ref(null));
    expect(api.createScale([], [0, 200]).map(0.5)).toBe(100);
    // flat data → nice range [4, 6]
    expect(api.createScale([5, 5], [0, 200]).map(5)).toBe(100);
  });

  test("scale format switches units and precision", () => {
    const api = useChart(ref(null), ref(null));
    const scale = api.createScale([0, 1], [0, 1]);
    expect(scale.format(5)).toBe("5");
    expect(scale.format(1.5)).toBe("1.50");
    expect(scale.format(0.1234)).toBe("0.1234");
    expect(scale.format(15000)).toMatch(/^1\.5/);
    expect(scale.format(1e9)).toMatch(/^10\.0/);
  });

  test("createYScale maps against view height", () => {
    const api = useChart(ref(null), ref(null));
    const scale = api.createYScale([0, 10]);
    expect(scale.range[0]).toBe(api.viewHeight.value);
    expect(scale.range[1]).toBe(0);
  });

  test("createXScale picks linear for numbers and band for strings", () => {
    const api = useChart(ref(null), ref(null));
    const linear = api.createXScale([1, 2, 3]);
    expect("bandwidth" in linear).toBe(false);
    const band = api.createXScale(["a", "b", "c"]) as {
      bandwidth: number;
      map: (v: string) => number;
    };
    expect(band.bandwidth).toBeCloseTo(api.viewWidth.value / 3, 5);
    expect(band.map("b")).toBeCloseTo(api.viewWidth.value / 3, 5);
  });

  test("options merge defaults", () => {
    const api = useChart(ref(null), ref(null), { showLegend: true, width: 800 });
    expect(api.options.width).toBe(800);
    expect(api.options.showLegend).toBe(true);
    expect(api.options.animationDuration).toBe(300);
    expect(api.colors.value).toHaveLength(10);
    expect(api.width.value).toBe(800);
    expect(api.height.value).toBe(400);
    expect(api.viewWidth.value).toBe(800 - 20 - 50);
    expect(api.chartLeft.value).toBe(50);
    expect(api.chartTop.value).toBe(20);
  });
});

describe("useTooltipPosition", () => {
  function mockContainer() {
    const el = document.createElement("div");
    vi.spyOn(el, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 300,
      height: 200,
    } as DOMRect);
    return el;
  }

  test("no-op without a container rect", () => {
    const tp = useTooltipPosition(ref<HTMLElement | null>(null));
    tp.updatePosition({ clientX: 10, clientY: 10 } as MouseEvent);
    expect(tp.tooltipStyle.value).toEqual({ left: "0px", top: "0px" });
  });

  test("clamps tooltip within the container", () => {
    const tp = useTooltipPosition(ref(mockContainer()));
    tp.updatePosition({ clientX: 290, clientY: 50 } as MouseEvent);
    expect(tp.tooltipStyle.value.left).toBe("112px");
    tp.updatePosition({ clientX: 5, clientY: 5 } as MouseEvent);
    // tx = 5 + 12 = 17, ty = 5 - 12 → clamped to 4
    expect(tp.tooltipStyle.value.left).toBe("17px");
    expect(tp.tooltipStyle.value.top).toBe("4px");
  });

  test("showAt shows and mouse move only updates when visible", () => {
    const tp = useTooltipPosition(ref(mockContainer()));
    expect(tp.tooltipVisible.value).toBe(false);
    tp.handleMouseMove({ clientX: 100, clientY: 100 } as MouseEvent);
    expect(tp.tooltipStyle.value.left).toBe("0px");

    tp.showAt({ clientX: 10, clientY: 10 } as MouseEvent);
    expect(tp.tooltipVisible.value).toBe(true);
    expect(tp.tooltipStyle.value.left).toBe("22px");

    tp.handleMouseMove({ clientX: 20, clientY: 20 } as MouseEvent);
    expect(tp.tooltipStyle.value.left).toBe("32px");

    tp.handleMouseLeave();
    expect(tp.tooltipVisible.value).toBe(false);
    tp.hide();
    expect(tp.tooltipVisible.value).toBe(false);
  });
});

describe("useChart — SVG helpers & drawing", () => {
  function makeSvg() {
    return document.createElementNS("http://www.w3.org/2000/svg", "svg");
  }

  test("createSvgElement creates elements with attributes", () => {
    const api = useChart(ref(null), ref(null));
    const line = api.createSvgElement("line", { x1: 0, stroke: "#fff" });
    expect(line.tagName).toBe("line");
    expect(line.getAttribute("stroke")).toBe("#fff");
  });

  test("drawGrid appends one line per tick", () => {
    const api = useChart(ref(null), ref(null));
    const svg = makeSvg();
    api.drawGrid(svg, api.createScale([0, 10], [0, 100]));
    expect(svg.children.length).toBe(6);
  });

  test("drawAxis draws axes, ticks and labels（网格不再由它代画）", () => {
    const api = useChart(ref(null), ref(null));
    const svg = makeSvg();
    const band = api.createXScale(["a", "b"]);
    const y = api.createScale([0, 10], [0, 100]);
    api.drawAxis(svg, band, y, ["a", "b"]);
    // xline + yline + 2 band ticks + 2 labels + 6 y ticks + 6 labels
    // ⚠️ 网格线不在 drawAxis 里：chart-bar 自带 renderGrid，会画出第二遍完全重合的线
    expect(svg.children.length).toBe(2 + 4 + 12);

    // showGrid 对 drawAxis 的产物不再有任何影响（网格归调用方）
    const svg2 = makeSvg();
    const apiNoGrid = useChart(ref(null), ref(null), { showGrid: false });
    apiNoGrid.drawAxis(svg2, band, y, ["a", "b"]);
    expect(svg2.children.length).toBe(2 + 4 + 12);

    // showAxis=false ⇒ 只画网格的空壳也不该有：drawAxis 整体不产出任何元素
    const svg3 = makeSvg();
    const apiNoAxis = useChart(ref(null), ref(null), { showAxis: false });
    apiNoAxis.drawAxis(svg3, band, y, ["a", "b"]);
    expect(svg3.children.length).toBe(0);
  });

  test("drawAxis 的 showLabel / labelPosition 生效（类目文案可关、位置可配）", () => {
    const api = useChart(ref(null), ref(null));
    const band = api.createXScale(["a", "b"]);
    const y = api.createScale([0, 10], [0, 100]);

    const svgDefault = makeSvg();
    api.drawAxis(svgDefault, band, y, ["a", "b"]);
    const xLabelsDefault = svgDefault.querySelectorAll("text.yd-chart-axis-x-label");
    expect(xLabelsDefault.length).toBe(2);
    // 默认形态：轴外侧、旋转 -30°
    expect(xLabelsDefault[0]!.getAttribute("transform")).toContain("rotate(-30");

    const svgNoLabel = makeSvg();
    const apiNoLabel = useChart(ref(null), ref(null), { showLabel: false });
    apiNoLabel.drawAxis(svgNoLabel, band, y, ["a", "b"]);
    expect(svgNoLabel.querySelectorAll("text.yd-chart-axis-x-label").length).toBe(0);

    const svgInside = makeSvg();
    const apiInside = useChart(ref(null), ref(null), { labelPosition: "inside" });
    apiInside.drawAxis(svgInside, band, y, ["a", "b"]);
    const inside = svgInside.querySelectorAll("text.yd-chart-axis-x-label");
    expect(inside.length).toBe(2);
    expect(inside[0]!.getAttribute("transform")).toBeNull();
    expect(inside[0]!.getAttribute("text-anchor")).toBe("middle");
  });

  test("drawEmpty renders the empty text", () => {
    const api = useChart(ref(null), ref(null));
    const svg = makeSvg();
    api.drawEmpty(svg);
    expect(svg.children.length).toBe(1);
  });

  test("drawLegend renders items with and without toggles", () => {
    const api = useChart(ref(null), ref(null));
    const svg = makeSvg();
    const toggle = vi.fn();
    api.drawLegend(svg, [{ name: "A", color: "#000", active: true }], toggle);
    const group = svg.firstChild as SVGGElement;
    expect(group.children.length).toBe(3); // rect + text + hit area

    const svg2 = makeSvg();
    api.drawLegend(svg2, [{ name: "B", color: "#000", active: false }]);
    const group2 = svg2.firstChild as SVGGElement;
    expect(group2.children.length).toBe(2); // rect + text, no hit area
  });

  test("initLegend, toggleLegend and isSeriesHidden manage state", () => {
    const api = useChart(ref(null), ref(null));
    const items = api.initLegend(["a", "b"]);
    expect(items).toHaveLength(2);
    expect(api.legendItems.value).toHaveLength(2);
    expect(api.legendItems.value[0]).toMatchObject({ name: "a", active: true });

    expect(api.isSeriesHidden("a")).toBe(false);
    api.toggleLegend("a");
    expect(api.isSeriesHidden("a")).toBe(true);
    expect(api.legendItems.value[0]!.active).toBe(false);
    api.toggleLegend("a");
    expect(api.isSeriesHidden("a")).toBe(false);
    api.toggleLegend("missing");
  });

  test("setLoading and tooltip helpers", () => {
    const api = useChart(ref(null), ref(null));
    api.setLoading(true);
    expect(api.loading.value).toBe(true);
    expect(api.dataLoaded.value).toBe(false);

    api.showTooltip({ title: "t", items: [{ label: "l", value: "1", color: "#fff" }], x: 0, y: 0 });
    expect(api.tooltipData.value!.title).toBe("t");
    api.hideTooltip();
    expect(api.tooltipData.value).toBeNull();
  });
});

describe("useChart — animation & lifecycle", () => {
  test("animatePath sets dash animation when duration > 0", () => {
    const api = useChart(ref(null), ref(null), { animationDuration: 300 });
    const path = {
      getTotalLength: () => 100,
      getBoundingClientRect: () => ({}),
      style: {},
    } as unknown as SVGPathElement;
    api.animatePath(path);
    expect(path.style.strokeDasharray).toBe("100");
    expect(path.style.strokeDashoffset).toBe("0");
  });

  test("animatePath is a no-op with zero duration", () => {
    const api = useChart(ref(null), ref(null), { animationDuration: 0 });
    const getTotalLength = vi.fn();
    api.animatePath({ getTotalLength, style: {} } as unknown as SVGPathElement);
    expect(getTotalLength).not.toHaveBeenCalled();
  });

  test("transitionPath sets attribute immediately when disabled", () => {
    const api = useChart(ref(null), ref(null), { animationDuration: 0 });
    const setAttribute = vi.fn();
    api.transitionPath({ setAttribute, style: {} } as unknown as SVGPathElement, "M 0 0");
    expect(setAttribute).toHaveBeenCalledWith("d", "M 0 0");
  });

  test("transitionPath animates with a delayed attribute swap", () => {
    vi.useFakeTimers();
    const api = useChart(ref(null), ref(null), { animationDuration: 200 });
    const setAttribute = vi.fn();
    const path = { setAttribute, style: {} } as unknown as SVGPathElement;
    api.transitionPath(path, "M 1 1");
    expect(path.style.opacity).toBe("0");
    vi.advanceTimersByTime(100);
    expect(setAttribute).toHaveBeenCalledWith("d", "M 1 1");
    expect(path.style.opacity).toBe("1");
  });

  test("initResize observes the container and destroy disconnects", async () => {
    let roCallback: ResizeObserverCallback | null = null;
    const observe = vi.fn();
    const disconnect = vi.fn();
    class FakeResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        roCallback = cb;
      }
      observe() {
        observe();
      }
      disconnect() {
        disconnect();
      }
    }
    vi.stubGlobal("ResizeObserver", FakeResizeObserver as unknown as typeof ResizeObserver);

    const api = useChart(ref(null), ref(null));
    api.initResize(document.createElement("div"));
    expect(observe).toHaveBeenCalled();

    roCallback!(
      [{ contentRect: { width: 300, height: 200 } }] as never,
      FakeResizeObserver as never,
    );
    // resize 回调已合帧到 rAF —— 等一帧后落地
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    expect(api.width.value).toBe(300);
    expect(api.height.value).toBe(200);

    api.destroy();
    expect(disconnect).toHaveBeenCalled();

    api.initResize(null as unknown as HTMLElement);
  });
});

describe("useChart — transitionPath / animatePath 退化输入", () => {
  function makePath(): SVGPathElement {
    return document.createElementNS("http://www.w3.org/2000/svg", "path") as SVGPathElement;
  }

  test("pathEl 为空时直接返回，不抛错", () => {
    const api = useChart(ref(null), ref(null));
    // 旧写法把 `!pathEl` 与 `dur <= 0` 并进同一分支，空元素也会走进 setAttribute
    expect(() =>
      api.transitionPath(null as unknown as SVGPathElement, "M0,0 L1,1", 100),
    ).not.toThrow();
  });

  test("duration <= 0 时立即应用路径（无定时器）", () => {
    vi.useFakeTimers();
    const api = useChart(ref(null), ref(null));
    const el = makePath();
    api.transitionPath(el, "M0,0 L9,9", 0);
    expect(el.getAttribute("d")).toBe("M0,0 L9,9");
    expect(vi.getTimerCount()).toBe(0);
  });

  test("正常时长：先淡出，半程后换 d 并恢复不透明", () => {
    vi.useFakeTimers();
    const api = useChart(ref(null), ref(null));
    const el = makePath();
    api.transitionPath(el, "M0,0 L5,5", 200);
    expect(el.style.opacity).toBe("0");
    expect(el.getAttribute("d")).not.toBe("M0,0 L5,5");
    vi.advanceTimersByTime(100);
    expect(el.getAttribute("d")).toBe("M0,0 L5,5");
    expect(el.style.opacity).toBe("1");
  });

  test("destroy() 取消未生效的过渡定时器，不再改写 d / opacity", () => {
    vi.useFakeTimers();
    const api = useChart(ref(null), ref(null));
    const el = makePath();
    el.setAttribute("d", "M0,0 L1,1");
    api.transitionPath(el, "M0,0 L20,20", 300);
    expect(vi.getTimerCount()).toBe(1);

    api.destroy();
    expect(vi.getTimerCount()).toBe(0);

    // 旧实现没有清理：destroy 之后定时器照样触发，把已脱离文档的元素改成新路径
    vi.advanceTimersByTime(200);
    expect(el.getAttribute("d")).toBe("M0,0 L1,1");
    expect(el.style.opacity).toBe("0");
  });

  test("destroy() 后新的 transitionPath 仍可用（定时器集合被清空而非永久禁用）", () => {
    vi.useFakeTimers();
    const api = useChart(ref(null), ref(null));
    api.transitionPath(makePath(), "M0,0 L1,1", 200);
    api.destroy();

    const el = makePath();
    api.transitionPath(el, "M2,2 L3,3", 200);
    vi.advanceTimersByTime(100);
    expect(el.getAttribute("d")).toBe("M2,2 L3,3");
    expect(el.style.opacity).toBe("1");
  });

  test("animatePath 在 duration <= 0 时不动样式", () => {
    const api = useChart(ref(null), ref(null));
    const el = makePath();
    api.animatePath(el, 0);
    expect(el.style.strokeDasharray).toBe("");
  });
});
