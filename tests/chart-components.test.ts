import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdChartBar from "../src/components/data-display/chart/chart-bar.vue";
import YdChartLine from "../src/components/data-display/chart/chart-line.vue";
import YdChartTree from "../src/components/data-display/chart/chart-tree.vue";
import YdChartHeatmap from "../src/components/data-display/chart/chart-heatmap.vue";
import YdChartPie from "../src/components/data-display/chart/chart-pie.vue";
import YdChartDonut from "../src/components/data-display/chart/chart-donut.vue";
import YdChartFunnel from "../src/components/data-display/chart/chart-funnel.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdChartBar", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("renders with series data", async () => {
    w = mount(YdChartBar, {
      props: { categories: ["A", "B"], series: [{ name: "s1", data: [10, 20] }] },
    });
    await nextTick();
    expect(w.find(".yd-chart-bar").exists()).toBe(true);
    expect(w.find(".yd-chart-bar__rect").exists()).toBe(true);
  });

  test("renders with shorthand data", async () => {
    w = mount(YdChartBar, { props: { data: [{ label: "A", value: 10 }] } });
    await nextTick();
    expect(w.find(".yd-chart-bar").exists()).toBe(true);
  });

  test("shows empty state without data", async () => {
    w = mount(YdChartBar);
    await nextTick();
    expect(w.find(".yd-chart-bar__empty").exists()).toBe(true);
  });
});

describe("YdChartLine", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("renders with series data", async () => {
    w = mount(YdChartLine, {
      props: { categories: ["A", "B"], series: [{ name: "s1", data: [10, 20] }] },
    });
    await nextTick();
    expect(w.find(".yd-chart-line").exists()).toBe(true);
    expect(w.find(".yd-chart-line__path").exists()).toBe(true);
  });

  test("renders with shorthand data", async () => {
    w = mount(YdChartLine, { props: { data: [{ label: "A", value: 10 }] } });
    await nextTick();
    expect(w.find(".yd-chart-line").exists()).toBe(true);
  });

  test("shows empty state without data", async () => {
    w = mount(YdChartLine);
    await nextTick();
    expect(w.find(".yd-chart-line__empty").exists()).toBe(true);
  });
});

describe("YdChartTree", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("renders with tree data", async () => {
    w = mount(YdChartTree, {
      props: { data: { name: "root", children: [{ name: "child", value: 10 }] } },
    });
    await nextTick();
    expect(w.find(".yd-chart-tree").exists()).toBe(true);
    expect(w.find(".yd-chart-tree__node").exists()).toBe(true);
  });

  test("shows empty state without data", async () => {
    w = mount(YdChartTree);
    await nextTick();
    expect(w.find(".yd-chart-tree__empty").exists()).toBe(true);
  });

  test("renders root node when no children", async () => {
    w = mount(YdChartTree, { props: { data: { name: "leaf" } } });
    await nextTick();
    expect(w.find(".yd-chart-tree").exists()).toBe(true);
  });
});

describe("YdChartHeatmap", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("renders with columns and rows", async () => {
    w = mount(YdChartHeatmap, {
      props: { columns: ["A", "B"], rows: [{ name: "R1", data: [1, 2] }] },
    });
    await nextTick();
    expect(w.find(".yd-chart-heatmap").exists()).toBe(true);
    expect(w.find(".yd-chart-heatmap__cell").exists()).toBe(true);
  });

  test("renders with shorthand data", async () => {
    w = mount(YdChartHeatmap, { props: { columns: ["A"], data: [{ x: "A", y: "B", value: 10 }] } });
    await nextTick();
    expect(w.find(".yd-chart-heatmap").exists()).toBe(true);
  });

  test("shows empty state without data", async () => {
    w = mount(YdChartHeatmap);
    await nextTick();
    expect(w.find(".yd-chart-heatmap__empty").exists()).toBe(true);
  });
});

describe("YdChartPie", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("renders with data", async () => {
    w = mount(YdChartPie, {
      props: {
        data: [
          { label: "A", value: 10 },
          { label: "B", value: 20 },
        ],
      },
    });
    await nextTick();
    expect(w.find(".yd-chart-pie").exists()).toBe(true);
    expect(w.find(".yd-chart-pie__slice").exists()).toBe(true);
  });

  test("shows empty state without data", async () => {
    w = mount(YdChartPie);
    await nextTick();
    expect(w.find(".yd-chart-pie__empty").exists()).toBe(true);
  });

  test("renders correct number of slices", async () => {
    w = mount(YdChartPie, {
      props: {
        data: [
          { label: "A", value: 10 },
          { label: "B", value: 20 },
          { label: "C", value: 30 },
        ],
      },
    });
    await nextTick();
    expect(w.findAll(".yd-chart-pie__slice")).toHaveLength(3);
  });
});

describe("YdChartDonut", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("renders with data", async () => {
    w = mount(YdChartDonut, { props: { data: [{ label: "A", value: 10 }] } });
    await nextTick();
    expect(w.find(".yd-chart-donut").exists()).toBe(true);
    expect(w.find(".yd-chart-donut__slice").exists()).toBe(true);
  });

  test("shows empty state without data", async () => {
    w = mount(YdChartDonut);
    await nextTick();
    expect(w.find(".yd-chart-donut__empty").exists()).toBe(true);
  });

  test("renders center text", async () => {
    w = mount(YdChartDonut, { props: { data: [{ label: "A", value: 10 }], centerText: "Total" } });
    await nextTick();
    const texts = w.findAll("text").map((el) => el.text());
    expect(texts).toContain("Total");
  });
});

describe("YdChartFunnel", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("renders with data", async () => {
    w = mount(YdChartFunnel, {
      props: {
        data: [
          { label: "A", value: 100 },
          { label: "B", value: 50 },
        ],
      },
    });
    await nextTick();
    expect(w.find(".yd-chart-funnel").exists()).toBe(true);
    expect(w.find(".yd-chart-funnel__stage").exists()).toBe(true);
  });

  test("shows empty state without data", async () => {
    w = mount(YdChartFunnel);
    await nextTick();
    expect(w.find(".yd-chart-funnel__empty").exists()).toBe(true);
  });

  test("renders correct number of stages", async () => {
    w = mount(YdChartFunnel, {
      props: {
        data: [
          { label: "A", value: 100 },
          { label: "B", value: 50 },
          { label: "C", value: 20 },
        ],
      },
    });
    await nextTick();
    expect(w.findAll(".yd-chart-funnel__stage")).toHaveLength(3);
  });
});
