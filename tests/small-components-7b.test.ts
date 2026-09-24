/**
 * Batch 7b – stepper, steps, empty, anchor tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdStepper from "../src/components/navigation/stepper/stepper.vue";
import YdSteps from "../src/components/navigation/steps/steps.vue";
import YdEmpty from "../src/components/data-display/empty/empty.vue";
import YdAnchor from "../src/components/navigation/anchor/anchor.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

// ─── Stepper ────────────────────────────────────────────────
describe("YdStepper", () => {
  const items = [
    { title: "Step 1", description: "First" },
    { title: "Step 2" },
    { title: "Step 3" },
  ];

  test("renders items with titles", () => {
    const wrapper = mount(YdStepper, { props: { items } });
    expect(wrapper.findAll(".yd-stepper__item").length).toBe(3);
    expect(wrapper.text()).toContain("Step 1");
    expect(wrapper.text()).toContain("Step 2");
  });

  test("current step is active", () => {
    const wrapper = mount(YdStepper, { props: { items, current: 1 } });
    const itemEls = wrapper.findAll(".yd-stepper__item");
    expect(itemEls[1].classes()).toContain("yd-stepper__item--active");
  });

  test("finished steps have finish class", () => {
    const wrapper = mount(YdStepper, { props: { items, current: 2 } });
    const itemEls = wrapper.findAll(".yd-stepper__item");
    expect(itemEls[0].classes()).toContain("yd-stepper__item--finish");
    expect(itemEls[1].classes()).toContain("yd-stepper__item--finish");
  });

  test("error status applies class", () => {
    const errItems = [{ title: "Step 1", status: "error" as const }];
    const wrapper = mount(YdStepper, { props: { items: errItems } });
    expect(wrapper.find(".yd-stepper__item").classes()).toContain("yd-stepper__item--error");
  });

  test("direction modifier", () => {
    const wrapper = mount(YdStepper, { props: { items, direction: "vertical" } });
    expect(wrapper.classes()).toContain("yd-stepper--vertical");
  });

  test("size modifier", () => {
    const wrapper = mount(YdStepper, { props: { items, size: "small" } });
    expect(wrapper.classes()).toContain("yd-stepper--small");
  });

  test("clickable modifier", () => {
    const wrapper = mount(YdStepper, {
      props: { items, clickable: true, current: 1 },
    });
    expect(wrapper.classes()).toContain("yd-stepper--clickable");
  });

  test("click emits click and change", async () => {
    const wrapper = mount(YdStepper, {
      props: { items, clickable: true, current: 1 },
    });
    await wrapper.findAll(".yd-stepper__item")[0].trigger("click");
    expect(wrapper.emitted("click")![0]).toEqual([0]);
    expect(wrapper.emitted("change")![0]).toEqual([0]);
  });

  test("click on current emits click but not change", async () => {
    const wrapper = mount(YdStepper, {
      props: { items, clickable: true, current: 1 },
    });
    await wrapper.findAll(".yd-stepper__item")[1].trigger("click");
    expect(wrapper.emitted("click")![0]).toEqual([1]);
    expect(wrapper.emitted("change")).toBeFalsy();
  });

  test("readonly blocks click", async () => {
    const wrapper = mount(YdStepper, {
      props: { items, clickable: true, current: 1, readonly: true },
    });
    await wrapper.findAll(".yd-stepper__item")[0].trigger("click");
    expect(wrapper.emitted("click")).toBeFalsy();
  });

  test("description renders", () => {
    const wrapper = mount(YdStepper, { props: { items } });
    expect(wrapper.find(".yd-stepper__description").text()).toBe("First");
  });

  test("lines rendered between items", () => {
    const wrapper = mount(YdStepper, { props: { items } });
    expect(wrapper.findAll(".yd-stepper__line").length).toBe(2);
  });

  test("aria-current on active step", () => {
    const wrapper = mount(YdStepper, { props: { items, current: 1 } });
    const itemEls = wrapper.findAll(".yd-stepper__item");
    expect(itemEls[1].attributes("aria-current")).toBe("step");
  });

  test("keyboard enter triggers click", async () => {
    const wrapper = mount(YdStepper, {
      props: { items, clickable: true, current: 1 },
    });
    await wrapper.findAll(".yd-stepper__item")[0].trigger("keydown.enter");
    expect(wrapper.emitted("click")![0]).toEqual([0]);
  });
});

// ─── Steps (delegates to Stepper) ───────────────────────────
describe("YdSteps", () => {
  test("renders through stepper", () => {
    const wrapper = mount(YdSteps, {
      props: {
        items: [{ title: "A" }, { title: "B" }],
        current: 0,
      },
    });
    expect(wrapper.text()).toContain("A");
    expect(wrapper.text()).toContain("B");
  });
});

// ─── Empty ──────────────────────────────────────────────────
describe("YdEmpty", () => {
  test("renders with default description", () => {
    const wrapper = mount(YdEmpty);
    expect(wrapper.find(".yd-empty").exists()).toBe(true);
    expect(wrapper.find(".yd-empty__description").exists()).toBe(true);
  });

  test("description prop", () => {
    const wrapper = mount(YdEmpty, { props: { description: "No data" } });
    expect(wrapper.find(".yd-empty__description").text()).toBe("No data");
  });

  test("title prop", () => {
    const wrapper = mount(YdEmpty, { props: { title: "Empty" } });
    expect(wrapper.find(".yd-empty__title").text()).toBe("Empty");
  });

  test("title slot", () => {
    const wrapper = mount(YdEmpty, {
      slots: { title: "<b>Custom</b>" },
    });
    expect(wrapper.find("b").text()).toBe("Custom");
  });

  test("description slot", () => {
    const wrapper = mount(YdEmpty, {
      slots: { default: "Custom desc" },
    });
    expect(wrapper.find(".yd-empty__description").text()).toBe("Custom desc");
  });

  test("imageUrl renders image", () => {
    const wrapper = mount(YdEmpty, {
      props: { imageUrl: "https://example.com/empty.png" },
    });
    const img = wrapper.find("img");
    expect(img.exists()).toBe(true);
    expect(img.attributes("src")).toBe("https://example.com/empty.png");
  });

  test("image slot overrides", () => {
    const wrapper = mount(YdEmpty, {
      slots: { image: "<div class='custom-img'>X</div>" },
    });
    expect(wrapper.find(".custom-img").exists()).toBe(true);
  });

  test("type prop renders icon", () => {
    const wrapper = mount(YdEmpty, { props: { type: "search" } });
    expect(wrapper.find(".yd-empty__icon-circle").exists()).toBe(true);
  });

  test("icon prop overrides type icon", () => {
    const wrapper = mount(YdEmpty, { props: { icon: "warning" } });
    expect(wrapper.find(".yd-empty__icon-circle").exists()).toBe(true);
  });

  test("size modifier", () => {
    for (const s of ["small", "medium", "large"]) {
      const wrapper = mount(YdEmpty, { props: { size: s } });
      expect(wrapper.find(".yd-empty").classes()).toContain(`yd-empty--${s}`);
    }
  });

  test("action slot", () => {
    const wrapper = mount(YdEmpty, {
      slots: { action: "<button>Add</button>" },
    });
    expect(wrapper.find(".yd-empty__action button").exists()).toBe(true);
  });
});

// ─── Anchor ─────────────────────────────────────────────────
describe("YdAnchor", () => {
  const items = [
    { title: "Section 1", href: "#sec1" },
    { title: "Section 2", href: "#sec2" },
  ];

  test("renders anchor links", () => {
    const wrapper = mount(YdAnchor, { props: { items } });
    expect(wrapper.findAll(".yd-anchor__link").length).toBe(2);
    expect(wrapper.text()).toContain("Section 1");
  });

  test("click sets active and emits change", async () => {
    const wrapper = mount(YdAnchor, { props: { items } });
    await wrapper.findAll("a")[0].trigger("click");
    expect(wrapper.emitted("change")![0]).toEqual(["#sec1"]);
    expect(wrapper.find(".yd-anchor__title--active").exists()).toBe(true);
  });

  test("children render nested links", () => {
    const wrapper = mount(YdAnchor, {
      props: {
        items: [
          {
            title: "Parent",
            href: "#p",
            children: [{ title: "Child", href: "#c" }],
          },
        ],
      },
    });
    expect(wrapper.find(".yd-anchor__children").exists()).toBe(true);
    expect(wrapper.find(".yd-anchor__child").text()).toBe("Child");
  });

  test("child click emits change", async () => {
    const wrapper = mount(YdAnchor, {
      props: {
        items: [
          {
            title: "Parent",
            href: "#p",
            children: [{ title: "Child", href: "#c" }],
          },
        ],
      },
    });
    await wrapper.find(".yd-anchor__child").trigger("click");
    expect(wrapper.emitted("change")![0]).toEqual(["#c"]);
  });

  test("no items renders empty", () => {
    const wrapper = mount(YdAnchor, { props: { items: [] } });
    expect(wrapper.findAll(".yd-anchor__link").length).toBe(0);
  });
});
