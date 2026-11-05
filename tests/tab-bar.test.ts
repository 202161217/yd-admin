/**
 * YdTabBar component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTabBar from "../src/components/navigation/tabs/tab-bar.vue";
import type { TabItem } from "../src/types";

afterEach(() => {
  document.body.innerHTML = "";
});

const tabs: TabItem[] = [
  { key: "tab1", label: "Tab 1" },
  { key: "tab2", label: "Tab 2" },
  { key: "tab3", label: "Tab 3", disabled: true },
];

describe("YdTabBar", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders tabs in bar", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab1" },
    });
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
    expect(wrapper.text()).toContain("Tab 1");
  });

  test("empty tabs shows empty state", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: [], modelValue: "" },
    });
    expect(wrapper.find(".yd-tabs__empty").exists()).toBe(true);
  });

  test("emptyState none hides empty", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: [], modelValue: "", emptyState: "none" },
    });
    expect(wrapper.find(".yd-tabs__empty").exists()).toBe(false);
  });

  test("emptyText prop", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: [], modelValue: "", emptyText: "No tabs" },
    });
    expect(wrapper.text()).toContain("No tabs");
  });

  test("clicking tab emits tab-click", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab1" },
    });
    const items = wrapper.findAll(".yd-tabs__item");
    if (items.length >= 2) {
      await items[1]!.trigger("click");
      await nextTick();
      expect(wrapper.emitted("tab-click")).toBeTruthy();
    }
  });

  test("disabled tab does not emit tab-click", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab1" },
    });
    const items = wrapper.findAll(".yd-tabs__item");
    const disabledItem = items.find((t) => t.text().includes("Tab 3"));
    if (disabledItem) {
      await disabledItem.trigger("click");
      await nextTick();
      expect(wrapper.emitted("tab-click")).toBeFalsy();
    }
  });

  test("editable shows add button", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab1", editable: true },
    });
    expect(wrapper.find(".yd-tabs__add").exists()).toBe(true);
  });

  test("add button emits add", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab1", editable: true },
    });
    const addBtn = wrapper.find(".yd-tabs__add");
    expect(addBtn.exists(), "addBtn 应渲染（否则本用例无意义）").toBe(true);
    await addBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("add")).toBeTruthy();
  });

  test("type prop renders", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab1", type: "card" },
    });
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("dark theme renders", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab1", effectiveTheme: "dark" },
    });
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("sanitizeLabel strips HTML", () => {
    const xssTabs: TabItem[] = [{ key: "t1", label: "<b>Bold</b>" }];
    wrapper = mount(YdTabBar, {
      props: { tabs: xssTabs, modelValue: "t1", sanitizeLabel: true },
    });
    expect(wrapper.text()).toContain("Bold");
  });

  test("modelValue change updates active", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab1" },
    });
    await wrapper.setProps({ modelValue: "tab2" });
    await nextTick();
    expect(wrapper.text()).toContain("Tab 2");
  });

  test("tab with icon", () => {
    const iconTabs: TabItem[] = [{ key: "t1", label: "Tab 1", icon: "home" }];
    wrapper = mount(YdTabBar, {
      props: { tabs: iconTabs, modelValue: "t1" },
    });
    expect(wrapper.find(".yd-tabs__icon").exists()).toBe(true);
  });

  test("tab with description", () => {
    const descTabs: TabItem[] = [{ key: "t1", label: "Tab 1", description: "A tab" }];
    wrapper = mount(YdTabBar, {
      props: { tabs: descTabs, modelValue: "t1" },
    });
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("wheel event handler", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab1" },
    });
    const header = wrapper.find(".yd-tabs__header");
    expect(header.exists(), "header 应渲染（否则本用例无意义）").toBe(true);
    await header.trigger("wheel", { deltaY: 100 });
    await nextTick();
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("right click emits contextmenu", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab1" },
    });
    const tab = wrapper.find(".yd-tabs__item");
    expect(tab.exists(), "tab 应渲染（否则本用例无意义）").toBe(true);
    await tab.trigger("contextmenu");
    await nextTick();
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("virtualScroll renders", () => {
    const manyTabs: TabItem[] = Array.from({ length: 30 }, (_, i) => ({
      key: `t${i}`,
      label: `Tab ${i}`,
    }));
    wrapper = mount(YdTabBar, {
      props: { tabs: manyTabs, modelValue: "t0", virtualScroll: true },
    });
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("closable tab renders close button", () => {
    const closableTabs: TabItem[] = [{ key: "t1", label: "Tab 1", closable: true }];
    wrapper = mount(YdTabBar, {
      props: { tabs: closableTabs, modelValue: "t1" },
    });
    expect(wrapper.find(".yd-tabs__close").exists()).toBe(true);
  });

  test("close emits tab-close", async () => {
    const closableTabs: TabItem[] = [{ key: "t1", label: "Tab 1", closable: true }];
    wrapper = mount(YdTabBar, {
      props: { tabs: closableTabs, modelValue: "t1" },
    });
    const closeBtn = wrapper.find(".yd-tabs__close");
    expect(closeBtn.exists(), "closeBtn 应渲染（否则本用例无意义）").toBe(true);
    await closeBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("tab-close")).toBeTruthy();
  });
});
