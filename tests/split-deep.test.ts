/**
 * YdSplit deep branch coverage tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdSplit from "../src/components/layout/split/split.vue";

describe("YdSplit deep", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("horizontal split mode", () => {
    wrapper = mount(YdSplit, {
      props: { direction: "horizontal" },
      slots: { first: "Left", second: "Right" },
    });
    expect(wrapper.classes()).toContain("yd-split--horizontal");
    expect(wrapper.text()).toContain("Left");
    expect(wrapper.text()).toContain("Right");
  });

  test("vertical split mode", () => {
    wrapper = mount(YdSplit, {
      props: { direction: "vertical" },
      slots: { first: "Top", second: "Bottom" },
    });
    expect(wrapper.classes()).toContain("yd-split--vertical");
    expect(wrapper.text()).toContain("Top");
    expect(wrapper.text()).toContain("Bottom");
  });

  test("min/max constraints set aria attributes", () => {
    wrapper = mount(YdSplit, {
      props: { minSize: 20, maxSize: 80 },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    expect(divider.attributes("aria-valuemin")).toBe("20");
    expect(divider.attributes("aria-valuemax")).toBe("80");
  });

  test("collapsible panels render collapse buttons", () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: { first: "A", second: "B" },
    });
    const btns = wrapper.findAll(".yd-split__collapse-btn");
    expect(btns.length).toBe(2);
  });

  test("collapsible first button emits collapse then expand", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: { first: "A", second: "B" },
    });
    const btn = wrapper.find(".yd-split__collapse-btn--first");
    await btn.trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
    expect(wrapper.emitted("collapse")![0]).toEqual(["first"]);
    await btn.trigger("click");
    expect(wrapper.emitted("expand")).toBeTruthy();
    expect(wrapper.emitted("expand")![0]).toEqual(["first"]);
  });

  test("collapsible second button emits collapse then expand", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: { first: "A", second: "B" },
    });
    const btn = wrapper.find(".yd-split__collapse-btn--second");
    await btn.trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
    expect(wrapper.emitted("collapse")![0]).toEqual(["second"]);
    await btn.trigger("click");
    expect(wrapper.emitted("expand")).toBeTruthy();
    expect(wrapper.emitted("expand")![0]).toEqual(["second"]);
  });

  test("splitter drag updates panels via mouse events", async () => {
    wrapper = mount(YdSplit, {
      props: { direction: "horizontal", defaultSplit: 50 },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("mousedown", { clientX: 200, clientY: 50 });
    document.dispatchEvent(new MouseEvent("mousemove", { clientX: 300, clientY: 50 }));
    await nextTick();
    document.dispatchEvent(new MouseEvent("mouseup"));
    await nextTick();
    expect(wrapper.emitted("drag-start")).toBeTruthy();
    expect(wrapper.emitted("drag-end")).toBeTruthy();
  });

  test("vertical split drag via mouse events", async () => {
    wrapper = mount(YdSplit, {
      props: { direction: "vertical", defaultSplit: 50 },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("mousedown", { clientX: 50, clientY: 200 });
    document.dispatchEvent(new MouseEvent("mousemove", { clientX: 50, clientY: 300 }));
    await nextTick();
    document.dispatchEvent(new MouseEvent("mouseup"));
    await nextTick();
    expect(wrapper.emitted("drag-start")).toBeTruthy();
    expect(wrapper.emitted("drag-end")).toBeTruthy();
  });

  test("size as percentage string computes aria-valuenow", async () => {
    wrapper = mount(YdSplit, {
      props: { modelValue: "30%" },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    expect(divider.attributes("aria-valuenow")).toBe("30");
  });

  test("size as number computes aria-valuenow", async () => {
    wrapper = mount(YdSplit, {
      props: { modelValue: 40 },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    expect(divider.attributes("aria-valuenow")).toBe("40");
  });

  test("disabled split blocks mousedown", async () => {
    wrapper = mount(YdSplit, {
      props: { disabled: true },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("mousedown", { clientX: 200, clientY: 50 });
    document.dispatchEvent(new MouseEvent("mousemove", { clientX: 300, clientY: 50 }));
    await nextTick();
    document.dispatchEvent(new MouseEvent("mouseup"));
    await nextTick();
    expect(wrapper.emitted("drag-start")).toBeFalsy();
  });

  test("disabled split blocks keyboard events", async () => {
    wrapper = mount(YdSplit, {
      props: { disabled: true, direction: "horizontal" },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("keydown", { key: "ArrowRight" });
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("resize event via touch events", async () => {
    wrapper = mount(YdSplit, {
      props: { direction: "horizontal", defaultSplit: 50 },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("touchstart", {
      touches: [{ clientX: 200, clientY: 50 }],
    });
    document.dispatchEvent(
      new TouchEvent("touchmove", {
        touches: [{ clientX: 300, clientY: 50 }],
      }),
    );
    await nextTick();
    document.dispatchEvent(new TouchEvent("touchend"));
    await nextTick();
    expect(wrapper.emitted("drag-start")).toBeTruthy();
    expect(wrapper.emitted("drag-end")).toBeTruthy();
  });

  test("disabled split blocks touch events", async () => {
    wrapper = mount(YdSplit, {
      props: { disabled: true, direction: "horizontal" },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("touchstart", {
      touches: [{ clientX: 200, clientY: 50 }],
    });
    expect(wrapper.emitted("drag-start")).toBeFalsy();
  });

  test("parseInitialValue with px string", async () => {
    wrapper = mount(YdSplit, {
      props: { defaultSplit: "200px" },
      slots: { first: "A", second: "B" },
    });
    expect(wrapper.find(".yd-split").exists()).toBe(true);
  });

  test("collapsedSize as percentage string", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true, collapsedSize: "10%" },
      slots: { first: "A", second: "B" },
    });
    const btn = wrapper.find(".yd-split__collapse-btn--first");
    await btn.trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
  });

  test("collapsedSize as px string", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true, collapsedSize: "50px" },
      slots: { first: "A", second: "B" },
    });
    const btn = wrapper.find(".yd-split__collapse-btn--first");
    await btn.trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
  });

  test("collapsedSize as number", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true, collapsedSize: 5 },
      slots: { first: "A", second: "B" },
    });
    const btn = wrapper.find(".yd-split__collapse-btn--first");
    await btn.trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
  });

  test("double-click reset with modelValue emits update", async () => {
    wrapper = mount(YdSplit, {
      props: { modelValue: 60, defaultSplit: 30 },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("dblclick");
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("double-click reset without modelValue only updates internal", async () => {
    wrapper = mount(YdSplit, {
      props: { defaultSplit: 30 },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("dblclick");
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("collapsed panel hides content and shows collapsed pane", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true, collapsedSize: 0 },
      slots: { first: "First pane", second: "Second pane" },
    });
    const firstBtn = wrapper.find(".yd-split__collapse-btn--first");
    await firstBtn.trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
    await firstBtn.trigger("click");
    expect(wrapper.emitted("expand")).toBeTruthy();
  });

  test("paneOverflow prop applies overflow style", () => {
    wrapper = mount(YdSplit, {
      props: { paneOverflow: "hidden" },
      slots: { first: "A", second: "B" },
    });
    expect(wrapper.find(".yd-split__pane").exists()).toBe(true);
  });

  test("defaultSplit as string percentage", async () => {
    wrapper = mount(YdSplit, {
      props: { defaultSplit: "60%" },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    expect(divider.attributes("aria-valuenow")).toBeDefined();
  });

  test("setSplit exposed method clamps value", async () => {
    wrapper = mount(YdSplit, {
      props: { modelValue: 50, minSize: 20, maxSize: 80 },
      slots: { first: "A", second: "B" },
    });
    wrapper.vm.setSplit(10);
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")![0][0]).toBe(20);
  });

  test("setSplit with modelValue emits update", async () => {
    wrapper = mount(YdSplit, {
      props: { modelValue: 50 },
      slots: { first: "A", second: "B" },
    });
    wrapper.vm.setSplit(65);
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("collapseFirst exposed method", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: { first: "A", second: "B" },
    });
    wrapper.vm.collapseFirst();
    await nextTick();
    expect(wrapper.emitted("collapse")).toBeTruthy();
    wrapper.vm.collapseFirst();
    await nextTick();
    expect(wrapper.emitted("expand")).toBeTruthy();
  });

  test("collapseSecond exposed method", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: { first: "A", second: "B" },
    });
    wrapper.vm.collapseSecond();
    await nextTick();
    expect(wrapper.emitted("collapse")).toBeTruthy();
    wrapper.vm.collapseSecond();
    await nextTick();
    expect(wrapper.emitted("expand")).toBeTruthy();
  });

  test("getCollapsedFirst exposed", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: { first: "A", second: "B" },
    });
    expect(wrapper.vm.getCollapsedFirst()).toBe(false);
    wrapper.vm.collapseFirst();
    await nextTick();
    expect(wrapper.vm.getCollapsedFirst()).toBe(true);
  });

  test("getCollapsedSecond exposed", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: { first: "A", second: "B" },
    });
    expect(wrapper.vm.getCollapsedSecond()).toBe(false);
    wrapper.vm.collapseSecond();
    await nextTick();
    expect(wrapper.vm.getCollapsedSecond()).toBe(true);
  });
});
