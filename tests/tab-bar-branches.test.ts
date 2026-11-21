/**
 * Mega tests for YdTabBar, YdSelect, YdCascader — targeting untested branches.
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTabBar from "../src/components/navigation/tabs/tab-bar.vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";
import type { TabItem } from "../src/types";
import { installLayoutMetrics, restoreLayoutMetrics } from "./helpers/layout-mocks";

afterEach(() => {
  restoreLayoutMetrics();
  document.body.innerHTML = "";
});

/* ------------------------------------------------------------------ */
/*  TabBar – 15 tests                                                 */
/* ------------------------------------------------------------------ */

const makeTabs = (n: number, opts?: { closable?: boolean; disabled?: boolean }): TabItem[] =>
  Array.from({ length: n }, (_, i) => ({
    key: `t${i}`,
    label: `Tab ${i}`,
    closable: opts?.closable,
    disabled: opts?.disabled && i === 3,
  }));

describe("YdTabBar – uncovered branches", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("wheel scroll handler with large deltaY", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(40), modelValue: "t0" },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    const header = wrapper.find(".yd-tabs__header");
    expect(header.exists()).toBe(true);
    await header.trigger("wheel", { deltaY: 500 });
    await nextTick();
    await header.trigger("wheel", { deltaY: -500 });
    await nextTick();
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("overflow scroll right opens navigation", async () => {
    installLayoutMetrics([
      { match: "yd-tabs__header", clientWidth: 400 },
      { match: "yd-tabs__tab", offsetWidth: 100, offsetLeftStep: 100 },
    ]);
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(60), modelValue: "t0", maxHeight: 30 },
      attachTo: document.body,
    });
    await nextTick();
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();
    const right = wrapper.find(".yd-tabs__arrow--right");
    expect(right.exists(), "right 应渲染（否则本用例无意义）").toBe(true);
    await right.trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("overflow item click activates tab", async () => {
    installLayoutMetrics([
      { match: "yd-tabs__header", clientWidth: 400 },
      { match: "yd-tabs__tab", offsetWidth: 100, offsetLeftStep: 100 },
    ]);
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(60), modelValue: "t0", maxHeight: 30 },
      attachTo: document.body,
    });
    await nextTick();
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();
    const right = wrapper.find(".yd-tabs__arrow--right");
    expect(right.exists(), "right 应渲染（否则本用例无意义）").toBe(true);
    await right.trigger("click");
    await nextTick();
    const tabEls = wrapper.findAll("[role='tab']");
    if (tabEls.length > 2) {
      await tabEls[2]!.trigger("click");
      await nextTick();
      expect(wrapper.emitted("tab-click")).toBeTruthy();
    }
  });

  test("scrollLeft method via arrow click", async () => {
    installLayoutMetrics([
      { match: "yd-tabs__header", clientWidth: 400 },
      { match: "yd-tabs__tab", offsetWidth: 100, offsetLeftStep: 100 },
    ]);
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(60), modelValue: "t30", maxHeight: 30 },
      attachTo: document.body,
    });
    await nextTick();
    await new Promise((r) => setTimeout(r, 120));
    await nextTick();
    const left = wrapper.find(".yd-tabs__arrow--left");
    expect(left.exists(), "left 应渲染（否则本用例无意义）").toBe(true);
    await left.trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("scrollRight method via arrow click", async () => {
    installLayoutMetrics([
      { match: "yd-tabs__header", clientWidth: 400 },
      { match: "yd-tabs__tab", offsetWidth: 100, offsetLeftStep: 100 },
    ]);
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(60), modelValue: "t0", maxHeight: 30 },
      attachTo: document.body,
    });
    await nextTick();
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();
    const right = wrapper.find(".yd-tabs__arrow--right");
    expect(right.exists(), "right 应渲染（否则本用例无意义）").toBe(true);
    await right.trigger("click");
    await nextTick();
    await right.trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("sanitizeLabel true strips dangerous HTML tags", () => {
    const xssTabs: TabItem[] = [{ key: "x", label: "<img src=x onerror=alert(1)>" }];
    wrapper = mount(YdTabBar, {
      props: { tabs: xssTabs, modelValue: "x", sanitizeLabel: true },
    });
    const html = wrapper.find(".yd-tabs__label").html();
    expect(html).not.toContain("<img");
  });

  test("sanitizeLabel false returns raw label", () => {
    const tabs: TabItem[] = [{ key: "x", label: "Plain" }];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "x", sanitizeLabel: false },
    });
    expect(wrapper.text()).toContain("Plain");
  });

  test("tab card type renders bar", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(3), modelValue: "t0", type: "card" },
    });
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("tab border-card type renders bar", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(3), modelValue: "t0", type: "border-card" },
    });
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("disabled tab has disabled class and aria-disabled", () => {
    const tabs: TabItem[] = [
      { key: "a", label: "A" },
      { key: "b", label: "B", disabled: true },
    ];
    wrapper = mount(YdTabBar, { props: { tabs, modelValue: "a" } });
    const allTabs = wrapper.findAll("[role='tab']");
    const disabledTab = allTabs.find((t) => t.attributes("aria-disabled") === "true");
    expect(disabledTab).toBeDefined();
    expect(disabledTab!.classes().some((c) => c.includes("disabled"))).toBe(true);
  });

  test("addable button visible when editable=true", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(3), modelValue: "t0", editable: true },
    });
    const addBtn = wrapper.find(".yd-tabs__add");
    expect(addBtn.exists()).toBe(true);
  });

  test("editable shows close button on closable tab", () => {
    const tabs: TabItem[] = [
      { key: "a", label: "A", closable: true },
      { key: "b", label: "B" },
    ];
    wrapper = mount(YdTabBar, { props: { tabs, modelValue: "a" } });
    expect(wrapper.find(".yd-tabs__close").exists()).toBe(true);
  });

  test("closeBehavior first emits tab-close with first tab", async () => {
    const tabs: TabItem[] = [
      { key: "a", label: "A", closable: true },
      { key: "b", label: "B", closable: true },
    ];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a", editable: true },
    });
    const closeBtn = wrapper.find(".yd-tabs__close");
    expect(closeBtn.exists()).toBe(true);
    await closeBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("tab-close")).toBeTruthy();
    expect(wrapper.emitted("tab-close")![0][0]).toEqual(expect.objectContaining({ key: "a" }));
  });

  test("tooltip appears on hover after delay", async () => {
    vi.useFakeTimers();
    const tabs: TabItem[] = [{ key: "a", label: "Tab A", description: "desc A" }];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a" },
      attachTo: document.body,
    });
    await nextTick();
    const tabEl = wrapper.find("[role='tab']");
    await tabEl.trigger("mouseenter");
    vi.advanceTimersByTime(2500);
    await nextTick();
    const tooltip = document.body.querySelector(".yd-tabs__tooltip");
    expect(tooltip).not.toBeNull();
    expect(tooltip!.textContent).toContain("Tab A");
    vi.useRealTimers();
  });
});
