/**
 * YdSplit split component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdSplit from "../src/components/layout/split/split.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdSplit", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders with default props", () => {
    wrapper = mount(YdSplit, {
      slots: { first: "First", second: "Second" },
    });
    expect(wrapper.find(".yd-split").exists()).toBe(true);
    expect(wrapper.text()).toContain("First");
    expect(wrapper.text()).toContain("Second");
  });

  test("horizontal direction class", () => {
    wrapper = mount(YdSplit, {
      props: { direction: "horizontal" },
      slots: { first: "A", second: "B" },
    });
    expect(wrapper.classes()).toContain("yd-split--horizontal");
  });

  test("vertical direction class", () => {
    wrapper = mount(YdSplit, {
      props: { direction: "vertical" },
      slots: { first: "A", second: "B" },
    });
    expect(wrapper.classes()).toContain("yd-split--vertical");
  });

  test("disabled class", () => {
    wrapper = mount(YdSplit, {
      props: { disabled: true },
      slots: { first: "A", second: "B" },
    });
    expect(wrapper.classes()).toContain("yd-split--disabled");
  });

  test("divider renders with separator role", () => {
    wrapper = mount(YdSplit, {
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    expect(divider.exists()).toBe(true);
    expect(divider.attributes("aria-orientation")).toBe("horizontal");
  });

  test("divider double-click resets", async () => {
    wrapper = mount(YdSplit, {
      props: { defaultSplit: 30, modelValue: 60 },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("dblclick");
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("keyboard ArrowRight adjusts split", async () => {
    wrapper = mount(YdSplit, {
      props: { direction: "horizontal" },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("keydown", { key: "ArrowRight" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("keyboard ArrowLeft adjusts split", async () => {
    wrapper = mount(YdSplit, {
      props: { direction: "horizontal" },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("keydown", { key: "ArrowLeft" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("keyboard Home goes to min", async () => {
    wrapper = mount(YdSplit, {
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("keydown", { key: "Home" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("keyboard End goes to max", async () => {
    wrapper = mount(YdSplit, {
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("keydown", { key: "End" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("vertical keyboard ArrowDown adjusts", async () => {
    wrapper = mount(YdSplit, {
      props: { direction: "vertical" },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("keydown", { key: "ArrowDown" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("vertical keyboard ArrowUp adjusts", async () => {
    wrapper = mount(YdSplit, {
      props: { direction: "vertical" },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("keydown", { key: "ArrowUp" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("collapsible buttons render", () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: { first: "A", second: "B" },
    });
    const buttons = wrapper.findAll(".yd-split__collapse-btn");
    expect(buttons.length).toBe(2);
  });

  test("collapse first emits collapse event", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: { first: "A", second: "B" },
    });
    const firstBtn = wrapper.find(".yd-split__collapse-btn--first");
    await firstBtn.trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
    expect(wrapper.emitted("collapse")![0]).toEqual(["first"]);
  });

  test("collapse second emits collapse event", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: { first: "A", second: "B" },
    });
    const secondBtn = wrapper.find(".yd-split__collapse-btn--second");
    await secondBtn.trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
    expect(wrapper.emitted("collapse")![0]).toEqual(["second"]);
  });

  test("double-click collapse toggles expand", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: { first: "A", second: "B" },
    });
    const firstBtn = wrapper.find(".yd-split__collapse-btn--first");
    await firstBtn.trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
    await firstBtn.trigger("click");
    expect(wrapper.emitted("expand")).toBeTruthy();
  });

  test("aria-valuenow on divider", () => {
    wrapper = mount(YdSplit, {
      props: { defaultSplit: 60 },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    expect(divider.attributes("aria-valuenow")).toBeDefined();
  });

  test("divider has correct aria-valuemin/aria-valuemax", () => {
    wrapper = mount(YdSplit, {
      props: { minSize: 20, maxSize: 80 },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    expect(divider.attributes("aria-valuemin")).toBe("20");
    expect(divider.attributes("aria-valuemax")).toBe("80");
  });

  test("first and second slots render in panes", () => {
    wrapper = mount(YdSplit, {
      slots: { first: "Left content", second: "Right content" },
    });
    expect(wrapper.text()).toContain("Left content");
    expect(wrapper.text()).toContain("Right content");
  });

  test("default divider and trigger slots", () => {
    wrapper = mount(YdSplit, {
      slots: { first: "A", second: "B", divider: "<div class='custom-divider'>||</div>" },
    });
    expect(wrapper.find(".custom-divider").exists()).toBe(true);
  });
});
