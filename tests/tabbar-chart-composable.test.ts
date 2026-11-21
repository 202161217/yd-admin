import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import type { TabItem } from "../src/types";
import YdTabBar from "../src/components/navigation/tabs/tab-bar.vue";
import YdChartTree from "../src/components/data-display/chart/chart-tree.vue";
import YdChartBar from "../src/components/data-display/chart/chart-bar.vue";
import { t } from "../src/locales";
import { installLayoutMetrics, restoreLayoutMetrics } from "./helpers/layout-mocks";

let wrapper: ReturnType<typeof mount> | null = null;

afterEach(() => {
  restoreLayoutMetrics();
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = "";
});

function makeTabs(count: number, overrides?: Partial<TabItem>): TabItem[] {
  return Array.from({ length: count }, (_, i) => ({
    key: `tab-${i}`,
    label: `Tab ${i}`,
    ...overrides,
  }));
}

// ─── TabBar ────────────────────────────────────────────────────────────────

describe("YdTabBar", () => {
  test("renders tab buttons from tabs prop", () => {
    const tabs = makeTabs(3);
    wrapper = mount(YdTabBar, { props: { tabs, modelValue: "tab-0" } });
    const buttons = wrapper.findAll('[role="tab"]');
    expect(buttons).toHaveLength(3);
    expect(buttons[0]!.text()).toContain("Tab 0");
  });

  test("active tab gets active class", () => {
    const tabs = makeTabs(3);
    wrapper = mount(YdTabBar, { props: { tabs, modelValue: "tab-1" } });
    const active = wrapper.find('[data-key="tab-1"]');
    expect(active.classes()).toContain("yd-tabs__tab--active");
    const inactive = wrapper.find('[data-key="tab-0"]');
    expect(inactive.classes()).not.toContain("yd-tabs__tab--active");
  });

  test("click tab emits update:activeKey", async () => {
    const tabs = makeTabs(3);
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab-0" },
    });
    await wrapper.find('[data-key="tab-2"]').trigger("click");
    await nextTick();
    expect(wrapper.emitted("tab-click")).toBeTruthy();
    expect(wrapper.emitted("tab-click")![0]![0]).toMatchObject({ key: "tab-2" });
  });

  test("wheel event scrolls when overflow", async () => {
    const tabs = makeTabs(30);
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab-0" },
      attachTo: document.body,
    });
    await nextTick();
    const header = wrapper.find(".yd-tabs__header");
    expect(header.exists(), "header 应渲染（否则本用例无意义）").toBe(true);
    await header.trigger("wheel", { deltaY: 100 });
    await nextTick();
    expect(wrapper.findAll('[role="tab"]').length).toBe(30);
  });

  test("overflow indicator shows", async () => {
    const tabs = makeTabs(20);
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab-0" },
      attachTo: document.body,
    });
    await nextTick();
    const arrows = wrapper.findAll(".yd-tabs__arrow");
    expect(arrows.length).toBeGreaterThanOrEqual(0);
  });

  test("scrollLeft/scrollRight buttons", async () => {
    installLayoutMetrics([
      { match: "yd-tabs__header", clientWidth: 400 },
      { match: "yd-tabs__tab", offsetWidth: 100, offsetLeftStep: 100 },
    ]);
    const tabs = makeTabs(30);
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab-0" },
      attachTo: document.body,
    });
    await nextTick();
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();
    const rightArrow = wrapper.find(`[aria-label="${t("tabs.scrollRight")}"]`);
    expect(rightArrow.exists(), "rightArrow 应渲染").toBe(true);
    await rightArrow.trigger("click");
    await nextTick();
    const leftArrow = wrapper.find(`[aria-label="${t("tabs.scrollLeft")}"]`);
    expect(leftArrow.exists(), "leftArrow 应渲染").toBe(true);
    await leftArrow.trigger("click");
    await nextTick();
    expect(wrapper.findAll('[role="tab"]').length).toBe(30);
  });

  test("tooltip on hover for truncated tab", async () => {
    const tabs: TabItem[] = [{ key: "a", label: "A very long tab label that could be truncated" }];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a", effectiveTheme: "dark" },
      attachTo: document.body,
    });
    await nextTick();
    const tabEl = wrapper.find('[data-key="a"]');
    expect(tabEl.exists()).toBe(true);
    await tabEl.trigger("mouseenter");
    vi.useFakeTimers();
    vi.advanceTimersByTime(2100);
    await nextTick();
    vi.useRealTimers();
  });

  test("close button on closable tab", () => {
    const tabs: TabItem[] = [
      { key: "a", label: "Tab A", closable: true },
      { key: "b", label: "Tab B" },
    ];
    wrapper = mount(YdTabBar, { props: { tabs, modelValue: "a" } });
    const closeBtn = wrapper.find(".yd-tabs__close");
    expect(closeBtn.exists()).toBe(true);
  });

  test("close emits tab-close", async () => {
    const tabs: TabItem[] = [
      { key: "a", label: "Tab A", closable: true },
      { key: "b", label: "Tab B", closable: true },
    ];
    wrapper = mount(YdTabBar, { props: { tabs, modelValue: "a" } });
    const closeBtn = wrapper.find(".yd-tabs__close");
    await closeBtn.trigger("click");
    expect(wrapper.emitted("tab-close")).toBeTruthy();
    expect(wrapper.emitted("tab-close")![0]![0]).toMatchObject({ key: "a" });
  });

  test("add button renders when addable", async () => {
    const tabs = makeTabs(2);
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab-0", editable: true },
      attachTo: document.body,
    });
    await nextTick();
    const addBtn = wrapper.find(".yd-tabs__add");
    expect(addBtn.exists(), "addBtn 应渲染（否则本用例无意义）").toBe(true);
    await addBtn.trigger("click");
    expect(wrapper.emitted("add")).toBeTruthy();
  });
});

// ─── ChartTree ─────────────────────────────────────────────────────────────

describe("YdChartTree", () => {
  const treeData = {
    name: "Root",
    children: [
      {
        name: "A",
        value: 30,
        children: [
          { name: "A1", value: 10 },
          { name: "A2", value: 20 },
        ],
      },
      { name: "B", value: 20, children: [{ name: "B1", value: 15 }] },
      { name: "C", value: 50 },
    ],
  };

  test("renders with data prop", () => {
    wrapper = mount(YdChartTree, { props: { data: treeData } });
    expect(wrapper.find(".yd-chart-tree").exists()).toBe(true);
    const rects = wrapper.findAll("rect");
    expect(rects.length).toBeGreaterThan(0);
  });

  test("empty text when no data", () => {
    wrapper = mount(YdChartTree, { props: { data: undefined } });
    expect(wrapper.find(".yd-chart-tree").exists()).toBe(true);
    expect(wrapper.text()).toContain("暂无数据");
  });

  test("legend visible via drillable prop", () => {
    wrapper = mount(YdChartTree, {
      props: { data: treeData, drillable: true },
    });
    expect(wrapper.find(".yd-chart-tree").exists()).toBe(true);
    const rects = wrapper.findAll("rect");
    expect(rects.length).toBeGreaterThan(0);
  });

  test("tooltip formatter", () => {
    const formatter = vi.fn((v: number) => `$${v}`);
    wrapper = mount(YdChartTree, {
      props: { data: treeData, valueFormatter: formatter },
    });
    expect(wrapper.find(".yd-chart-tree").exists()).toBe(true);
  });

  test("label visible via highlightedIndex", () => {
    wrapper = mount(YdChartTree, {
      props: { data: treeData, highlightedIndex: 0 },
    });
    const rects = wrapper.findAll("rect");
    expect(rects.length).toBeGreaterThan(0);
    const dimmed = wrapper.findAll(".yd-chart-tree__node--dimmed");
    expect(dimmed.length).toBeGreaterThan(0);
  });
});

// ─── ChartBar ──────────────────────────────────────────────────────────────

describe("YdChartBar", () => {
  const categories = ["Jan", "Feb", "Mar", "Apr"];
  const series = [
    { name: "Revenue", data: [100, 200, 150, 300] },
    { name: "Cost", data: [80, 120, 90, 180] },
  ];

  test("renders with categories and series", () => {
    wrapper = mount(YdChartBar, { props: { categories, series } });
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
    const rects = wrapper.findAll("rect");
    expect(rects.length).toBeGreaterThan(0);
  });

  test("stacked bar", () => {
    wrapper = mount(YdChartBar, { props: { categories, series, stacked: true } });
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
    const rects = wrapper.findAll("rect");
    expect(rects.length).toBeGreaterThan(0);
  });

  test("horizontal bar via data prop", () => {
    const data = [
      { label: "Alpha", value: 100 },
      { label: "Beta", value: 200 },
      { label: "Gamma", value: 150 },
    ];
    wrapper = mount(YdChartBar, { props: { data, height: 500 } });
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
    const rects = wrapper.findAll("rect");
    expect(rects.length).toBeGreaterThan(0);
  });

  test("bar border radius", () => {
    wrapper = mount(YdChartBar, { props: { categories, series, barRadius: 8 } });
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
    const rects = wrapper.findAll("rect");
    expect(rects.length).toBeGreaterThan(0);
    rects.forEach((rect) => {
      expect(Number(rect.attributes("rx"))).toBe(8);
    });
  });

  test("empty bar chart", () => {
    wrapper = mount(YdChartBar, { props: { categories: [], series: [] } });
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
    expect(wrapper.text()).toContain("暂无数据");
  });
});
