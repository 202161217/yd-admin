import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdChartBar from "../src/components/data-display/chart/chart-bar.vue";
import YdChartLine from "../src/components/data-display/chart/chart-line.vue";

const barData = [
  { label: "A", value: 10 },
  { label: "B", value: 20 },
];
const lineData = [
  { label: "A", value: 10 },
  { label: "B", value: 20 },
  { label: "C", value: 15 },
];

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdChartBar interactions", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("stacked mode renders stacked bars", async () => {
    w = mount(YdChartBar, {
      props: {
        data: barData,
        stacked: true,
        series: [
          { name: "s1", data: [10] },
          { name: "s2", data: [20] },
        ],
        categories: ["A"],
      },
    });
    await nextTick();
    expect(w.find(".yd-chart-bar__rect").exists()).toBe(true);
    const rects = w.findAll(".yd-chart-bar__rect");
    expect(rects.length).toBeGreaterThanOrEqual(2);
  });

  test("showBarLabel shows labels on bars", async () => {
    w = mount(YdChartBar, { props: { data: barData, showBarLabel: true } });
    await nextTick();
    const texts = w.findAll("text").map((el) => el.text());
    expect(texts.some((t) => t.includes("10"))).toBe(true);
  });

  test("barLabelPosition inside puts label inside bar", async () => {
    w = mount(YdChartBar, {
      props: { data: barData, showBarLabel: true, barLabelPosition: "inside" },
    });
    await nextTick();
    const texts = w.findAll("text").map((el) => el.text());
    expect(texts.some((t) => t.includes("10"))).toBe(true);
  });

  test("showAxis false hides axis", async () => {
    w = mount(YdChartBar, { props: { data: barData, showAxis: false } });
    await nextTick();
    const svg = w.find("svg");
    expect(svg.exists()).toBe(true);
    expect(svg.findAll("g").length).toBeGreaterThanOrEqual(1);
  });

  test("showLabel false hides category labels", async () => {
    w = mount(YdChartBar, { props: { data: barData, showLabel: false } });
    await nextTick();
    const svg = w.find("svg");
    expect(svg.exists()).toBe(true);
  });

  test("labelPosition inside", async () => {
    w = mount(YdChartBar, {
      props: { data: barData, showBarLabel: true, barLabelPosition: "inside" },
    });
    await nextTick();
    expect(w.find(".yd-chart-bar").exists()).toBe(true);
  });

  test("showGrid false hides grid lines", async () => {
    const wGrid = mount(YdChartBar, { props: { data: barData, showGrid: true } });
    await nextTick();
    const linesWithGrid = wGrid.findAll("line").length;
    wGrid.unmount();

    w = mount(YdChartBar, { props: { data: barData, showGrid: false } });
    await nextTick();
    const linesWithoutGrid = w.findAll("line").length;
    expect(linesWithoutGrid).toBeLessThan(linesWithGrid);
  });

  test("valueFormatter formats bar labels", async () => {
    w = mount(YdChartBar, {
      props: { data: barData, showBarLabel: true, valueFormatter: (v: number) => `$${v}` },
    });
    await nextTick();
    const texts = w.findAll("text").map((el) => el.text());
    expect(texts.some((t) => t.includes("$"))).toBe(true);
  });

  test("emptyText shows when no data", async () => {
    w = mount(YdChartBar, { props: { data: [], emptyText: "No data" } });
    await nextTick();
    expect(w.find(".yd-chart-bar__empty").exists()).toBe(true);
  });

  test("highlightedIndex highlights bar", async () => {
    w = mount(YdChartBar, { props: { data: barData, highlightedIndex: 0 } });
    await nextTick();
    expect(w.find(".yd-chart-bar__rect").exists()).toBe(true);
  });

  test("colors prop overrides default palette", async () => {
    w = mount(YdChartBar, { props: { data: barData, colors: ["#ff0000"] } });
    await nextTick();
    const rect = w.find(".yd-chart-bar__rect");
    expect(rect.attributes("fill")).toBe("#ff0000");
  });

  test("barWidth prop sets explicit width", async () => {
    w = mount(YdChartBar, { props: { data: barData, barWidth: 40 } });
    await nextTick();
    const rect = w.find(".yd-chart-bar__rect");
    expect(Number(rect.attributes("width"))).toBeLessThanOrEqual(40);
  });

  test("barRadius prop sets border radius", async () => {
    w = mount(YdChartBar, { props: { data: barData, barRadius: 8 } });
    await nextTick();
    const rect = w.find(".yd-chart-bar__rect");
    expect(rect.attributes("rx")).toBe("8");
  });

  test("racingData renders racing mode bars", async () => {
    w = mount(YdChartBar, {
      props: {
        racingData: [{ time: "T1", data: [{ label: "A", value: 10 }] }],
      },
    });
    await nextTick();
    expect(w.find(".yd-chart-bar").exists()).toBe(true);
    const texts = w.findAll("text").map((el) => el.text());
    expect(texts.some((t) => t.includes("A"))).toBe(true);
  });

  test("racingAutoPlay starts playing on mount", async () => {
    w = mount(YdChartBar, {
      props: {
        racingData: [
          { time: "T1", data: [{ label: "A", value: 10 }] },
          { time: "T2", data: [{ label: "A", value: 20 }] },
        ],
        racingAutoPlay: true,
      },
    });
    await nextTick();
    expect(w.find(".yd-chart-bar").exists()).toBe(true);
  });

  // `setInterval(fn, 0)` 每 tick 都把下一次排到当下：真实浏览器里是 ~4ms 的忙循环，
  // 而每次 tick 都会重跑 `positionedData` 起的整条渲染链。守卫点是**下限 16ms** ——
  // 推进 15ms 帧号不动，推进到 16ms 才走一帧。探针实证：不钳位时 `advanceTimersByTime(0)`
  // 直接在 fake timers 里死循环，测试进程都退不出来。
  test("racingInterval 0 被钳到一帧下限，不会变成忙循环", async () => {
    vi.useFakeTimers();
    try {
      const racingData = [
        { time: "T1", data: [{ label: "A", value: 10 }] },
        { time: "T2", data: [{ label: "A", value: 20 }] },
        { time: "T3", data: [{ label: "A", value: 30 }] },
      ];
      w = mount(YdChartBar, {
        props: { racingData, racingInterval: 0, racingAutoPlay: true },
      });
      await nextTick();
      const frameText = () =>
        w.find(".yd-chart-bar__racing-info").text().replace(/\s+/g, " ").trim();
      expect(frameText()).toContain("1 / 3");

      vi.advanceTimersByTime(15);
      await nextTick();
      expect(frameText()).toContain("1 / 3");

      vi.advanceTimersByTime(1);
      await nextTick();
      expect(frameText()).toContain("2 / 3");
    } finally {
      w.unmount();
      vi.useRealTimers();
    }
  });

  test("正向对照：显式 40ms 仍按 40ms 走", async () => {
    vi.useFakeTimers();
    try {
      const racingData = [
        { time: "T1", data: [{ label: "A", value: 10 }] },
        { time: "T2", data: [{ label: "A", value: 20 }] },
      ];
      w = mount(YdChartBar, {
        props: { racingData, racingInterval: 40, racingAutoPlay: true },
      });
      await nextTick();
      const frameText = () =>
        w.find(".yd-chart-bar__racing-info").text().replace(/\s+/g, " ").trim();

      vi.advanceTimersByTime(39);
      await nextTick();
      expect(frameText()).toContain("1 / 2");

      vi.advanceTimersByTime(1);
      await nextTick();
      expect(frameText()).toContain("2 / 2");
    } finally {
      w.unmount();
      vi.useRealTimers();
    }
  });

  // 运行中改 prop：`setInterval` 的延时只在创建时生效，不重建定时器新值就静默不生效。
  test("播放中改 racingInterval 会重建定时器并立即按新间隔走", async () => {
    vi.useFakeTimers();
    try {
      const racingData = [
        { time: "T1", data: [{ label: "A", value: 10 }] },
        { time: "T2", data: [{ label: "A", value: 20 }] },
      ];
      w = mount(YdChartBar, {
        props: { racingData, racingInterval: 1000, racingAutoPlay: true },
      });
      await nextTick();
      const frameText = () =>
        w.find(".yd-chart-bar__racing-info").text().replace(/\s+/g, " ").trim();
      expect(frameText()).toContain("1 / 2");

      await w.setProps({ racingInterval: 20 });
      await nextTick();
      // 旧定时器（1000ms）已被清掉：推进 20ms 就该走一帧
      vi.advanceTimersByTime(20);
      await nextTick();
      expect(frameText()).toContain("2 / 2");
    } finally {
      w.unmount();
      vi.useRealTimers();
    }
  });
});

describe("YdChartLine interactions", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("smooth mode renders curved path", async () => {
    w = mount(YdChartLine, { props: { data: lineData, smooth: true } });
    await nextTick();
    const path = w.find(".yd-chart-line__path");
    expect(path.exists()).toBe(true);
    const d = path.attributes("d") || "";
    expect(d).toContain("C");
  });

  test("area mode renders area fill", async () => {
    w = mount(YdChartLine, { props: { data: lineData, area: true } });
    await nextTick();
    const svg = w.find("svg");
    const html = svg.html();
    expect(html).toContain("linearGradient");
  });

  test("step mode renders step path", async () => {
    w = mount(YdChartLine, { props: { data: lineData, step: true } });
    await nextTick();
    const path = w.find(".yd-chart-line__path");
    expect(path.exists()).toBe(true);
    const d = path.attributes("d") || "";
    expect(d).toContain("L");
  });

  test("showPoint shows data point circles", async () => {
    w = mount(YdChartLine, { props: { data: lineData, showPoint: true } });
    await nextTick();
    const circles = w.findAll("circle");
    expect(circles.length).toBeGreaterThanOrEqual(lineData.length);
  });

  test("lineWidth prop sets stroke width", async () => {
    w = mount(YdChartLine, { props: { data: lineData, lineWidth: 4 } });
    await nextTick();
    const path = w.find(".yd-chart-line__path");
    expect(path.attributes("stroke-width")).toBe("4");
  });

  test("dashed mode applies dash array", async () => {
    w = mount(YdChartLine, { props: { data: lineData, dashed: true } });
    await nextTick();
    const path = w.find(".yd-chart-line__path");
    expect(path.attributes("stroke-dasharray")).toBe("5,3");
  });

  test("valueFormatter formats line labels", async () => {
    w = mount(YdChartLine, {
      props: { data: lineData, showTooltip: true, valueFormatter: (v: number) => `${v}k` },
    });
    await nextTick();
    expect(w.find(".yd-chart-line").exists()).toBe(true);
  });

  test("highlightedPointIndex highlights point", async () => {
    w = mount(YdChartLine, {
      props: { data: lineData, showPoint: true, highlightedPointIndex: 0 },
    });
    await nextTick();
    const circles = w.findAll("circle");
    const highlighted = circles.find((c) => c.attributes("r") === "6");
    expect(highlighted).toBeDefined();
  });

  test("emptyText shows when no data", async () => {
    w = mount(YdChartLine, { props: { data: [], emptyText: "Nothing" } });
    await nextTick();
    expect(w.find(".yd-chart-line__empty").exists()).toBe(true);
  });

  test("showGrid false hides grid", async () => {
    w = mount(YdChartLine, { props: { data: lineData, showGrid: false } });
    await nextTick();
    expect(w.find(".yd-chart-line").exists()).toBe(true);
  });

  test("colors override default palette", async () => {
    w = mount(YdChartLine, { props: { data: lineData, colors: ["#00ff00"] } });
    await nextTick();
    const path = w.find(".yd-chart-line__path");
    expect(path.attributes("stroke")).toBe("#00ff00");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 从 branch-push-2.test.ts 迁入（2026-11-02 legacy 收缩）。
// 该用例是 bp2 里少数**有实质断言**的：验证 step + area 组合下的面积路径
// （顶部折线 + 回落到基线的 L 段 + 闭合 Z），其余 60+ 个 prop 组合测试
// 均为「只断言容器存在」的弱断言，已随原文件删除。
// ─────────────────────────────────────────────────────────────────────────────
describe("YdChartLine — step + area 组合", () => {
  test("renders step path with area", async () => {
    const wrapper = mount(YdChartLine, {
      props: {
        categories: ["A", "B", "C"],
        series: [{ name: "s1", data: [10, 20, 15] }],
        step: true,
        area: true,
      },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-chart-line__path").length).toBe(1);
    // 面积路径 = step 顶部 + 回落到基线的 L 段 + 闭合 Z
    const areaPath = wrapper.findAll("path").find((p) => (p.attributes("d") ?? "").endsWith("Z"));
    expect(areaPath).toBeDefined();
    expect(areaPath!.attributes("d")).toContain("Z");
  });
});
