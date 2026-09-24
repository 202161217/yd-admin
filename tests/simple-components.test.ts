/**
 * 小组件测试：YdButtonGroup / YdCard / YdTimeline / FlowGroup / YdImagePreviewGroup。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdButtonGroup from "../src/components/base/button-group/button-group.vue";
import YdCard from "../src/components/data-display/card/card.vue";
import YdTimeline from "../src/components/data-display/timeline/timeline.vue";
import FlowGroup from "../src/components/data-display/flow-chart/components/flow-group.vue";
import YdImagePreviewGroup from "../src/components/data-display/image/image-preview-group.vue";
import type { FlowGroup as FlowGroupType } from "../src/components/data-display/flow-chart/types";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdButtonGroup", () => {
  test("renders the slot inside a group with the base class", () => {
    const wrapper = mount(YdButtonGroup, { slots: { default: "<button>A</button>" } });
    expect(wrapper.attributes("role")).toBe("group");
    expect(wrapper.find("button").text()).toBe("A");
  });

  test("applies the size modifier class", () => {
    const wrapper = mount(YdButtonGroup, { props: { size: "small" } });
    expect(wrapper.find(".yd-button-group--small").exists()).toBe(true);
  });

  test("applies the vertical modifier class", () => {
    const wrapper = mount(YdButtonGroup, { props: { vertical: true } });
    expect(wrapper.find(".yd-button-group--vertical").exists()).toBe(true);
  });
});

describe("YdCard", () => {
  test("renders title in the header", () => {
    const wrapper = mount(YdCard, { props: { title: "Hello" } });
    expect(wrapper.find(".yd-card__header h3").text()).toBe("Hello");
  });

  test("omits the header when there is no title or header slot", () => {
    const wrapper = mount(YdCard);
    expect(wrapper.find(".yd-card__header").exists()).toBe(false);
  });

  test("header slot overrides the title", () => {
    const wrapper = mount(YdCard, {
      props: { title: "Fallback" },
      slots: { header: "<strong>Custom</strong>" },
    });
    expect(wrapper.find(".yd-card__header strong").text()).toBe("Custom");
    expect(wrapper.find(".yd-card__header h3").exists()).toBe(false);
  });

  test("renders the default and footer slots", () => {
    const wrapper = mount(YdCard, {
      slots: { default: "<p>body</p>", footer: "<small>foot</small>" },
    });
    expect(wrapper.find(".yd-card__body p").text()).toBe("body");
    expect(wrapper.find(".yd-card__footer small").text()).toBe("foot");
  });

  test("applies bordered and shadow classes", () => {
    const wrapper = mount(YdCard, { props: { bordered: false, shadow: "hover" } });
    expect(wrapper.find(".yd-card--bordered").exists()).toBe(false);
    expect(wrapper.find(".yd-card--shadow-hover").exists()).toBe(true);
    expect(wrapper.find(".yd-card--shadow").exists()).toBe(false);
  });

  test("applies the padding modifier class", () => {
    const wrapper = mount(YdCard, { props: { padding: "none" } });
    expect(wrapper.find(".yd-card--padding-none").exists()).toBe(true);
  });
});

describe("YdTimeline", () => {
  const items = [
    { label: "L1", description: "D1", content: "C1", dot: "dot1", color: "red" },
    { label: "L2", description: "D2" },
  ];

  test("renders items with label, description, content and dot", () => {
    const wrapper = mount(YdTimeline, { props: { items } });
    const text = wrapper.text();
    expect(text).toContain("L1");
    expect(text).toContain("D1");
    expect(text).toContain("C1");
    expect(text).toContain("dot1");
    expect(wrapper.findAll(".yd-timeline__item")).toHaveLength(2);
  });

  test("uses the per-item color class", () => {
    const wrapper = mount(YdTimeline, { props: { items } });
    expect(wrapper.find(".yd-timeline__dot--red").exists()).toBe(true);
    expect(wrapper.find(".yd-timeline__dot--primary").exists()).toBe(true);
  });

  test("applies type and mode classes", () => {
    const wrapper = mount(YdTimeline, { props: { items, type: "alternate", mode: "alternate" } });
    expect(wrapper.find(".yd-timeline--alternate").exists()).toBe(true);
  });

  test("renders an empty state when there are no items", () => {
    const wrapper = mount(YdTimeline, { props: { items: [], emptyText: "暂无记录" } });
    expect(wrapper.text()).toContain("暂无记录");
  });

  test("hides the empty state when showEmpty is false", () => {
    const wrapper = mount(YdTimeline, { props: { items: [], showEmpty: false } });
    expect(wrapper.text()).not.toContain("暂无数据");
  });

  test("renders per-index content slots", () => {
    const wrapper = mount(YdTimeline, {
      props: { items },
      slots: { "content-1": "<b>custom content</b>" },
    });
    expect(wrapper.find(".yd-timeline__content b").text()).toBe("custom content");
  });
});

describe("FlowGroup", () => {
  const group: FlowGroupType = {
    id: "g1",
    label: "Group A",
    x: 10,
    y: 20,
    width: 100,
    height: 80,
    collapsed: false,
    color: "#fff",
    borderColor: "#000",
  };

  test("renders the label and group geometry", () => {
    const wrapper = mount(FlowGroup, { props: { group } });
    expect(wrapper.text()).toContain("Group A");
    expect(wrapper.find("rect").exists()).toBe(true);
  });

  test("emits toggleCollapse when the toggle is clicked", async () => {
    const wrapper = mount(FlowGroup, { props: { group } });
    await wrapper.find(".yd-flow-chart__group-toggle").trigger("click");
    expect(wrapper.emitted("toggle-collapse")).toBeTruthy();
    expect(wrapper.emitted("toggle-collapse")![0]).toEqual(["g1"]);
  });

  test("shows a plus sign when collapsed", () => {
    const wrapper = mount(FlowGroup, {
      props: { group: { ...group, collapsed: true } },
    });
    expect(wrapper.find(".yd-flow-chart__group-toggle").text()).toBe("+");
  });
});

describe("YdImagePreviewGroup", () => {
  test("renders the default slot", () => {
    const wrapper = mount(YdImagePreviewGroup, { slots: { default: "<span>img</span>" } });
    expect(wrapper.text()).toContain("img");
    expect(wrapper.find(".yd-image-preview-group").exists()).toBe(true);
  });
});
