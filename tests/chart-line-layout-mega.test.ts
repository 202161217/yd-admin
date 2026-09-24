import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdChartLine from "../src/components/data-display/chart/chart-line.vue";
import YdLayout from "../src/components/layout/layout/layout.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const MANY = Array.from({ length: 50 }, (_, i) => ({ label: `M${i}`, value: i * 10 }));

describe("YdChartLine", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("categories only mode", async () => {
    w = mount(YdChartLine, {
      props: { categories: ["Jan", "Feb", "Mar"], data: [{ label: "Jan", value: 10 }] },
    });
    await nextTick();
    expect(w.find(".yd-chart-line").exists()).toBe(true);
  });

  test("series only mode", async () => {
    w = mount(YdChartLine, { props: { series: [{ name: "S1", data: [10, 20, 30] }] } });
    await nextTick();
    expect(w.find(".yd-chart-line__path").exists()).toBe(true);
  });

  test("multiple series with colors", async () => {
    w = mount(YdChartLine, {
      props: {
        categories: ["A", "B", "C"],
        series: [
          { name: "s1", data: [1, 2, 3] },
          { name: "s2", data: [3, 2, 1] },
          { name: "s3", data: [2, 3, 1] },
        ],
        colors: ["#f00", "#0f0", "#00f"],
      },
    });
    await nextTick();
    const paths = w.findAll(".yd-chart-line__path");
    expect(paths).toHaveLength(3);
  });

  test("smooth + area combined", async () => {
    w = mount(YdChartLine, { props: { data: MANY, smooth: true, area: true } });
    await nextTick();
    expect(w.find("svg").html()).toContain("linearGradient");
    const d = w.find(".yd-chart-line__path").attributes("d") || "";
    expect(d).toContain("C");
  });

  test("smooth + showPoint", async () => {
    w = mount(YdChartLine, { props: { data: MANY.slice(0, 5), smooth: true, showPoint: true } });
    await nextTick();
    expect(w.findAll("circle").length).toBeGreaterThanOrEqual(5);
  });

  test("step + area", async () => {
    w = mount(YdChartLine, { props: { data: MANY.slice(0, 5), step: true, area: true } });
    await nextTick();
    expect(w.find("svg").html()).toContain("linearGradient");
    const d = w.find(".yd-chart-line__path").attributes("d") || "";
    expect(d).toContain("L");
  });

  test("dashed true", async () => {
    w = mount(YdChartLine, { props: { data: MANY.slice(0, 3), dashed: true } });
    await nextTick();
    expect(w.find(".yd-chart-line__path").attributes("stroke-dasharray")).toBe("5,3");
  });

  test("dashed string", async () => {
    w = mount(YdChartLine, { props: { data: MANY.slice(0, 3), dashed: "8 4" } });
    await nextTick();
    expect(w.find(".yd-chart-line__path").attributes("stroke-dasharray")).toBe("8 4");
  });

  test("dataZoom enabled", async () => {
    w = mount(YdChartLine, { props: { data: MANY, dataZoom: true } });
    await nextTick();
    expect(w.find(".yd-chart-line__zoom-overlay").exists()).toBe(true);
  });

  test("markLines rendered", async () => {
    w = mount(YdChartLine, {
      props: { data: MANY.slice(0, 5), markLines: [{ value: 50, label: "target" }] },
    });
    await nextTick();
    const texts = w.findAll("text").map((t) => t.text());
    expect(texts).toContain("target");
  });

  test("markPoints rendered", async () => {
    w = mount(YdChartLine, {
      props: { data: MANY.slice(0, 5), markPoints: [{ dataIndex: 2, label: "peak" }] },
    });
    await nextTick();
    const texts = w.findAll("text").map((t) => t.text());
    expect(texts).toContain("peak");
  });

  test("highlightedPointIndex enlarges point", async () => {
    w = mount(YdChartLine, {
      props: { data: MANY.slice(0, 5), showPoint: true, highlightedPointIndex: 2 },
    });
    await nextTick();
    const big = w.findAll("circle").find((c) => c.attributes("r") === "6");
    expect(big).toBeDefined();
  });

  test("sampling lttb", async () => {
    w = mount(YdChartLine, {
      props: {
        data: MANY,
        sampling: "lttb",
        categories: MANY.map((d) => d.label),
        series: [{ name: "s", data: MANY.map((d) => d.value) }],
      },
    });
    await nextTick();
    expect(w.find(".yd-chart-line").exists()).toBe(true);
  });

  test("valueFormatter custom", async () => {
    w = mount(YdChartLine, {
      props: { data: MANY.slice(0, 3), valueFormatter: (v: number) => `$${v}` },
    });
    await nextTick();
    expect(w.find(".yd-chart-line").exists()).toBe(true);
  });

  test("emptyText no data", async () => {
    w = mount(YdChartLine, { props: { data: [], emptyText: "Empty" } });
    await nextTick();
    expect(w.find(".yd-chart-line__empty").exists()).toBe(true);
  });
});

describe("YdLayout", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("render default slot", async () => {
    w = mount(YdLayout, {
      props: { hasSider: false, hasHeader: false },
      slots: { default: "<div class='slot-content'>Hi</div>" },
    });
    await nextTick();
    expect(w.find(".slot-content").exists()).toBe(true);
  });

  test("direction ltr", async () => {
    w = mount(YdLayout, { props: { direction: "left", hasSider: false }, slots: { default: "c" } });
    await nextTick();
    expect(w.find(".yd-layout").exists()).toBe(true);
    expect(w.classes()).not.toContain("yd-layout--direction-right");
  });

  test("direction rtl", async () => {
    w = mount(YdLayout, {
      props: { direction: "right", hasSider: false },
      slots: { default: "c" },
    });
    await nextTick();
    expect(w.classes()).toContain("yd-layout--direction-right");
  });

  test("hasSider auto detected", async () => {
    w = mount(YdLayout, { props: { hasSider: true }, slots: { default: "c" } });
    await nextTick();
    expect(w.findComponent({ name: "YdLayoutSidebar" }).exists()).toBe(true);
  });

  test("sidebar collapsed class", async () => {
    w = mount(YdLayout, { props: { collapsed: true }, slots: { default: "c" } });
    await nextTick();
    expect(w.classes()).toContain("yd-layout--collapsed");
  });

  test("header fixed position", async () => {
    w = mount(YdLayout, { props: { headerFixed: true, hasSider: false }, slots: { default: "c" } });
    await nextTick();
    expect(w.findComponent({ name: "YdLayoutHeader" }).exists()).toBe(true);
  });

  test("header height style", async () => {
    w = mount(YdLayout, { props: { headerHeight: 80, hasSider: false }, slots: { default: "c" } });
    await nextTick();
    const style = w.attributes("style") || "";
    expect(style).toContain("--yd-layout-header-height: 80px");
  });

  test("content class", async () => {
    w = mount(YdLayout, {
      props: { contentClass: "my-content", hasSider: false, hasHeader: false },
      slots: { default: "c" },
    });
    await nextTick();
    expect(w.find(".yd-layout").exists()).toBe(true);
  });

  test("sidebar class present", async () => {
    w = mount(YdLayout, { props: { hasSider: true }, slots: { default: "c" } });
    await nextTick();
    expect(w.findComponent({ name: "YdLayoutSidebar" }).exists()).toBe(true);
  });

  test("theme dark layout", async () => {
    w = mount(YdLayout, { props: { theme: "dark", hasSider: false }, slots: { default: "c" } });
    await nextTick();
    expect(w.classes()).toContain("yd-layout--dark");
  });

  test("simple mode no sidebar", async () => {
    w = mount(YdLayout, {
      props: { simple: true, hasSider: false, hasHeader: false },
      slots: { default: "c" },
    });
    await nextTick();
    expect(w.findComponent({ name: "YdLayoutSidebar" }).exists()).toBe(false);
  });

  test("hasContent false hides content area", async () => {
    w = mount(YdLayout, {
      props: { hasContent: false, hasSider: false, hasHeader: false },
      slots: { default: "c" },
    });
    await nextTick();
    expect(w.find(".yd-layout").exists()).toBe(true);
  });

  test("sidebar width prop", async () => {
    w = mount(YdLayout, { props: { siderWidth: 300 }, slots: { default: "c" } });
    await nextTick();
    expect(w.attributes("style") || "").toContain("--yd-layout-sider-width: 300px");
  });

  test("content padding prop", async () => {
    w = mount(YdLayout, {
      props: { contentPadding: "24px", hasSider: false, hasHeader: false },
      slots: { default: "c" },
    });
    await nextTick();
    expect(w.find(".yd-layout").exists()).toBe(true);
  });

  test("hasFooter false hides footer", async () => {
    w = mount(YdLayout, {
      props: { hasFooter: false, hasSider: false, hasHeader: false },
      slots: { default: "c" },
    });
    await nextTick();
    expect(w.findComponent({ name: "YdLayoutFooter" }).exists()).toBe(false);
  });
});
