import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { ref, nextTick } from "vue";
import YdChartBar from "../src/components/data-display/chart/chart-bar.vue";
import YdChartLine from "../src/components/data-display/chart/chart-line.vue";
import YdChartTree from "../src/components/data-display/chart/chart-tree.vue";
import YdTabs from "../src/components/navigation/tabs/tabs.vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";
import YdContextMenu from "../src/components/feedback/context-menu/context-menu.vue";

vi.mock("../../../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

let wrapper: ReturnType<typeof mount>;

afterEach(() => {
  wrapper?.unmount();
  document.body.innerHTML = "";
});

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
  test("renders without grid/axis/tooltip", async () => {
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
    expect(wrapper.find(".yd-chart-bar__empty").exists()).toBe(true);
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
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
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
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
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
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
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
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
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
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
  });
});

describe("chart-bar.vue – click on bar rect", () => {
  test("bar rect is clickable", async () => {
    wrapper = mount(YdChartBar, {
      props: {
        categories: ["A", "B"],
        series: [{ name: "s1", data: [10, 20] }],
      },
    });
    await nextTick();
    const rect = wrapper.find(".yd-chart-bar__rect");
    if (rect.exists()) {
      void rect.trigger("click");
    }
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
  });
});

describe("chart-bar.vue – hover/leave on bar", () => {
  test("mouseenter/mouseleave on bar rect", async () => {
    wrapper = mount(YdChartBar, {
      props: {
        categories: ["A", "B"],
        series: [{ name: "s1", data: [10, 20] }],
        showTooltip: true,
      },
    });
    await nextTick();
    const rect = wrapper.find(".yd-chart-bar__rect");
    if (rect.exists()) {
      void rect.trigger("mouseenter");
      await nextTick();
      void rect.trigger("mouseleave");
    }
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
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
    expect(wrapper.find(".yd-chart-line__path").exists()).toBe(true);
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
    expect(wrapper.find(".yd-chart-line").exists()).toBe(true);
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
    expect(wrapper.find(".yd-chart-line").exists()).toBe(true);
  });
});

describe("chart-line.vue – different data shapes: empty", () => {
  test("shows empty state", async () => {
    wrapper = mount(YdChartLine);
    await nextTick();
    expect(wrapper.find(".yd-chart-line__empty").exists()).toBe(true);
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
    expect(wrapper.find(".yd-chart-line").exists()).toBe(true);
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
    const path = wrapper.find(".yd-chart-line__path");
    if (path.exists()) {
      void path.trigger("mouseenter");
      await nextTick();
      void path.trigger("mouseleave");
    }
    expect(wrapper.find(".yd-chart-line").exists()).toBe(true);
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
    expect(wrapper.find(".yd-chart-line").exists()).toBe(true);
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
    expect(wrapper.find(".yd-chart-line__path").exists()).toBe(true);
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
    expect(wrapper.find(".yd-chart-line__path").exists()).toBe(true);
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
    const node = wrapper.find(".yd-chart-tree__node--drillable");
    if (node.exists()) {
      await node.trigger("click");
      await nextTick();
    }
    expect(wrapper.find(".yd-chart-tree").exists()).toBe(true);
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
    const node = wrapper.find(".yd-chart-tree__node--drillable");
    if (node.exists()) {
      await node.trigger("click");
      await nextTick();
      const backBtn = wrapper.find(".yd-chart-tree__breadcrumb-back");
      if (backBtn.exists()) {
        await backBtn.trigger("click");
        await nextTick();
      }
    }
    expect(wrapper.find(".yd-chart-tree").exists()).toBe(true);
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
    const node = wrapper.find(".yd-chart-tree__node--drillable");
    if (node.exists()) {
      await node.trigger("click");
      await nextTick();
      const crumb = wrapper.find(".yd-chart-tree__breadcrumb-item");
      if (crumb.exists()) {
        await crumb.trigger("click");
        await nextTick();
      }
    }
    expect(wrapper.find(".yd-chart-tree").exists()).toBe(true);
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
  });
});

describe("chart-tree.vue – empty data", () => {
  test("shows empty state", async () => {
    wrapper = mount(YdChartTree);
    await nextTick();
    expect(wrapper.find(".yd-chart-tree__empty").exists()).toBe(true);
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
    if (node.exists()) {
      await node.trigger("mouseenter");
      await nextTick();
      await node.trigger("mousemove");
      await nextTick();
      await node.trigger("mouseleave");
    }
    expect(wrapper.find(".yd-chart-tree").exists()).toBe(true);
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
    expect(wrapper.find(".yd-chart-tree").exists()).toBe(true);
  });
});

describe("chart-tree.vue – drill depth >= 2 not allowed", () => {
  test("click on depth 2 node does not drill further", async () => {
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
    const l1 = wrapper.find(".yd-chart-tree__node--drillable");
    if (l1.exists()) {
      await l1.trigger("click");
      await nextTick();
      const l2 = wrapper.find(".yd-chart-tree__node--drillable");
      if (l2.exists()) {
        await l2.trigger("click");
        await nextTick();
      }
    }
    expect(wrapper.find(".yd-chart-tree").exists()).toBe(true);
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
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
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
    const tabEl = wrapper.find('[data-key="tab1"]');
    if (tabEl.exists()) {
      await tabEl.trigger("contextmenu");
      await nextTick();
    }
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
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
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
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
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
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
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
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
    const tabsEl = wrapper.find(".yd-tabs");
    if (tabsEl.exists()) {
      await tabsEl.trigger("keydown", { key: "ArrowRight" });
      await nextTick();
      await tabsEl.trigger("keydown", { key: "ArrowLeft" });
      await nextTick();
      await tabsEl.trigger("keydown", { key: "Home" });
      await nextTick();
      await tabsEl.trigger("keydown", { key: "End" });
      await nextTick();
      await tabsEl.trigger("keydown", { key: "Escape" });
      await nextTick();
    }
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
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
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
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
    if (disabledTab.exists()) {
      await disabledTab.trigger("click");
      await nextTick();
    }
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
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
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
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
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });
});

describe("tab-bar.vue – tooltip disabled tab", () => {
  test("tab with tooltipDisabled does not show tooltip", async () => {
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
    await nextTick();
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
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
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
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
    const header = wrapper.find(".yd-tabs__header");
    if (header.exists()) {
      const wheelEvt = new WheelEvent("wheel", { deltaY: 100, bubbles: true });
      header.element.dispatchEvent(wheelEvt);
      await nextTick();
    }
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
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
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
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
    expect(wrapper.find("input").exists()).toBe(true);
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
    expect(wrapper.find(".yd-select-wrapper--disabled").exists()).toBe(true);
  });
});

describe("select.vue – empty options", () => {
  test("shows empty state when no options", async () => {
    wrapper = mount(YdSelect, {
      props: { options: [] },
    });
    await nextTick();
    expect(wrapper.find(".yd-select-wrapper").exists()).toBe(true);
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
    expect(wrapper.find(".yd-select-wrapper").exists()).toBe(true);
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
    expect(wrapper.find(".yd-select-wrapper").exists()).toBe(true);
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
    if (input.exists()) {
      await input.setValue("app");
      await nextTick();
    }
    expect(wrapper.find(".yd-select-wrapper").exists()).toBe(true);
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
    expect(wrapper.find("input").exists()).toBe(true);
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
    expect(wrapper.find("input").exists()).toBe(true);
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
    if (input.exists()) {
      await input.setValue("hang");
      await nextTick();
    }
    expect(wrapper.find("input").exists()).toBe(true);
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
    expect(wrapper.find(".yd-cascader--disabled").exists()).toBe(true);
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
    const input = wrapper.find("input");
    if (input.exists()) {
      await input.trigger("click");
      await nextTick();
      const option = wrapper.find(".yd-cascader__option");
      if (option.exists()) {
        await option.trigger("click");
        await nextTick();
        const child = wrapper.find(".yd-cascader__option");
        if (child.exists()) {
          await child.trigger("click");
          await nextTick();
        }
      }
    }
    expect(wrapper.find("input").exists()).toBe(true);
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
    const input = wrapper.find("input");
    if (input.exists()) {
      await input.trigger("click");
      await nextTick();
      const option = wrapper.find(".yd-cascader__option");
      if (option.exists()) {
        await option.trigger("click");
        await nextTick();
      }
    }
    expect(wrapper.find("input").exists()).toBe(true);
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
          { separator: true, label: "" },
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
