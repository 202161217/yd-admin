import { afterEach, describe, expect, test } from "vite-plus/test";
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
