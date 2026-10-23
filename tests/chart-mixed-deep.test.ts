import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdChartPie from "../src/components/data-display/chart/chart-pie.vue";
import YdChartDonut from "../src/components/data-display/chart/chart-donut.vue";
import YdChartFunnel from "../src/components/data-display/chart/chart-funnel.vue";
import YdChartHeatmap from "../src/components/data-display/chart/chart-heatmap.vue";
import YdChartTree from "../src/components/data-display/chart/chart-tree.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdChartPie deep", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("roseType renders rose chart", async () => {
    w = mount(YdChartPie, {
      props: {
        roseType: true,
        data: [
          { label: "A", value: 10 },
          { label: "B", value: 20 },
        ],
      },
    });
    await nextTick();
    expect(w.find(".yd-chart-pie__slice").exists()).toBe(true);
    const slices = w.findAll(".yd-chart-pie__slice");
    expect(slices).toHaveLength(2);
  });

  test("showLabelLine renders label lines", async () => {
    w = mount(YdChartPie, {
      props: {
        showLabelLine: true,
        data: [
          { label: "A", value: 10 },
          { label: "B", value: 20 },
        ],
      },
    });
    await nextTick();
    const polylines = w.findAll("polyline");
    expect(polylines.length).toBeGreaterThanOrEqual(2);
  });

  test("showLabelLine false hides label lines", async () => {
    w = mount(YdChartPie, {
      props: {
        showLabelLine: false,
        data: [{ label: "A", value: 10 }],
      },
    });
    await nextTick();
    expect(w.findAll("polyline")).toHaveLength(0);
  });

  test("showPercent false hides percent", async () => {
    w = mount(YdChartPie, {
      props: {
        showPercent: false,
        data: [{ label: "A", value: 10 }],
      },
    });
    await nextTick();
    const texts = w.findAll("text").map((el) => el.text());
    expect(texts.every((t) => !t.includes("%"))).toBe(true);
  });

  test("labelFontSize prop", async () => {
    w = mount(YdChartPie, {
      props: {
        labelFontSize: 14,
        data: [{ label: "A", value: 10 }],
      },
    });
    await nextTick();
    const label = w.find("text");
    expect(label.attributes("font-size")).toBe("14");
  });

  test("labelColor prop", async () => {
    w = mount(YdChartPie, {
      props: {
        labelColor: "#ff0000",
        data: [{ label: "A", value: 10 }],
      },
    });
    await nextTick();
    const label = w.find("text");
    expect(label.attributes("fill")).toBe("#ff0000");
  });
});

describe("YdChartDonut deep", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("innerRadius creates donut", async () => {
    w = mount(YdChartDonut, {
      props: {
        innerRadius: 0.6,
        data: [{ label: "A", value: 10 }],
      },
    });
    await nextTick();
    expect(w.find(".yd-chart-donut__slice").exists()).toBe(true);
    const path = w.find("path");
    expect(path.attributes("d")).toContain("M");
  });

  test("centerText renders in center", async () => {
    w = mount(YdChartDonut, {
      props: {
        centerText: "Total",
        data: [{ label: "A", value: 10 }],
      },
    });
    await nextTick();
    const texts = w.findAll("text").map((el) => el.text());
    expect(texts).toContain("Total");
  });

  test("center slot renders as HTML overlay instead of inside SVG <text>", async () => {
    w = mount(YdChartDonut, {
      props: { centerText: "Total", data: [{ label: "A", value: 10 }] },
      slots: { center: '<div class="custom-center">3,526</div>' },
    });
    await nextTick();
    // SVG <text> 里不能嵌块级 HTML：SSR 直出会被浏览器重排，导致 hydration mismatch。
    expect(w.find(".yd-chart-donut__center .custom-center").exists()).toBe(true);
    expect(w.findAll("text").some((el) => el.text().includes("3,526"))).toBe(false);
  });

  test("centerFontSize prop", async () => {
    w = mount(YdChartDonut, {
      props: {
        centerText: "Hello",
        centerFontSize: 24,
        data: [{ label: "A", value: 10 }],
      },
    });
    await nextTick();
    const centerText = w.findAll("text").find((el) => el.text().includes("Hello"));
    expect(centerText?.attributes("font-size")).toBe("24");
  });

  test("centerColor prop", async () => {
    w = mount(YdChartDonut, {
      props: {
        centerText: "X",
        centerColor: "#ff0000",
        data: [{ label: "A", value: 10 }],
      },
    });
    await nextTick();
    const centerText = w.findAll("text").find((el) => el.text() === "X");
    expect(centerText?.attributes("fill")).toBe("#ff0000");
  });

  test("roseType renders rose donut", async () => {
    w = mount(YdChartDonut, {
      props: {
        roseType: true,
        data: [
          { label: "A", value: 10 },
          { label: "B", value: 20 },
        ],
      },
    });
    await nextTick();
    const slices = w.findAll(".yd-chart-donut__slice");
    expect(slices).toHaveLength(2);
  });
});

describe("YdChartFunnel deep", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("sort desc sorts by value descending", async () => {
    w = mount(YdChartFunnel, {
      props: {
        sort: "desc",
        data: [
          { label: "A", value: 10 },
          { label: "B", value: 50 },
        ],
      },
    });
    await nextTick();
    const stages = w.findAll(".yd-chart-funnel__stage");
    expect(stages).toHaveLength(2);
    expect(stages[0].attributes("fill")).toBe(w.vm.$props.colors[0]);
  });

  test("sort asc sorts ascending", async () => {
    w = mount(YdChartFunnel, {
      props: {
        sort: "asc",
        data: [
          { label: "A", value: 50 },
          { label: "B", value: 10 },
        ],
      },
    });
    await nextTick();
    expect(w.findAll(".yd-chart-funnel__stage")).toHaveLength(2);
  });

  test("align left aligns left", async () => {
    w = mount(YdChartFunnel, {
      props: {
        align: "left",
        data: [
          { label: "A", value: 100 },
          { label: "B", value: 50 },
        ],
      },
    });
    await nextTick();
    const polygon = w.find("polygon");
    const points = polygon.attributes("points") || "";
    expect(points).toContain("0,");
  });

  test("align right aligns right", async () => {
    w = mount(YdChartFunnel, {
      props: {
        align: "right",
        data: [
          { label: "A", value: 100 },
          { label: "B", value: 50 },
        ],
      },
    });
    await nextTick();
    expect(w.find(".yd-chart-funnel__stage").exists()).toBe(true);
  });

  test("stageOpacity prop", async () => {
    w = mount(YdChartFunnel, {
      props: {
        stageOpacity: 0.5,
        data: [{ label: "A", value: 100 }],
      },
    });
    await nextTick();
    const stage = w.find(".yd-chart-funnel__stage");
    expect(stage.attributes("opacity")).toBe("0.5");
  });
});

describe("YdChartHeatmap deep", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("showVisualMap renders legend", async () => {
    w = mount(YdChartHeatmap, {
      props: {
        showVisualMap: true,
        columns: ["A", "B"],
        data: [
          { x: "A", y: "B", value: 10 },
          { x: "B", y: "B", value: 20 },
        ],
      },
    });
    await nextTick();
    const svg = w.find("svg").html();
    expect(svg).toContain("vm-grad");
  });

  test("colorScale diverging", async () => {
    w = mount(YdChartHeatmap, {
      props: {
        colorScale: "diverging",
        columns: ["X"],
        data: [{ x: "X", y: "Y", value: 5 }],
      },
    });
    await nextTick();
    expect(w.find(".yd-chart-heatmap__cell").exists()).toBe(true);
  });

  test("colorScale custom with customColors", async () => {
    w = mount(YdChartHeatmap, {
      props: {
        colorScale: "custom",
        customColors: ["#ff0000", "#00ff00"],
        columns: ["X"],
        data: [{ x: "X", y: "Y", value: 5 }],
      },
    });
    await nextTick();
    expect(w.find(".yd-chart-heatmap__cell").exists()).toBe(true);
  });
});

describe("YdChartTree deep", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("drillable enables drill mode", async () => {
    w = mount(YdChartTree, {
      props: {
        drillable: true,
        data: {
          name: "root",
          children: [
            {
              name: "branch",
              children: [
                { name: "leaf1", value: 10 },
                { name: "leaf2", value: 20 },
              ],
            },
          ],
        },
      },
    });
    await nextTick();
    expect(w.find(".yd-chart-tree").exists()).toBe(true);
    expect(w.find(".yd-chart-tree__node--drillable").exists()).toBe(true);
  });

  test("padding prop", async () => {
    w = mount(YdChartTree, {
      props: {
        padding: 20,
        data: {
          name: "root",
          children: [{ name: "child", value: 10 }],
        },
      },
    });
    await nextTick();
    const g = w.find("g");
    expect(g.attributes("transform")).toContain("20, 20");
  });

  test("highlightedIndex highlights node", async () => {
    w = mount(YdChartTree, {
      props: {
        highlightedIndex: 0,
        data: {
          name: "root",
          children: [{ name: "child", value: 10 }],
        },
      },
    });
    await nextTick();
    expect(w.find(".yd-chart-tree__node--highlighted").exists()).toBe(true);
  });
});
