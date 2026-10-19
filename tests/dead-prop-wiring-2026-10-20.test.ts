/**
 * 「声明了但不生效」第二批 —— 接线行为的回归用例
 *
 * 对应 `docs/reviews/AUDIT_2026-10-19.md` §3 的清单。每处都要求**负例 + 正对照**成对：
 * 只断言「传了没效果」会假绿（组件整体没渲染时同样成立），所以每条都补一个
 * 「关掉/不同值时有差别」「其他部分照旧渲染」的对照断言。
 *
 * 变异均成对藏在这
 * ▲ 回退 `drawAxis` 的 showLabel/labelPosition/showAxis 分支 → chart 三条红
 * ▲ 回退 `autoExpandedIds` 的 watch → knowledge-graph 两条红
 * ▲ 回退 `iconVisible` → menu-item-content 两条红
 * ▲ 回退 layout 的 `effectivePopupFixedTop` / `:popup-height-offset` → layout 两条红
 * ▲ 回退 spin 的 `--yd-spin-duration` → spin 一条红
 * ▲ 回退 tab-bar 的 maxHeight 绑定 → tab-bar 两条红
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import YdChartBar from "../src/components/data-display/chart/chart-bar.vue";
import YdKnowledgeGraph from "../src/components/data-display/knowledge-graph/knowledge-graph.vue";
import type { KnowledgeGraphData } from "../src/components/data-display/knowledge-graph/types";
import YdMenuItemContent from "../src/components/navigation/menu/menu-item-content.vue";
import YdLayout from "../src/components/layout/layout/layout.vue";
import YdLayoutSidebar from "../src/components/layout/layout/layout-sidebar.vue";
import YdSpin from "../src/components/feedback/spin/spin.vue";
import YdTabBar from "../src/components/navigation/tabs/tab-bar.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const originalResizeObserver = globalThis.ResizeObserver;

describe("YdChartBar — 类目轴标签（showLabel / labelPosition / showAxis）", () => {
  let w: ReturnType<typeof mount> | null = null;

  afterEach(() => {
    w?.unmount();
    w = null;
  });

  const baseProps = {
    categories: ["A", "B"],
    series: [{ name: "s1", data: [10, 20] }],
  };

  /** 类目轴标签：只有这一类文本带 `yd-chart-axis-x-label` */
  const xLabels = () => w!.findAll("text.yd-chart-axis-x-label");

  test("默认渲染类目轴标签（轴外侧、旋转 -30°）", async () => {
    w = mount(YdChartBar, { props: baseProps });
    await flushPromises();

    expect(xLabels().length).toBe(2);
    expect(xLabels().map((t) => t.text())).toEqual(["A", "B"]);
    // 默认形态：旋转 -30° + text-anchor=end（历史渲染必须保持）
    expect(xLabels()[0]!.attributes("transform")).toContain("rotate(-30");
    expect(xLabels()[0]!.attributes("text-anchor")).toBe("end");
  });

  test("showLabel=false 不画类目轴文案，但坐标轴本体仍在（负例 + 正对照）", async () => {
    w = mount(YdChartBar, { props: { ...baseProps, showLabel: false } });
    await flushPromises();

    expect(xLabels().length).toBe(0);
    // 正对照：Y 轴刻度文案仍在（不是「整个轴都没画」导致的假绿）
    const yTicks = w.findAll("text").filter((t) => t.attributes("text-anchor") === "end");
    expect(yTicks.length).toBeGreaterThan(0);
    expect(w.findAll(".yd-chart-bar__rect").length).toBe(2);
  });

  test('labelPosition="inside" 把文案移到绘图区内侧且不旋转', async () => {
    w = mount(YdChartBar, { props: { ...baseProps, labelPosition: "inside" } });
    await flushPromises();

    expect(xLabels().map((t) => t.text())).toEqual(["A", "B"]);
    expect(xLabels()[0]!.attributes("transform")).toBeUndefined();
    expect(xLabels()[0]!.attributes("text-anchor")).toBe("middle");
    // inside ⇒ y 在 X 轴（viewHeight）之上
    expect(Number(xLabels()[0]!.attributes("y"))).toBeLessThan(
      Number(w.find("svg").attributes("height")),
    );
  });

  test("网格线只画一遍：坐标轴组不再代画一份重合的网格（负例 + 正对照）", async () => {
    w = mount(YdChartBar, { props: { ...baseProps, showGrid: true } });
    await flushPromises();

    const gridLines = w.findAll(".yd-chart-bar__grid line");
    expect(gridLines.length).toBeGreaterThan(0);
    // 坐标轴组里**只有** X 轴基线是横跨全宽的横线（网格线不再重复一份）
    const axisLines = w.findAll(".yd-chart-bar__axis line");
    const fullWidthInAxis = axisLines.filter(
      (l) => l.attributes("x1") === "0" && Number(l.attributes("x2")) > 0,
    );
    expect(fullWidthInAxis.length).toBe(1);

    // 正对照：关掉网格后网格组整体不渲染，坐标轴组内容不受影响
    await w.setProps({ showGrid: false });
    await flushPromises();
    expect(w.findAll(".yd-chart-bar__grid").length).toBe(0);
    expect(w.findAll(".yd-chart-bar__axis line").length).toBe(axisLines.length);
  });

  test("showAxis=false 不再画坐标轴（线条与刻度文案全无，柱体照旧）", async () => {
    w = mount(YdChartBar, { props: { ...baseProps, showAxis: false } });
    await flushPromises();

    expect(xLabels().length).toBe(0);
    expect(w.findAll("text").length).toBe(0);
    // 正对照：柱体仍然渲染（不是组件整体没画）
    expect(w.findAll(".yd-chart-bar__rect").length).toBe(2);
  });
});

describe("YdKnowledgeGraph — expandDepth 自动展开", () => {
  let w: ReturnType<typeof mount> | null = null;

  afterEach(() => {
    w?.unmount();
    w = null;
    if (originalResizeObserver) globalThis.ResizeObserver = originalResizeObserver;
  });

  /** 链式图：u1 — o1 — u2（u1 到 u2 距离 2） */
  function chainData(): KnowledgeGraphData {
    return {
      schema: {
        entityTypes: {
          person: { label: "人物", shape: "circle" },
          org: { label: "组织", shape: "rect" },
        },
        relationTypes: { worksAt: { label: "任职于" } },
      },
      entities: [
        { id: "u1", type: "person", label: "张三", expandable: true },
        { id: "o1", type: "org", label: "某科技公司", expandable: true },
        { id: "u2", type: "person", label: "李四", expandable: true },
      ],
      relations: [
        { id: "r1", source: "u1", target: "o1", type: "worksAt" },
        { id: "r2", source: "o1", target: "u2", type: "worksAt" },
      ],
    };
  }

  /** 每个可展开节点的展开态文本：`+` 未展开 / `−` 已展开 */
  const toggleTexts = () =>
    w!.findAll(".yd-knowledge-graph__entity-toggle-text").map((t) => t.text());

  test("expandDepth=0（默认）不自动展开", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: chainData(), expandable: true } });
    await nextTick();

    expect(toggleTexts()).toEqual(["+", "+", "+"]);
  });

  test("expandDepth=2 从 rootId 起展开两层内的节点（负例 + 正对照）", async () => {
    w = mount(YdKnowledgeGraph, {
      props: { data: chainData(), expandable: true, rootId: "u1", expandDepth: 2 },
    });
    await nextTick();

    // 距离 0（u1）与 1（o1）被展开；距离 2 的 u2 不在"被展开"集合里
    expect(toggleTexts()).toEqual(["−", "−", "+"]);
  });

  test("不传 rootId 时从首个实体出发", async () => {
    w = mount(YdKnowledgeGraph, {
      props: { data: chainData(), expandable: true, expandDepth: 1 },
    });
    await nextTick();

    expect(toggleTexts()).toEqual(["−", "+", "+"]);
  });
});

describe("YdMenuItemContent — reserveIconSpace", () => {
  let w: ReturnType<typeof mount> | null = null;

  afterEach(() => {
    w?.unmount();
    w = null;
  });

  test("无图标 + reserveIconSpace=true（默认）保留图标槽位", () => {
    w = mount(YdMenuItemContent, {
      props: { item: { label: "首页", key: "home" }, reserveIconSpace: true },
    });
    expect(w.find(".yd-menu__icon").exists()).toBe(true);
  });

  test("无图标 + reserveIconSpace=false 不渲染图标槽位", () => {
    w = mount(YdMenuItemContent, {
      props: { item: { label: "首页", key: "home" }, reserveIconSpace: false },
    });
    expect(w.find(".yd-menu__icon").exists()).toBe(false);
    // 正对照：文案照旧渲染
    expect(w.find(".yd-menu__label").text()).toBe("首页");
  });

  test("有图标时无论 reserveIconSpace 都渲染图标（正对照）", () => {
    w = mount(YdMenuItemContent, {
      props: { item: { label: "首页", key: "home", icon: "home" }, reserveIconSpace: false },
    });
    expect(w.find(".yd-menu__icon").exists()).toBe(true);
  });
});

describe("YdLayout — 弹层几何 prop 下传", () => {
  let w: ReturnType<typeof mount> | null = null;

  afterEach(() => {
    w?.unmount();
    w = null;
  });

  const menuItems = [{ key: "home", label: "首页" }];

  function sidebarProps() {
    const sidebar = w!.findComponent(YdLayoutSidebar);
    expect(sidebar.exists()).toBe(true);
    return sidebar.props();
  }

  test("popupFixedTop 覆盖默认的「Header 底部对齐」", () => {
    w = mount(YdLayout, {
      props: { hasSider: true, menuItems, headerHeight: 56, popupFixedTop: 120 },
      slots: { default: "content" },
    });
    expect(sidebarProps().popupFixedTop).toBe(120);
  });

  test("未传 popupFixedTop 时仍用 headerHeight（回归默认行为）", () => {
    w = mount(YdLayout, {
      props: { hasSider: true, menuItems, headerHeight: 56 },
      slots: { default: "content" },
    });
    expect(sidebarProps().popupFixedTop).toBe(56);
  });

  test("popupHeightOffset 下传给侧边栏", () => {
    w = mount(YdLayout, {
      props: { hasSider: true, menuItems, popupHeightOffset: 24 },
      slots: { default: "content" },
    });
    expect(sidebarProps().popupHeightOffset).toBe(24);
  });
});

describe("YdSpin — duration 驱动动画周期", () => {
  let w: ReturnType<typeof mount> | null = null;

  afterEach(() => {
    w?.unmount();
    w = null;
  });

  test("duration 以 CSS 变量下发（默认 1.4s）", () => {
    w = mount(YdSpin);
    expect(w.find(".yd-spin__icon").attributes("style")).toContain("--yd-spin-duration: 1.4s");
  });

  test("自定义 duration 生效", () => {
    w = mount(YdSpin, { props: { duration: 3 } });
    expect(w.find(".yd-spin__icon").attributes("style")).toContain("--yd-spin-duration: 3s");
  });
});

describe("YdTabBar — maxHeight", () => {
  let w: ReturnType<typeof mount> | null = null;

  afterEach(() => {
    w?.unmount();
    w = null;
  });

  const tabs = [
    { key: "a", label: "标签A" },
    { key: "b", label: "标签B" },
  ];

  test("默认不限高（Layout Header 依赖标签栏撑满）", () => {
    w = mount(YdTabBar, { props: { tabs, modelValue: "a" } });
    expect(w.find(".yd-tabs__bar").attributes("style") ?? "").not.toContain("max-height");
  });

  test("传 maxHeight 时限制标签栏高度", () => {
    w = mount(YdTabBar, { props: { tabs, modelValue: "a", maxHeight: 48 } });
    expect(w.find(".yd-tabs__bar").attributes("style")).toContain("max-height: 48px");
    // 正对照：标签本体照旧渲染
    expect(w.findAll(".yd-tabs__tab").length).toBe(2);
  });
});
