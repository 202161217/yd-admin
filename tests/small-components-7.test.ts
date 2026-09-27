/**
 * Batch 7 – small components: button-group, card, timeline, breadcrumb, spin, divider.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdButtonGroup from "../src/components/base/button-group/button-group.vue";
import YdCard from "../src/components/data-display/card/card.vue";
import YdTimeline from "../src/components/data-display/timeline/timeline.vue";
import YdBreadcrumb from "../src/components/navigation/breadcrumb/breadcrumb.vue";
import YdSpin from "../src/components/feedback/spin/spin.vue";
import YdDivider from "../src/components/layout/divider/divider.vue";
import { YD_FORM_KEY } from "../src/constants/injection-keys";
import { t } from "../src/locales";

afterEach(() => {
  document.body.innerHTML = "";
});

// ─── ButtonGroup ────────────────────────────────────────────
describe("YdButtonGroup", () => {
  test("renders with role group", () => {
    const wrapper = mount(YdButtonGroup, {
      slots: { default: "<button>B1</button>" },
    });
    expect(wrapper.attributes("role")).toBe("group");
    expect(wrapper.text()).toBe("B1");
  });

  test("default size class", () => {
    const wrapper = mount(YdButtonGroup);
    expect(wrapper.classes()).toContain("yd-button-group");
  });

  test("size prop applies modifier", () => {
    const wrapper = mount(YdButtonGroup, { props: { size: "small" } });
    expect(wrapper.classes()).toContain("yd-button-group--small");
  });

  test("vertical prop applies modifier", () => {
    const wrapper = mount(YdButtonGroup, { props: { vertical: true } });
    expect(wrapper.classes()).toContain("yd-button-group--vertical");
  });

  test("size from form context", () => {
    const wrapper = mount(YdButtonGroup, {
      global: {
        provide: {
          [YD_FORM_KEY]: { size: { value: "large" } },
        },
      },
    });
    expect(wrapper.classes()).toContain("yd-button-group--large");
  });
});

// ─── Card ───────────────────────────────────────────────────
describe("YdCard", () => {
  test("renders body slot", () => {
    const wrapper = mount(YdCard, { slots: { default: "Content" } });
    expect(wrapper.text()).toContain("Content");
    expect(wrapper.find(".yd-card").exists()).toBe(true);
  });

  test("title prop renders header", () => {
    const wrapper = mount(YdCard, { props: { title: "My Card" } });
    expect(wrapper.find(".yd-card__title").text()).toBe("My Card");
  });

  test("header slot overrides title", () => {
    const wrapper = mount(YdCard, {
      props: { title: "Default" },
      slots: { header: "<b>Custom</b>" },
    });
    expect(wrapper.find("b").text()).toBe("Custom");
  });

  test("footer slot renders", () => {
    const wrapper = mount(YdCard, { slots: { footer: "Footer" } });
    expect(wrapper.find(".yd-card__footer").text()).toBe("Footer");
  });

  test("bordered prop", () => {
    const b = mount(YdCard, { props: { bordered: true } });
    expect(b.find(".yd-card").classes()).toContain("yd-card--bordered");
    const nb = mount(YdCard, { props: { bordered: false } });
    expect(nb.find(".yd-card").classes()).not.toContain("yd-card--bordered");
  });

  test("shadow prop", () => {
    const a = mount(YdCard, { props: { shadow: "always" } });
    expect(a.find(".yd-card").classes()).toContain("yd-card--shadow");
    const h = mount(YdCard, { props: { shadow: "hover" } });
    expect(h.find(".yd-card").classes()).toContain("yd-card--shadow-hover");
    const n = mount(YdCard, { props: { shadow: "never" } });
    expect(n.find(".yd-card").classes()).not.toContain("yd-card--shadow");
  });

  test("padding prop", () => {
    const wrapper = mount(YdCard, { props: { padding: "large" } });
    expect(wrapper.find(".yd-card").classes()).toContain("yd-card--padding-large");
  });
});

// ─── Timeline ───────────────────────────────────────────────
describe("YdTimeline", () => {
  test("renders items", () => {
    const wrapper = mount(YdTimeline, {
      props: {
        items: [
          { label: "Step 1", description: "First step" },
          { label: "Step 2", description: "Second step" },
        ],
      },
    });
    expect(wrapper.findAll(".yd-timeline__item").length).toBe(2);
    expect(wrapper.text()).toContain("Step 1");
    expect(wrapper.text()).toContain("First step");
  });

  test("mode modifier", () => {
    const wrapper = mount(YdTimeline, { props: { mode: "alternate" } });
    expect(wrapper.classes()).toContain("yd-timeline--alternate");
  });

  test("mode modifier", () => {
    const wrapper = mount(YdTimeline, { props: { mode: "alternate" } });
    expect(wrapper.classes()).toContain("yd-timeline--alternate");
  });

  test("empty items shows YdEmpty", () => {
    const wrapper = mount(YdTimeline, { props: { items: [] } });
    expect(wrapper.find(".yd-empty").exists()).toBe(true);
  });

  test("showEmpty false hides empty", () => {
    const wrapper = mount(YdTimeline, {
      props: { items: [], showEmpty: false },
    });
    expect(wrapper.find(".yd-empty").exists()).toBe(false);
  });

  test("custom emptyText", () => {
    const wrapper = mount(YdTimeline, {
      props: { items: [], emptyText: "No data" },
    });
    expect(wrapper.text()).toContain("No data");
  });

  test("item dot slot", () => {
    const wrapper = mount(YdTimeline, {
      props: { items: [{ label: "L" }] },
      slots: { "dot-0": "<span class='custom-dot'>X</span>" },
    });
    expect(wrapper.find(".custom-dot").exists()).toBe(true);
  });

  test("item content slot", () => {
    const wrapper = mount(YdTimeline, {
      props: { items: [{ label: "L" }] },
      slots: { "content-0": "<i>extra</i>" },
    });
    expect(wrapper.find("i").text()).toBe("extra");
  });
});

// ─── Breadcrumb ─────────────────────────────────────────────
describe("YdBreadcrumb", () => {
  test("renders items with separators", () => {
    const wrapper = mount(YdBreadcrumb, {
      props: {
        items: [{ label: "Home" }, { label: "Page" }],
      },
    });
    expect(wrapper.find(".yd-breadcrumb__current").text()).toBe("Page");
    expect(wrapper.find(".yd-breadcrumb__link").text()).toBe("Home");
    expect(wrapper.find(".yd-breadcrumb__separator").text()).toBe("/");
  });

  test("custom separator", () => {
    const wrapper = mount(YdBreadcrumb, {
      props: {
        items: [{ label: "A" }, { label: "B" }],
        separator: ">",
      },
    });
    expect(wrapper.find(".yd-breadcrumb__separator").text()).toBe(">");
  });

  test("link with href", () => {
    const wrapper = mount(YdBreadcrumb, {
      props: {
        items: [{ label: "Home", to: "/" }, { label: "Current" }],
      },
    });
    const link = wrapper.find(".yd-breadcrumb__link");
    expect(link.attributes("href")).toBe("/");
  });

  test("span without href", () => {
    const wrapper = mount(YdBreadcrumb, {
      props: {
        items: [{ label: "Home" }, { label: "Current" }],
      },
    });
    const link = wrapper.find(".yd-breadcrumb__link");
    expect(link.element.tagName).toBe("SPAN");
  });

  test("empty items renders nothing", () => {
    const wrapper = mount(YdBreadcrumb, { props: { items: [] } });
    expect(wrapper.findAll("li").length).toBe(0);
  });

  test("nav has aria-label", () => {
    const wrapper = mount(YdBreadcrumb, {
      props: { items: [{ label: "Home" }] },
    });
    expect(wrapper.find("nav").attributes("aria-label")).toBe(t("breadcrumb.ariaLabel"));
  });
});

// ─── Spin ───────────────────────────────────────────────────
describe("YdSpin", () => {
  test("renders loading by default", () => {
    const wrapper = mount(YdSpin);
    expect(wrapper.classes()).toContain("yd-spin--loading");
    expect(wrapper.find("svg").exists()).toBe(true);
  });

  test("loading false hides spin class", () => {
    const wrapper = mount(YdSpin, { props: { loading: false } });
    expect(wrapper.classes()).not.toContain("yd-spin--loading");
  });

  test("tip text displays", () => {
    const wrapper = mount(YdSpin, { props: { tip: "Loading..." } });
    expect(wrapper.find(".yd-spin__text").text()).toBe("Loading...");
  });

  test("size applies to svg", () => {
    const wrapper = mount(YdSpin, { props: { size: 48 } });
    const svg = wrapper.find("svg");
    expect(svg.attributes("width")).toBe("48");
    expect(svg.attributes("height")).toBe("48");
  });

  test("duration prop is accepted for API compatibility", () => {
    const wrapper = mount(YdSpin, { props: { duration: 2 } });
    expect(wrapper.props("duration")).toBe(2);
    // Animation is now controlled by CSS class on svg element, not inline style
    expect(wrapper.find(".yd-spin__icon > svg").exists()).toBe(true);
  });

  test("indicator slot overrides svg", () => {
    const wrapper = mount(YdSpin, {
      slots: { indicator: "<div class='custom'>Loading</div>" },
    });
    expect(wrapper.find(".custom").exists()).toBe(true);
    expect(wrapper.find("svg").exists()).toBe(false);
  });

  test("text slot overrides tip", () => {
    const wrapper = mount(YdSpin, {
      props: { tip: "default" },
      slots: { default: "Custom text" },
    });
    expect(wrapper.find(".yd-spin__text").text()).toBe("Custom text");
  });
});

// ─── Divider ────────────────────────────────────────────────
describe("YdDivider", () => {
  test("renders horizontal by default", () => {
    const wrapper = mount(YdDivider);
    expect(wrapper.classes()).toContain("yd-divider--horizontal");
  });

  test("vertical direction", () => {
    const wrapper = mount(YdDivider, { props: { direction: "vertical" } });
    expect(wrapper.classes()).toContain("yd-divider--vertical");
  });

  test("type modifiers", () => {
    const d = mount(YdDivider, { props: { type: "dashed" } });
    expect(d.classes()).toContain("yd-divider--dashed");
    const o = mount(YdDivider, { props: { type: "dotted" } });
    expect(o.classes()).toContain("yd-divider--dotted");
  });

  test("align modifiers", () => {
    const l = mount(YdDivider, { props: { align: "left" } });
    expect(l.classes()).toContain("yd-divider--left");
    const r = mount(YdDivider, { props: { align: "right" } });
    expect(r.classes()).toContain("yd-divider--right");
  });

  test("variant modifiers", () => {
    for (const v of ["primary", "success", "warning", "error"]) {
      const w = mount(YdDivider, { props: { variant: v } });
      expect(w.classes()).toContain(`yd-divider--${v}`);
    }
  });

  test("dashed deprecated prop", () => {
    const wrapper = mount(YdDivider, { props: { dashed: true } });
    expect(wrapper.classes()).toContain("yd-divider--dashed");
  });

  test("content slot", () => {
    const wrapper = mount(YdDivider, { slots: { default: "or" } });
    expect(wrapper.find(".yd-divider__content").text()).toBe("or");
  });

  test("no content slot hides content element", () => {
    const wrapper = mount(YdDivider);
    expect(wrapper.find(".yd-divider__content").exists()).toBe(false);
  });
});
