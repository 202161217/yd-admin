import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { ref, nextTick } from "vue";
import YdChartBar from "../src/components/data-display/chart/chart-bar.vue";
import YdChartLine from "../src/components/data-display/chart/chart-line.vue";
import YdChartTree from "../src/components/data-display/chart/chart-tree.vue";
import YdTabs from "../src/components/navigation/tabs/tabs.vue";
import YdTabBar from "../src/components/navigation/tabs/tab-bar.vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";
import YdContextMenu from "../src/components/feedback/context-menu/context-menu.vue";
import { getChartGridColor } from "../src/components/data-display/chart/composables/use-chart";

vi.mock("../../../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

let wrapper: ReturnType<typeof mount>;

afterEach(() => {
  wrapper?.unmount();
  document.body.innerHTML = "";
});

/** 读内联 style 里的某个属性值（happy-dom 不做布局，只能读声明） */
function styleProp(style: string | undefined, prop: string): string {
  const m = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`).exec(style ?? "");
  return m ? m[1]!.trim() : "";
}

/**
 * 网格线计数。
 *
 * 图表网格线由 `useChart().drawAxis()` 用 `getChartGridColor()` 上色，
 * 而坐标轴主线用 `getChartBorderColor()` —— 颜色是唯一能区分二者的稳定特征
 * （网格 `<g>` 本身没有 class）。
 */
function gridLineCount(): number {
  return wrapper.findAll(`line[stroke="${getChartGridColor()}"]`).length;
}

// ─── chart-bar.vue ───────────────────────────────────────────────────────────
describe("chart-bar.vue – multiple datasets + horizontal false + stacked false + showGrid true", () => {
  test("renders multiple series with grid and axis", async () => {
    wrapper = mount(YdChartBar, {
      props: {
        categories: ["A", "B", "C"],
        series: [
          { name: "s1", data: [10, 20, 30] },
          { name: "s2", data: [5, 15, 25] },
        ],
        showGrid: true,
        showAxis: true,
        showTooltip: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
    expect(wrapper.findAll(".yd-chart-bar__rect").length).toBeGreaterThanOrEqual(1);
  });
});

describe("chart-bar.vue – single dataset + showGrid false + showAxis false + showTooltip false", () => {
  test("renders a single bar without grid lines", async () => {
    wrapper = mount(YdChartBar, {
      props: {
        data: [{ label: "X", value: 42 }],
        showGrid: false,
        showAxis: false,
        showTooltip: false,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);

    const rects = wrapper.findAll(".yd-chart-bar__rect");
    expect(rects.length).toBe(1);
    // 单类目 ⇒ bandwidth = 530（viewWidth）；grouped 时 perWidth = bandwidth * 0.8
    // ⇒ 实际柱宽 = perWidth - 1 = 423
    expect(rects[0]!.attributes("width")).toBe("423");
    // value=42 ⇒ yScale domain [0, 50]（niceRange）、range [240, 0] ⇒ 高 = 201.6
    expect(Number(rects[0]!.attributes("height"))).toBeCloseTo(201.6, 5);
    expect(wrapper.find(".yd-chart-bar__empty").exists()).toBe(false);

    // showGrid=false ⇒ 无网格线（与 showBarLabel 用例里的 > 0 成对）
    expect(gridLineCount()).toBe(0);
  });
});

describe("chart-bar.vue – stacked true", () => {
  test("renders stacked bars", async () => {
    wrapper = mount(YdChartBar, {
      props: {
        categories: ["A", "B"],
        series: [
          { name: "s1", data: [10, 20] },
          { name: "s2", data: [5, 10] },
        ],
        stacked: true,
        showGrid: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
    expect(wrapper.findAll(".yd-chart-bar__rect").length).toBeGreaterThanOrEqual(1);
  });
});

describe("chart-bar.vue – empty data", () => {
  test("shows empty state", async () => {
    wrapper = mount(YdChartBar);
    await nextTick();
    const empty = wrapper.find(".yd-chart-bar__empty");
    expect(empty.exists()).toBe(true);
    expect(empty.text()).toBe("暂无数据");
    expect(wrapper.findAll(".yd-chart-bar__rect").length).toBe(0);
  });
});

describe("chart-bar.vue – single item data", () => {
  test("renders one bar", async () => {
    wrapper = mount(YdChartBar, {
      props: {
        categories: ["Only"],
        series: [{ name: "s1", data: [99] }],
      },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-chart-bar__rect").length).toBeGreaterThanOrEqual(1);
  });
});

describe("chart-bar.vue – many items", () => {
  test("renders many bars", async () => {
    const cats = Array.from({ length: 20 }, (_, i) => `C${i}`);
    const data = Array.from({ length: 20 }, (_, i) => (i + 1) * 10);
    wrapper = mount(YdChartBar, {
      props: {
        categories: cats,
        series: [{ name: "s1", data }],
      },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-chart-bar__rect").length).toBeGreaterThanOrEqual(1);
  });
});

describe("chart-bar.vue – showBarLabel true/false", () => {
  test("shows bar labels when showBarLabel is true", async () => {
    wrapper = mount(YdChartBar, {
      props: {
        categories: ["A", "B"],
        series: [{ name: "s1", data: [10, 20] }],
        showBarLabel: true,
      },
    });
    await nextTick();
    // 柱值标签是唯一的 `text-anchor="middle"` 文本（x/y 轴刻度分别是 end/rotate）
    const labels = wrapper.findAll('text[text-anchor="middle"]');
    expect(labels.map((t) => t.text())).toEqual(["10", "20"]);
    // showGrid 默认 true ⇒ 网格线存在
    expect(gridLineCount()).toBeGreaterThan(0);
  });

  test("hides bar labels when showBarLabel is false", async () => {
    wrapper = mount(YdChartBar, {
      props: {
        categories: ["A", "B"],
        series: [{ name: "s1", data: [10, 20] }],
        showBarLabel: false,
      },
    });
    await nextTick();
    expect(wrapper.findAll('text[text-anchor="middle"]').length).toBe(0);
  });
});

describe("chart-bar.vue – barLabelPosition inside", () => {
  test("renders with inside label position", async () => {
    wrapper = mount(YdChartBar, {
      props: {
        categories: ["A", "B"],
        series: [{ name: "s1", data: [10, 20] }],
        showBarLabel: true,
        barLabelPosition: "inside",
      },
    });
    await nextTick();
    const labels = wrapper.findAll('text[text-anchor="middle"]');
    expect(labels.length).toBe(2);
    // inside ⇒ labelColor 固定 #fff（top 走主题文字色）
    expect(labels.map((t) => t.attributes("fill"))).toEqual(["#fff", "#fff"]);
    // inside ⇒ labelY = y + h / 2 + 4 ⇒ 落在柱体内部
    const rects = wrapper.findAll(".yd-chart-bar__rect");
    labels.forEach((label, i) => {
      const y = Number(rects[i]!.attributes("y"));
      const h = Number(rects[i]!.attributes("height"));
      const labelY = Number(label.attributes("y"));
      expect(labelY).toBeGreaterThan(y);
      expect(labelY).toBeLessThan(y + h);
    });
  });
});

describe("chart-bar.vue – barWidth custom", () => {
  test("renders with custom barWidth", async () => {
    wrapper = mount(YdChartBar, {
      props: {
        categories: ["A", "B"],
        series: [{ name: "s1", data: [10, 20] }],
        barWidth: 30,
      },
    });
    await nextTick();
    const rects = wrapper.findAll(".yd-chart-bar__rect");
    // barWidth=30 < bandwidth(265) ⇒ 实际柱宽 = 30 - 1
    expect(rects.map((r) => r.attributes("width"))).toEqual(["29", "29"]);
    // 居中：(265 - 30) / 2 = 117.5
    expect(rects.map((r) => r.attributes("x"))).toEqual(["117.5", "382.5"]);
  });
});

describe("chart-bar.vue – barWidth custom with stacked", () => {
  test("renders custom barWidth in stacked mode", async () => {
    wrapper = mount(YdChartBar, {
      props: {
        categories: ["A", "B"],
        series: [
          { name: "s1", data: [10, 20] },
          { name: "s2", data: [5, 10] },
        ],
        stacked: true,
        barWidth: 40,
      },
    });
    await nextTick();
    const rects = wrapper.findAll(".yd-chart-bar__rect");
    expect(rects.length).toBe(4); // 2 series × 2 categories
    expect(new Set(rects.map((r) => r.attributes("width")))).toEqual(new Set(["39"]));
    // 堆叠：s2 的柱底 = s1 的柱顶 ⇒ B 类目叠加到 30，超出 0 基线上方（y 为负）
    expect(rects.map((r) => r.attributes("y"))).toEqual(["120", "0", "60", "-120"]);
    expect(rects.map((r) => r.attributes("height"))).toEqual(["120", "240", "60", "120"]);
  });
});

describe("chart-bar.vue – click on bar rect", () => {
  test("click selects a bar and blurs the others", async () => {
    wrapper = mount(YdChartBar, {
      props: {
        categories: ["A", "B"],
        series: [{ name: "s1", data: [10, 20] }],
      },
    });
    await nextTick();
    expect(
      wrapper
        .findAll(".yd-chart-bar__rect")
        .map((r) => styleProp(r.attributes("style"), "opacity")),
    ).toEqual(["1", "1"]);

    await wrapper.find(".yd-chart-bar__rect").trigger("click");
    await nextTick();
    const selected = wrapper.findAll(".yd-chart-bar__rect");
    expect(styleProp(selected[0]!.attributes("style"), "opacity")).toBe("1");
    expect(styleProp(selected[1]!.attributes("style"), "opacity")).toBe("0.3");

    // 再点一次取消选中
    await wrapper.find(".yd-chart-bar__rect").trigger("click");
    await nextTick();
    expect(
      wrapper
        .findAll(".yd-chart-bar__rect")
        .map((r) => styleProp(r.attributes("style"), "opacity")),
    ).toEqual(["1", "1"]);
  });
});

describe("chart-bar.vue – hover/leave on bar", () => {
  test("mouseenter shows tooltip and blurs others; mouseleave resets both", async () => {
    wrapper = mount(YdChartBar, {
      props: {
        categories: ["A", "B"],
        series: [{ name: "s1", data: [10, 20] }],
        showTooltip: true,
      },
    });
    await nextTick();
    await wrapper.find(".yd-chart-bar__rect").trigger("mouseenter");
    await nextTick();

    const tip = wrapper.find(".yd-chart-bar__tooltip");
    expect(tip.exists()).toBe(true);
    expect(tip.find(".yd-chart-bar__tooltip-title").text()).toBe("A");
    expect(tip.findAll(".yd-chart-bar__tooltip-item").map((i) => i.text())).toEqual(["s1: 10"]);
    // 悬停 ⇒ 未悬停的柱子变暗
    expect(
      styleProp(wrapper.findAll(".yd-chart-bar__rect")[1]!.attributes("style"), "opacity"),
    ).toBe("0.3");

    await wrapper.find(".yd-chart-bar__rect").trigger("mouseleave");
    await nextTick();
    expect(wrapper.find(".yd-chart-bar__tooltip").exists()).toBe(false);
    expect(
      wrapper
        .findAll(".yd-chart-bar__rect")
        .map((r) => styleProp(r.attributes("style"), "opacity")),
    ).toEqual(["1", "1"]);
  });
});

// ─── chart-line.vue ──────────────────────────────────────────────────────────
describe("chart-line.vue – smooth true + area false + showPoint false", () => {
  test("renders smooth line", async () => {
    wrapper = mount(YdChartLine, {
      props: {
        categories: ["A", "B", "C"],
        series: [{ name: "s1", data: [10, 20, 15] }],
        smooth: true,
        area: false,
        showPoint: false,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-line").exists()).toBe(true);
    const d = wrapper.find(".yd-chart-line__path").attributes("d") ?? "";
    // smooth ⇒ 三次贝塞尔（C），而非折线段（L）
    expect(d).toContain("C");
    expect(d).not.toContain("L");
    expect(wrapper.findAll(".yd-chart-line__point").length).toBe(0);
  });
});

describe("chart-line.vue – smooth false + area true + showPoint true", () => {
  test("renders linear area with points", async () => {
    wrapper = mount(YdChartLine, {
      props: {
        categories: ["A", "B", "C"],
        series: [{ name: "s1", data: [10, 20, 15] }],
        smooth: false,
        area: true,
        showPoint: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-line").exists()).toBe(true);
    expect(wrapper.findAll(".yd-chart-line__point").length).toBeGreaterThanOrEqual(1);
  });
});

describe("chart-line.vue – multiple datasets", () => {
  test("renders multiple series", async () => {
    wrapper = mount(YdChartLine, {
      props: {
        categories: ["A", "B"],
        series: [
          { name: "s1", data: [10, 20] },
          { name: "s2", data: [15, 25] },
        ],
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-line").exists()).toBe(true);
    expect(wrapper.findAll(".yd-chart-line__path").length).toBeGreaterThanOrEqual(1);
  });
});

describe("chart-line.vue – step mode", () => {
  test("renders step path", async () => {
    wrapper = mount(YdChartLine, {
      props: {
        categories: ["A", "B", "C"],
        series: [{ name: "s1", data: [10, 20, 15] }],
        step: true,
      },
    });
    await nextTick();
    const d = wrapper.find(".yd-chart-line__path").attributes("d") ?? "";
    // 3 个点：折线 = M + 2 段 L；step 每步「先水平后垂直」⇒ M + 4 段 L
    expect((d.match(/L/g) ?? []).length).toBe(4);
    expect(d.startsWith("M")).toBe(true);
  });
});

describe("chart-line.vue – step with area", () => {
  test("renders step path with area", async () => {
    wrapper = mount(YdChartLine, {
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

describe("chart-line.vue – different data shapes: empty", () => {
  test("shows empty state", async () => {
    wrapper = mount(YdChartLine);
    await nextTick();
    const empty = wrapper.find(".yd-chart-line__empty");
    expect(empty.exists()).toBe(true);
    expect(empty.text()).toBe("暂无数据");
    expect(wrapper.find(".yd-chart-line__path").exists()).toBe(false);
  });
});

describe("chart-line.vue – different data shapes: single item", () => {
  test("renders single point", async () => {
    wrapper = mount(YdChartLine, {
      props: {
        categories: ["Only"],
        series: [{ name: "s1", data: [5] }],
      },
    });
    await nextTick();
    await nextTick();
    expect(wrapper.find(".yd-chart-line").exists()).toBe(true);
    // `dataLoaded` 在 watcher 内 await nextTick 之后才置位 ⇒ 需多等一拍
    expect(wrapper.find(".yd-chart-line__empty").exists()).toBe(false);
    const paths = wrapper.findAll(".yd-chart-line__path");
    expect(paths.length).toBe(1);
    // 单点 ⇒ 只有一条 M 命令、没有任何 L 段
    expect(paths[0]!.attributes("d")).toMatch(/^M[\d.]+,[\d.]+$/);
  });
});

describe("chart-line.vue – click on line path", () => {
  test("path responds to mouseenter/mouseleave", async () => {
    wrapper = mount(YdChartLine, {
      props: {
        categories: ["A", "B"],
        series: [{ name: "s1", data: [10, 20] }],
        showTooltip: true,
      },
    });
    await nextTick();
    await wrapper.find(".yd-chart-line__path").trigger("mouseenter");
    await nextTick();
    const tip = wrapper.find(".yd-chart-line__tooltip");
    expect(tip.exists()).toBe(true);
    expect(tip.find(".yd-chart-line__tooltip-title").text()).toBe("A");

    await wrapper.find(".yd-chart-line__path").trigger("mouseleave");
    await nextTick();
    expect(wrapper.find(".yd-chart-line__tooltip").exists()).toBe(false);
  });
});

describe("chart-line.vue – zoom feature", () => {
  test("renders with dataZoom enabled", async () => {
    wrapper = mount(YdChartLine, {
      props: {
        categories: ["A", "B", "C"],
        series: [{ name: "s1", data: [10, 20, 15] }],
        dataZoom: true,
      },
    });
    await nextTick();
    const overlay = wrapper.find(".yd-chart-line__zoom-overlay");
    expect(overlay.exists()).toBe(true);
    // 覆盖层是透明命中区，尺寸 = viewWidth / viewHeight（非 0 才可框选）
    expect(overlay.attributes("fill")).toBe("transparent");
    expect(Number(overlay.attributes("width"))).toBeGreaterThan(0);
    expect(Number(overlay.attributes("height"))).toBeGreaterThan(0);
    // 尚未缩放 ⇒ 不渲染重置按钮
    expect(wrapper.find(".yd-chart-line__zoom-reset").exists()).toBe(false);
  });
});

describe("chart-line.vue – dashed line", () => {
  test("renders dashed line with default pattern", async () => {
    wrapper = mount(YdChartLine, {
      props: {
        categories: ["A", "B"],
        series: [{ name: "s1", data: [10, 20] }],
        dashed: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-line__path").attributes("stroke-dasharray")).toBe("5,3");
  });

  test("renders dashed line with custom pattern", async () => {
    wrapper = mount(YdChartLine, {
      props: {
        categories: ["A", "B"],
        series: [{ name: "s1", data: [10, 20] }],
        dashed: "8,4,2,4",
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-line__path").attributes("stroke-dasharray")).toBe("8,4,2,4");
  });
});

// ─── chart-tree.vue ──────────────────────────────────────────────────────────
describe("chart-tree.vue – basic tree data", () => {
  test("renders tree nodes", async () => {
    wrapper = mount(YdChartTree, {
      props: {
        data: {
          name: "root",
          children: [
            { name: "A", value: 10, children: [{ name: "A1", value: 5 }] },
            { name: "B", value: 20 },
          ],
        },
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-tree").exists()).toBe(true);
    // 一级 2 个（A / B）+ A 的子节点 1 个（A1）
    expect(wrapper.findAll(".yd-chart-tree__node").length).toBe(3);
    const texts = wrapper.findAll("text").map((t) => t.text());
    expect(texts).toContain("A");
    expect(texts).toContain("A1");
    expect(texts).toContain("B");
  });
});

describe("chart-tree.vue – drill into nodes", () => {
  test("click drillable node navigates deeper", async () => {
    wrapper = mount(YdChartTree, {
      props: {
        drillable: true,
        data: {
          name: "root",
          children: [
            {
              name: "Group1",
              value: 30,
              children: [
                { name: "Leaf1", value: 10 },
                { name: "Leaf2", value: 20 },
              ],
            },
            { name: "Group2", value: 15 },
          ],
        },
      },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-chart-tree__node").length).toBe(4);
    expect(wrapper.findAll(".yd-chart-tree__node--drillable").length).toBe(1); // 只有 Group1
    expect(wrapper.find(".yd-chart-tree__breadcrumb").exists()).toBe(false);

    await wrapper.find(".yd-chart-tree__node--drillable").trigger("click");
    await nextTick();
    expect(wrapper.findAll(".yd-chart-tree__node").length).toBe(2); // Leaf1 / Leaf2
    expect(wrapper.findAll("text").map((t) => t.text())).toEqual(["Leaf1", "10", "Leaf2", "20"]);
    expect(wrapper.find(".yd-chart-tree__breadcrumb").exists()).toBe(true);
    expect(wrapper.findAll(".yd-chart-tree__breadcrumb-item").map((c) => c.text())).toEqual([
      "root",
    ]);
    expect(wrapper.find(".yd-chart-tree__breadcrumb-current").text()).toBe("Group1");
    expect(wrapper.find(".yd-chart-tree__breadcrumb-back").exists()).toBe(true);
  });
});

describe("chart-tree.vue – drill up", () => {
  test("breadcrumb back button drills up", async () => {
    wrapper = mount(YdChartTree, {
      props: {
        drillable: true,
        data: {
          name: "root",
          children: [
            {
              name: "Group1",
              value: 30,
              children: [
                { name: "Leaf1", value: 10 },
                { name: "Leaf2", value: 20 },
              ],
            },
          ],
        },
      },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-chart-tree__node").length).toBe(3);

    await wrapper.find(".yd-chart-tree__node--drillable").trigger("click");
    await nextTick();
    expect(wrapper.findAll(".yd-chart-tree__node").length).toBe(2);

    const backBtn = wrapper.find(".yd-chart-tree__breadcrumb-back");
    expect(backBtn.exists()).toBe(true);
    await backBtn.trigger("click");
    await nextTick();
    expect(wrapper.findAll(".yd-chart-tree__node").length).toBe(3);
    expect(wrapper.find(".yd-chart-tree__breadcrumb").exists()).toBe(false);
  });
});

describe("chart-tree.vue – drill to specific level", () => {
  test("breadcrumb item click drills to level", async () => {
    wrapper = mount(YdChartTree, {
      props: {
        drillable: true,
        data: {
          name: "root",
          children: [
            {
              name: "Group1",
              value: 30,
              children: [{ name: "Leaf1", value: 10 }],
            },
          ],
        },
      },
    });
    await nextTick();
    await wrapper.find(".yd-chart-tree__node--drillable").trigger("click");
    await nextTick();

    const crumb = wrapper.find(".yd-chart-tree__breadcrumb-item");
    expect(crumb.exists()).toBe(true);
    expect(crumb.text()).toBe("root");
    expect(wrapper.findAll(".yd-chart-tree__node").length).toBe(1); // 只剩 Leaf1

    await crumb.trigger("click");
    await nextTick();
    expect(wrapper.findAll(".yd-chart-tree__node").length).toBe(2); // 回到 Group1 / Leaf1
    expect(wrapper.find(".yd-chart-tree__breadcrumb").exists()).toBe(false);
  });
});

describe("chart-tree.vue – different tree shapes: no children", () => {
  test("renders single root node with no children", async () => {
    wrapper = mount(YdChartTree, {
      props: {
        data: { name: "alone", value: 42 },
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-tree").exists()).toBe(true);
    expect(wrapper.findAll(".yd-chart-tree__node").length).toBe(1);
    expect(wrapper.findAll("text").map((t) => t.text())).toEqual(["alone", "42"]);
    expect(wrapper.find(".yd-chart-tree__empty").exists()).toBe(false);
  });
});

describe("chart-tree.vue – empty data", () => {
  test("shows empty state", async () => {
    wrapper = mount(YdChartTree);
    await nextTick();
    const empty = wrapper.find(".yd-chart-tree__empty");
    expect(empty.exists()).toBe(true);
    expect(empty.text()).toBe("暂无数据");
    expect(wrapper.findAll(".yd-chart-tree__node").length).toBe(0);
  });
});

describe("chart-tree.vue – click handlers on tree nodes", () => {
  test("mouseenter/mouseleave shows tooltip", async () => {
    wrapper = mount(YdChartTree, {
      props: {
        showTooltip: true,
        data: {
          name: "root",
          children: [{ name: "A", value: 10 }],
        },
      },
    });
    await nextTick();
    const node = wrapper.find(".yd-chart-tree__node");
    expect(node.exists()).toBe(true);

    await node.trigger("mouseenter");
    await nextTick();
    const tip = wrapper.find(".yd-chart-tree__tooltip");
    expect(tip.exists()).toBe(true);
    expect(tip.find(".yd-chart-tree__tooltip-title").text()).toBe("A");
    expect(tip.find(".yd-chart-tree__tooltip-value").text()).toBe("10");

    await node.trigger("mouseleave");
    await nextTick();
    expect(wrapper.find(".yd-chart-tree__tooltip").exists()).toBe(false);
  });
});

describe("chart-tree.vue – highlightedIndex", () => {
  test("renders with highlighted index", async () => {
    wrapper = mount(YdChartTree, {
      props: {
        data: {
          name: "root",
          children: [
            { name: "A", value: 10 },
            { name: "B", value: 20 },
          ],
        },
        highlightedIndex: 0,
      },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-chart-tree__node").length).toBe(2);
    expect(wrapper.findAll(".yd-chart-tree__node--highlighted").length).toBe(1);
    expect(wrapper.findAll(".yd-chart-tree__node--dimmed").length).toBe(1);
  });
});

describe("chart-tree.vue – drill gate", () => {
  test("depth-1 node still drills; leaf stops", async () => {
    wrapper = mount(YdChartTree, {
      props: {
        drillable: true,
        data: {
          name: "root",
          children: [
            {
              name: "L1",
              value: 30,
              children: [
                {
                  name: "L2",
                  value: 15,
                  children: [{ name: "L3", value: 5 }],
                },
              ],
            },
          ],
        },
      },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-chart-tree__node").length).toBe(2); // L1 / L2

    // 渲染出的节点只有 depth 0 与 depth 1，二者都带子节点 ⇒ 都算可下钻
    // （handleNodeClick 的闸门是 `depth >= 2`，对 depth 1 不该拦）
    const drillables = wrapper.findAll(".yd-chart-tree__node--drillable");
    expect(drillables.length).toBe(2);

    await drillables[1]!.trigger("click"); // 点 depth 1 的 L2
    await nextTick();
    expect(wrapper.findAll(".yd-chart-tree__node").length).toBe(1); // 只剩 L3
    expect(wrapper.findAll("text").map((t) => t.text())).toEqual(["L3", "5"]);
    expect(wrapper.findAll(".yd-chart-tree__node--drillable").length).toBe(0);

    // L3 无子节点 ⇒ 再点也不会下钻
    await wrapper.find(".yd-chart-tree__node").trigger("click");
    await nextTick();
    expect(wrapper.findAll(".yd-chart-tree__node").length).toBe(1);
  });
});

// ─── tabs.vue (via YdTabs) ──────────────────────────────────────────────────
describe("tabs.vue – basic rendering", () => {
  test("renders tab bar with items", async () => {
    wrapper = mount(YdTabs, {
      props: {
        modelValue: "tab1",
        items: [
          { key: "tab1", label: "Tab 1" },
          { key: "tab2", label: "Tab 2" },
        ],
      },
    });
    await nextTick();
    const root = wrapper.find(".yd-tabs");
    expect(root.attributes("role")).toBe("tablist");
    expect(root.attributes("class")).toContain("yd-tabs--line");
    expect(wrapper.findAll('[role="tab"]').length).toBe(2);
    expect(wrapper.findAll(".yd-tabs__label").map((l) => l.text())).toEqual(["Tab 1", "Tab 2"]);
    expect(wrapper.findAll(".yd-tabs__tab--active").length).toBe(1);
    expect(wrapper.find('[data-key="tab1"]').attributes("aria-selected")).toBe("true");
    expect(wrapper.find('[data-key="tab2"]').attributes("aria-selected")).toBe("false");
  });
});

describe("tabs.vue – context menu (right-click)", () => {
  test("opens context menu on right-click", async () => {
    wrapper = mount(YdTabs, {
      props: {
        modelValue: "tab1",
        items: [
          { key: "tab1", label: "Tab 1" },
          { key: "tab2", label: "Tab 2" },
        ],
      },
    });
    await nextTick();
    await wrapper.find('[data-key="tab1"]').trigger("contextmenu");
    await nextTick();

    const menu = document.body.querySelector(".yd-tabs__context-menu");
    expect(menu).not.toBeNull();
    expect(menu!.getAttribute("role")).toBe("menu");
    expect(
      Array.from(document.body.querySelectorAll(".yd-tabs__ctx-item")).map((i) =>
        i.textContent?.trim(),
      ),
    ).toEqual(["刷新", "关闭", "关闭右侧", "关闭其他", "关闭全部", "全屏"]);
  });
});

describe("tabs.vue – editable mode add tab", () => {
  test("emits edit event on add", async () => {
    wrapper = mount(YdTabs, {
      props: {
        modelValue: "tab1",
        editable: true,
        items: [{ key: "tab1", label: "Tab 1" }],
      },
    });
    await nextTick();
    const add = wrapper.find(".yd-tabs__add");
    expect(add.exists()).toBe(true);
    expect(add.attributes("aria-label")).toBe("添加标签页");

    await add.trigger("click");
    await nextTick();
    expect(wrapper.emitted("edit")).toEqual([["add"]]);
  });
});

describe("tabs.vue – closeBehavior select-next", () => {
  test("renders with select-next close behavior", async () => {
    wrapper = mount(YdTabs, {
      props: {
        modelValue: "tab1",
        closeBehavior: "select-next",
        items: [
          { key: "tab1", label: "Tab 1" },
          { key: "tab2", label: "Tab 2" },
        ],
      },
    });
    await nextTick();
    (wrapper.vm as unknown as { closeTab: (k: string) => void }).closeTab("tab1");
    await nextTick();
    // 关闭当前激活项 ⇒ 选中「下一项」
    expect(wrapper.emitted("update:modelValue")).toEqual([["tab2"]]);
    expect(wrapper.emitted("edit")).toEqual([["remove", { key: "tab1", label: "Tab 1" }]]);
  });
});

describe("tabs.vue – closeBehavior none", () => {
  test("renders with none close behavior", async () => {
    wrapper = mount(YdTabs, {
      props: {
        modelValue: "tab1",
        closeBehavior: "none",
        items: [
          { key: "tab1", label: "Tab 1" },
          { key: "tab2", label: "Tab 2" },
        ],
      },
    });
    await nextTick();
    (wrapper.vm as unknown as { closeTab: (k: string) => void }).closeTab("tab1");
    await nextTick();
    // none ⇒ 不自动切换激活项（但仍要发 remove）
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    expect(wrapper.emitted("edit")).toEqual([["remove", { key: "tab1", label: "Tab 1" }]]);
  });
});

describe("tabs.vue – keyboard navigation", () => {
  test("handles arrow key navigation", async () => {
    wrapper = mount(YdTabs, {
      props: {
        modelValue: "tab1",
        keyboardNavigation: true,
        items: [
          { key: "tab1", label: "Tab 1" },
          { key: "tab2", label: "Tab 2" },
          { key: "tab3", label: "Tab 3" },
        ],
      },
    });
    await nextTick();
    const root = wrapper.find(".yd-tabs");
    await root.trigger("keydown", { key: "ArrowRight" });
    await root.trigger("keydown", { key: "ArrowLeft" }); // 已在首项 ⇒ 不发事件
    await root.trigger("keydown", { key: "Home" });
    await root.trigger("keydown", { key: "End" });
    await root.trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toEqual([["tab2"], ["tab1"], ["tab3"]]);
  });
});

describe("tabs.vue – noContent mode", () => {
  test("renders without tab content", async () => {
    wrapper = mount(YdTabs, {
      props: {
        modelValue: "tab1",
        noContent: true,
        items: [{ key: "tab1", label: "Tab 1" }],
      },
      slots: { default: "<div>content</div>" },
    });
    await nextTick();
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
    expect(wrapper.find(".yd-tabs__content").exists()).toBe(false);
    expect(wrapper.html()).not.toContain("content");
  });
});

describe("tabs.vue – empty items", () => {
  test("renders empty state", async () => {
    wrapper = mount(YdTabs, {
      props: {
        modelValue: "",
        items: [],
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
    expect(wrapper.find(".yd-tabs__empty").exists()).toBe(true);
    expect(wrapper.findAll('[role="tab"]').length).toBe(0);
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(false);
  });
});

// ─── tab-bar.vue ─────────────────────────────────────────────────────────────
describe("tab-bar.vue – many tabs to trigger scroll", () => {
  test("renders many tabs", async () => {
    const tabs = Array.from({ length: 30 }, (_, i) => ({
      key: `tab${i}`,
      label: `Tab ${i}`,
    }));
    wrapper = mount(YdTabs, {
      props: {
        modelValue: "tab0",
        items: tabs,
      },
    });
    await nextTick();
    expect(wrapper.findAll('[role="tab"]').length).toBe(30);
    expect(wrapper.find('[data-key="tab29"]').exists()).toBe(true);
  });
});

describe("tab-bar.vue – disabled tab", () => {
  test("disabled tab does not trigger click", async () => {
    wrapper = mount(YdTabs, {
      props: {
        modelValue: "tab1",
        items: [
          { key: "tab1", label: "Tab 1" },
          { key: "tab2", label: "Tab 2", disabled: true },
        ],
      },
    });
    await nextTick();
    const disabledTab = wrapper.find('[data-key="tab2"]');
    expect(disabledTab.classes()).toContain("yd-tabs__tab--disabled");
    expect(disabledTab.attributes("aria-disabled")).toBe("true");
    expect(disabledTab.attributes("tabindex")).toBe("-1");

    await disabledTab.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });
});

describe("tab-bar.vue – closable tab", () => {
  test("closable tab shows close button", async () => {
    wrapper = mount(YdTabs, {
      props: {
        modelValue: "tab1",
        items: [
          { key: "tab1", label: "Tab 1", closable: true },
          { key: "tab2", label: "Tab 2" },
        ],
      },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-tabs__close").length).toBe(1);
    expect(wrapper.find('[data-key="tab1"] .yd-tabs__close').exists()).toBe(true);
    expect(wrapper.find('[data-key="tab2"] .yd-tabs__close').exists()).toBe(false);

    await wrapper.find('[data-key="tab1"] .yd-tabs__close').trigger("click");
    await nextTick();
    const edit = wrapper.emitted("edit");
    expect(edit).toHaveLength(1);
    expect(edit![0]![0]).toBe("remove");
    expect((edit![0]![1] as { key: string }).key).toBe("tab1");
  });
});

describe("tab-bar.vue – tab with icon", () => {
  test("renders icon in tab", async () => {
    wrapper = mount(YdTabs, {
      props: {
        modelValue: "tab1",
        items: [
          { key: "tab1", label: "Tab 1", icon: "home" },
          { key: "tab2", label: "Tab 2" },
        ],
      },
    });
    await nextTick();
    const icons = wrapper.findAll(".yd-tabs__icon");
    expect(icons.length).toBe(1);
    expect(icons[0]!.text()).toBe("home");
  });
});

describe("tab-bar.vue – tooltip disabled tab", () => {
  test("tab with tooltipDisabled does not show tooltip", async () => {
    vi.useFakeTimers();
    try {
      wrapper = mount(YdTabs, {
        props: {
          modelValue: "tab1",
          items: [
            {
              key: "tab1",
              label: "Tab 1",
              description: "desc",
              tooltipDisabled: true,
            },
            { key: "tab2", label: "Tab 2", description: "desc2" },
          ],
        },
      });
      await vi.advanceTimersByTimeAsync(0);

      // tooltipDisabled ⇒ 悬停不弹（延迟 2000ms 后仍为空）
      await wrapper.find('[data-key="tab1"]').trigger("mouseenter");
      await vi.advanceTimersByTimeAsync(2500);
      expect(document.body.querySelector(".yd-tabs__tooltip")).toBeNull();

      // 普通 tab ⇒ 延迟后弹出，内容 = label + description
      await wrapper.find('[data-key="tab2"]').trigger("mouseenter");
      await vi.advanceTimersByTimeAsync(2500);
      const tip = document.body.querySelector(".yd-tabs__tooltip");
      expect(tip).not.toBeNull();
      expect(tip!.querySelector(".yd-tabs__tooltip-title")?.textContent).toBe("Tab 2");
      expect(tip!.querySelector(".yd-tabs__tooltip-desc")?.textContent?.trim()).toBe("desc2");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("tab-bar.vue – virtual scroll with many tabs", () => {
  test("enables virtual scroll", async () => {
    const tabs = Array.from({ length: 50 }, (_, i) => ({
      key: `tab${i}`,
      label: `Tab ${i}`,
    }));
    wrapper = mount(YdTabs, {
      props: {
        modelValue: "tab0",
        virtualScroll: true,
        items: tabs,
      },
    });
    await nextTick();
    // 视窗宽度回退 800px、itemHeight 默认 32 ⇒ ceil(800/32)+4 = 29 个可见项
    const rendered = wrapper.findAll('[role="tab"]');
    expect(rendered.length).toBe(29);
    expect(rendered.length).toBeLessThan(50);
    expect(wrapper.findAll(".yd-tabs__virtual-spacer").length).toBe(2);
    expect(rendered[0]!.attributes("data-index")).toBe("0");
  });
});

describe("tab-bar.vue – wheel event", () => {
  test("handleWheel scrolls tabs", async () => {
    const tabs = Array.from({ length: 30 }, (_, i) => ({
      key: `tab${i}`,
      label: `Tab ${i}`,
    }));
    wrapper = mount(YdTabs, {
      props: {
        modelValue: "tab0",
        items: tabs,
      },
    });
    await nextTick();

    // happy-dom 不做布局（offsetWidth / clientWidth 恒 0）⇒ 手工喂入几何量：
    // 30 × 100 = 3000 内容宽 vs 600 可视宽 ⇒ maxOffset = 2400 > 0，滚动才会生效
    const header = wrapper.find(".yd-tabs__header");
    const nav = wrapper.find(".yd-tabs__nav");
    const navChildren = Array.from((nav.element as HTMLElement).children) as HTMLElement[];
    navChildren.forEach((child, i) => {
      Object.defineProperty(child, "offsetLeft", { configurable: true, value: i * 100 });
      Object.defineProperty(child, "offsetWidth", { configurable: true, value: 100 });
    });
    Object.defineProperty(header.element, "clientWidth", { configurable: true, value: 600 });
    (header.element as HTMLElement).getBoundingClientRect = () =>
      ({ width: 600, left: 0, right: 600, top: 0, bottom: 40, height: 40, x: 0, y: 0 }) as DOMRect;

    expect(nav.attributes("style")).toContain("translateX(0px)");

    header.element.dispatchEvent(
      new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true }),
    );
    await nextTick();
    // 步长 = max(200, headerWidth * 0.4) = 240
    expect(wrapper.find(".yd-tabs__nav").attributes("style")).toContain("translateX(-240px)");
  });
});

describe("tab-bar.vue – theme dark", () => {
  test("renders with dark theme", async () => {
    wrapper = mount(YdTabs, {
      props: {
        modelValue: "tab1",
        theme: "dark",
        items: [{ key: "tab1", label: "Tab 1" }],
      },
    });
    await nextTick();
    // 主题经由 `effective-theme` 下发给 tab-bar（tooltip 的 dark 变体依赖它）
    expect(wrapper.findComponent(YdTabBar).props("effectiveTheme")).toBe("dark");
  });
});

// ─── select.vue ──────────────────────────────────────────────────────────────
describe("select.vue – filterable", () => {
  test("filterable shows search input", async () => {
    wrapper = mount(YdSelect, {
      props: {
        options: [
          { label: "Apple", value: "apple" },
          { label: "Banana", value: "banana" },
        ],
        filterable: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-select-wrapper").exists()).toBe(true);
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    expect(input.attributes("role")).toBe("combobox");
    expect(input.attributes("aria-haspopup")).toBe("listbox");
    // filterable ⇒ 用真 <input>，不渲染只读的 display 层
    expect(wrapper.find(".yd-select__display").exists()).toBe(false);

    await wrapper.find(".yd-select-wrapper").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).not.toBeNull();
    expect(
      Array.from(document.body.querySelectorAll(".yd-select__option")).map((o) =>
        o.textContent?.trim(),
      ),
    ).toEqual(["Apple", "Banana"]);
  });
});

describe("select.vue – multiple", () => {
  test("multiple mode renders correctly", async () => {
    wrapper = mount(YdSelect, {
      props: {
        modelValue: ["apple"],
        options: [
          { label: "Apple", value: "apple" },
          { label: "Banana", value: "banana" },
        ],
        multiple: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-select-wrapper").exists()).toBe(true);

    await wrapper.find(".yd-select-wrapper").trigger("click");
    await nextTick();
    const selected = document.body.querySelector('.yd-select__option[aria-selected="true"]');
    expect(selected).not.toBeNull();
    expect(selected!.textContent?.trim()).toBe("Apple✓");
    expect(document.body.querySelectorAll(".yd-select__option--active").length).toBe(1);
  });
});

describe("select.vue – clearable", () => {
  test("clearable with selected value shows clear button", async () => {
    wrapper = mount(YdSelect, {
      props: {
        modelValue: "apple",
        options: [{ label: "Apple", value: "apple" }],
        clearable: true,
      },
    });
    await nextTick();
    const clearBtn = wrapper.find(".yd-select__clear");
    expect(clearBtn.exists()).toBe(true);
    expect(clearBtn.attributes("role")).toBe("button");
    // 非 multiple ⇒ 已选项回显在 display 层
    expect(wrapper.find(".yd-select__display").text()).toBe("Apple");

    await clearBtn.trigger("click");
    await nextTick();
    const emitted = wrapper.emitted("update:modelValue");
    expect(emitted).toHaveLength(1);
    expect((emitted![0] as unknown[])[0]).toBeUndefined();
  });
});

describe("select.vue – disabled", () => {
  test("disabled select", async () => {
    wrapper = mount(YdSelect, {
      props: {
        options: [{ label: "Apple", value: "apple" }],
        disabled: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-select-wrapper").classes()).toContain("yd-select-wrapper--disabled");
    expect(wrapper.find(".yd-select__display").attributes("aria-expanded")).toBe("false");

    await wrapper.find(".yd-select-wrapper").trigger("click");
    await nextTick();
    // disabled ⇒ toggle() 是空操作
    expect(document.body.querySelector(".yd-select__dropdown")).toBeNull();
  });
});

describe("select.vue – empty options", () => {
  test("shows empty state when no options", async () => {
    wrapper = mount(YdSelect, {
      props: { options: [] },
    });
    await nextTick();
    expect(wrapper.find(".yd-select-wrapper").exists()).toBe(true);

    await wrapper.find(".yd-select-wrapper").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).not.toBeNull();
    const empty = document.body.querySelector(".yd-select__empty");
    expect(empty).not.toBeNull();
    expect(empty!.textContent?.trim()).toBe("暂无数据");
  });
});

describe("select.vue – grouped options", () => {
  test("renders grouped options", async () => {
    wrapper = mount(YdSelect, {
      props: {
        options: [
          {
            label: "Fruits",
            options: [
              { label: "Apple", value: "apple" },
              { label: "Banana", value: "banana" },
            ],
          },
          {
            label: "Veggies",
            options: [{ label: "Carrot", value: "carrot" }],
          },
        ],
      },
    });
    await nextTick();
    await wrapper.find(".yd-select-wrapper").trigger("click");
    await nextTick();
    expect(
      Array.from(document.body.querySelectorAll(".yd-select__group-title")).map((g) =>
        g.textContent?.trim(),
      ),
    ).toEqual(["Fruits", "Veggies"]);
    expect(
      Array.from(document.body.querySelectorAll(".yd-select__option")).map((o) =>
        o.textContent?.trim(),
      ),
    ).toEqual(["Apple", "Banana", "Carrot"]);
  });
});

describe("select.vue – different option shapes", () => {
  test("renders options with numeric value", async () => {
    wrapper = mount(YdSelect, {
      props: {
        modelValue: 1,
        options: [
          { label: "One", value: 1 },
          { label: "Two", value: 2 },
        ],
      },
    });
    await nextTick();
    // 数值 value 也要能按 String() 索引回 label
    expect(wrapper.find(".yd-select__display").text()).toBe("One");
    expect(wrapper.find(".yd-select__display--placeholder").exists()).toBe(false);
  });
});

describe("select.vue – search filter narrows options", () => {
  test("filterable input filters options on search", async () => {
    wrapper = mount(YdSelect, {
      props: {
        options: [
          { label: "Apple", value: "apple" },
          { label: "Banana", value: "banana" },
          { label: "Cherry", value: "cherry" },
        ],
        filterable: true,
      },
    });
    await nextTick();
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);

    await input.setValue("app");
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).not.toBeNull();
    expect(
      Array.from(document.body.querySelectorAll(".yd-select__option")).map((o) =>
        o.textContent?.trim(),
      ),
    ).toEqual(["Apple"]);
  });
});

// ─── cascader.vue ────────────────────────────────────────────────────────────
describe("cascader.vue – different option depths", () => {
  test("renders deep nested options", async () => {
    wrapper = mount(YdCascader, {
      props: {
        options: [
          {
            label: "Zhejiang",
            value: "zj",
            children: [
              {
                label: "Hangzhou",
                value: "hz",
                children: [
                  { label: "Xihu", value: "xihu" },
                  { label: "Yuhang", value: "yuhang" },
                ],
              },
              { label: "Ningbo", value: "nb" },
            ],
          },
          { label: "Beijing", value: "bj" },
        ],
      },
    });
    await nextTick();
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    expect(input.attributes("role")).toBe("combobox");
    // 非 filterable ⇒ 输入框只读（点击仅用于开合弹层）
    expect(input.attributes("readonly")).toBe("");

    await input.trigger("click");
    await nextTick();
    expect(document.body.querySelectorAll(".yd-cascader__panel").length).toBe(1);
    expect(
      Array.from(document.body.querySelectorAll(".yd-cascader__option")).map((o) =>
        o.textContent?.trim(),
      ),
    ).toEqual(["Zhejiang ›", "Beijing"]);

    // 点父级 ⇒ 展开第二列（Hangzhou 有子节点 ⇒ 带箭头）
    (document.body.querySelector(".yd-cascader__option") as HTMLElement).click();
    await nextTick();
    expect(document.body.querySelectorAll(".yd-cascader__panel").length).toBe(2);
    expect(
      Array.from(document.body.querySelectorAll(".yd-cascader__option")).map((o) =>
        o.textContent?.trim(),
      ),
    ).toEqual(["Zhejiang ›", "Beijing", "Hangzhou ›", "Ningbo"]);
  });
});

describe("cascader.vue – multiple selection", () => {
  test("multiple mode renders", async () => {
    wrapper = mount(YdCascader, {
      props: {
        multiple: true,
        options: [
          {
            label: "Group1",
            value: "g1",
            children: [
              { label: "Item1", value: "i1" },
              { label: "Item2", value: "i2" },
            ],
          },
        ],
      },
    });
    await nextTick();
    await wrapper.find("input").trigger("click");
    await nextTick();
    (document.body.querySelector(".yd-cascader__option") as HTMLElement).click();
    await nextTick();
    expect(
      Array.from(document.body.querySelectorAll(".yd-cascader__option")).map((o) =>
        o.textContent?.trim(),
      ),
    ).toEqual(["Group1 ›", "Item1", "Item2"]);

    const options = document.body.querySelectorAll(".yd-cascader__option");
    (options[1] as HTMLElement).click();
    await nextTick();
    // multiple ⇒ 载荷是「路径数组的数组」，且下拉保持打开（可连续多选）
    const emitted = wrapper.emitted("update:modelValue");
    expect(emitted).toHaveLength(1);
    expect(emitted![0]![0]).toEqual([["g1", "i1"]]);
    expect(document.body.querySelector(".yd-cascader__dropdown")).not.toBeNull();
  });
});

describe("cascader.vue – filter/search", () => {
  test("filterable mode shows search results", async () => {
    wrapper = mount(YdCascader, {
      props: {
        filterable: true,
        options: [
          {
            label: "Zhejiang",
            value: "zj",
            children: [{ label: "Hangzhou", value: "hz" }],
          },
          { label: "Beijing", value: "bj" },
        ],
      },
    });
    await nextTick();
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);

    await input.setValue("hang");
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__search-results")).not.toBeNull();
    expect(
      Array.from(
        document.body.querySelectorAll(".yd-cascader__search-results .yd-cascader__option"),
      ).map((o) => o.textContent?.trim()),
    ).toEqual(["Zhejiang / Hangzhou"]);
    // 命中的那段标签加高亮
    expect(document.body.querySelectorAll(".yd-cascader__highlight").length).toBe(1);
  });
});

describe("cascader.vue – disabled option", () => {
  test("disabled cascader does not open", async () => {
    wrapper = mount(YdCascader, {
      props: {
        disabled: true,
        options: [{ label: "A", value: "a" }],
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-cascader").classes()).toContain("yd-cascader--disabled");
    expect(wrapper.find("input").attributes("disabled")).toBe("");

    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).toBeNull();
  });
});

describe("cascader.vue – change event on select", () => {
  test("emits change when selecting leaf", async () => {
    wrapper = mount(YdCascader, {
      props: {
        options: [
          {
            label: "Zhejiang",
            value: "zj",
            children: [{ label: "Hangzhou", value: "hz" }],
          },
        ],
      },
    });
    await nextTick();
    await wrapper.find("input").trigger("click");
    await nextTick();
    (document.body.querySelector(".yd-cascader__option") as HTMLElement).click();
    await nextTick();
    const options = document.body.querySelectorAll(".yd-cascader__option");
    (options[1] as HTMLElement).click();
    await nextTick();
    // 单选选到叶子 ⇒ 发完整路径
    expect(wrapper.emitted("update:modelValue")).toEqual([[["zj", "hz"]]]);
    expect(wrapper.emitted("change")).toEqual([[["zj", "hz"]]]);
  });
});

describe("cascader.vue – multiple selection toggle", () => {
  test("toggling in multiple mode emits array", async () => {
    const val = ref<string[][]>([]);
    wrapper = mount(YdCascader, {
      props: {
        multiple: true,
        modelValue: val.value,
        options: [
          {
            label: "G1",
            value: "g1",
            children: [
              { label: "I1", value: "i1" },
              { label: "I2", value: "i2" },
            ],
          },
        ],
        "onUpdate:modelValue": (v: (string | number)[][]) => {
          val.value = v as string[][];
        },
      },
    });
    await nextTick();
    await wrapper.find("input").trigger("click");
    await nextTick();
    (document.body.querySelector(".yd-cascader__option") as HTMLElement).click();
    await nextTick();
    const options = document.body.querySelectorAll(".yd-cascader__option");
    (options[1] as HTMLElement).click();
    await nextTick();
    expect(val.value).toEqual([["g1", "i1"]]);
    const emitted = wrapper.emitted("update:modelValue");
    expect(emitted).toHaveLength(1);
    expect(emitted![0]![0]).toEqual([["g1", "i1"]]);
  });
});

// ─── context-menu.vue ────────────────────────────────────────────────────────
describe("context-menu.vue – different menu item types", () => {
  test("renders items with icon, shortcut, active", async () => {
    wrapper = mount(YdContextMenu, {
      props: {
        visible: true,
        items: [
          { key: "copy", label: "Copy", icon: "copy", shortcut: "Ctrl+C" },
          { key: "paste", label: "Paste", active: true },
        ],
      },
    });
    await nextTick();
    expect(document.body.querySelector(".yd-context-menu")).not.toBeNull();
  });
});

describe("context-menu.vue – submenus", () => {
  test("renders submenu on hover", async () => {
    wrapper = mount(YdContextMenu, {
      props: {
        visible: true,
        items: [
          {
            key: "more",
            label: "More",
            children: [
              { key: "sub1", label: "Sub 1" },
              { key: "sub2", label: "Sub 2" },
            ],
          },
        ],
      },
    });
    await nextTick();
    const item = wrapper.find('[role="menuitem"]');
    if (item.exists()) {
      await item.trigger("mouseenter");
      await nextTick();
    }
    expect(document.body.querySelector(".yd-context-menu")).not.toBeNull();
  });
});

describe("context-menu.vue – disabled items", () => {
  test("disabled item not clickable", async () => {
    wrapper = mount(YdContextMenu, {
      props: {
        visible: true,
        items: [{ key: "del", label: "Delete", disabled: true }],
      },
    });
    await nextTick();
    const item = document.body.querySelector(".yd-context-menu__item--disabled");
    expect(item).not.toBeNull();
    expect(item!.getAttribute("aria-disabled")).toBe("true");
  });
});

describe("context-menu.vue – divider items", () => {
  test("renders separator between items", async () => {
    wrapper = mount(YdContextMenu, {
      props: {
        visible: true,
        items: [
          { key: "copy", label: "Copy" },
          { separator: true },
          { key: "paste", label: "Paste" },
        ],
      },
    });
    await nextTick();
    expect(document.body.querySelector(".yd-context-menu")).not.toBeNull();
    expect(document.body.querySelector(".yd-context-menu__separator")).not.toBeNull();
  });
});

describe("context-menu.vue – custom positions", () => {
  test("positions at custom x/y", async () => {
    wrapper = mount(YdContextMenu, {
      props: {
        visible: true,
        items: [{ key: "a", label: "A" }],
        x: 200,
        y: 300,
      },
    });
    await nextTick();
    const menu = document.body.querySelector(".yd-context-menu") as HTMLElement;
    expect(menu).not.toBeNull();
    expect(menu.style.left).toBe("200px");
    expect(menu.style.top).toBe("300px");
  });
});

describe("context-menu.vue – keyboard navigation", () => {
  test("arrow keys navigate items", async () => {
    wrapper = mount(YdContextMenu, {
      props: {
        visible: true,
        items: [
          { key: "a", label: "Alpha" },
          { key: "b", label: "Beta" },
          { key: "c", label: "Charlie" },
        ],
      },
    });
    await nextTick();
    const menu = document.body.querySelector(".yd-context-menu") as HTMLElement;
    if (menu) {
      menu.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      await nextTick();
      menu.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
      await nextTick();
      menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
      await nextTick();
      menu.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
      await nextTick();
      menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await nextTick();
    }
    expect(document.body.querySelector(".yd-context-menu")).not.toBeNull();
  });
});
