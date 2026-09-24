/**
 * YdTabs tabs component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTabs from "../src/components/navigation/tabs/tabs.vue";
import type { TabItem } from "../src/types";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdTabs", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  const tabs: TabItem[] = [
    { key: "tab1", label: "Tab 1" },
    { key: "tab2", label: "Tab 2" },
    { key: "tab3", label: "Tab 3", closable: false },
  ];

  test("renders with items", () => {
    wrapper = mount(YdTabs, {
      props: { items: tabs, modelValue: "tab1" },
    });
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
    expect(wrapper.find(".yd-tabs").attributes("role")).toBe("tablist");
  });

  test("type prop applies class", () => {
    wrapper = mount(YdTabs, {
      props: { items: tabs, modelValue: "tab1", type: "card" },
    });
    expect(wrapper.classes()).toContain("yd-tabs--card");
  });

  test("multiple types", () => {
    for (const t of [
      "line",
      "segment",
      "border-card",
      "chrome",
      "rounded",
      "minimal",
      "envelope",
      "glass",
    ]) {
      wrapper = mount(YdTabs, {
        props: { items: tabs, modelValue: "tab1", type: t as any },
        global: { stubs: { YdTabBar: true, YdTabContent: true, YdTabContextMenu: true } },
      });
      expect(wrapper.classes()).toContain(`yd-tabs--${t}`);
    }
  });

  test("empty items renders", () => {
    wrapper = mount(YdTabs, {
      props: { items: [], modelValue: "" },
    });
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });

  test("exposed addTab adds tab", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1" },
    });
    wrapper.vm.addTab({ key: "tab4", label: "Tab 4" });
    await nextTick();
    expect(wrapper.emitted("edit")![0]).toEqual([
      "add",
      { key: "tab4", label: "Tab 4", closable: true, disabled: false },
    ]);
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["tab4"]);
  });

  test("exposed addTab rejects duplicate key", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1" },
    });
    wrapper.vm.addTab({ key: "tab1", label: "Duplicate" });
    await nextTick();
    expect(wrapper.emitted("edit")).toBeFalsy();
  });

  test("exposed closeTab closes tab", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1" },
    });
    wrapper.vm.closeTab("tab1");
    await nextTick();
    expect(wrapper.emitted("edit")![0]).toEqual(["remove", tabs[0]]);
  });

  test("exposed closeTab with select-prev behavior", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab2", closeBehavior: "select-prev" },
    });
    wrapper.vm.closeTab("tab2");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("exposed closeTab with select-next behavior", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1", closeBehavior: "select-next" },
    });
    wrapper.vm.closeTab("tab1");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["tab2"]);
  });

  test("exposed closeTab with none behavior", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1", closeBehavior: "none" },
    });
    wrapper.vm.closeTab("tab1");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("exposed getTabs returns tabs", () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1" },
    });
    const result = wrapper.vm.getTabs();
    expect(result.length).toBe(3);
  });

  test("exposed setActiveTab emits update", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1" },
    });
    wrapper.vm.setActiveTab("tab2");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["tab2"]);
  });

  test("exposed setActiveTab rejects disabled", async () => {
    const disabledTabs: TabItem[] = [{ key: "a", label: "A", disabled: true }];
    wrapper = mount(YdTabs, {
      props: { items: disabledTabs, modelValue: "a" },
    });
    wrapper.vm.setActiveTab("a");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("exposed closeRight closes tabs to the right", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1" },
    });
    wrapper.vm.closeRight("tab1");
    await nextTick();
    const removedTabs = wrapper
      .emitted("edit")!
      .filter((e) => e[0] === "remove")
      .map((e) => (e as any)[1].key);
    expect(removedTabs).toContain("tab2");
    expect(removedTabs).not.toContain("tab3");
  });

  test("exposed updateTabTitle updates label via modelTabs", async () => {
    wrapper = mount(YdTabs, {
      props: { modelTabs: [...tabs], modelValue: "tab1" },
    });
    wrapper.vm.updateTabTitle("tab1", "New Title");
    await nextTick();
    expect(wrapper.emitted("update:modelTabs")).toBeTruthy();
  });

  test("keyboard navigation ArrowRight", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1", keyboardNavigation: true },
    });
    await wrapper.find(".yd-tabs").trigger("keydown", { key: "ArrowRight" });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["tab2"]);
  });

  test("keyboard navigation ArrowLeft", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab2", keyboardNavigation: true },
    });
    await wrapper.find(".yd-tabs").trigger("keydown", { key: "ArrowLeft" });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["tab1"]);
  });

  test("keyboard Home goes to first tab", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab3", keyboardNavigation: true },
    });
    await wrapper.find(".yd-tabs").trigger("keydown", { key: "Home" });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["tab1"]);
  });

  test("keyboard End goes to last tab", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1", keyboardNavigation: true },
    });
    await wrapper.find(".yd-tabs").trigger("keydown", { key: "End" });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["tab3"]);
  });

  test("keyboard Delete closes closable tab", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1", keyboardNavigation: true },
    });
    await wrapper.find(".yd-tabs").trigger("keydown", { key: "Delete" });
    expect(wrapper.emitted("edit")![0]).toEqual(["remove", tabs[0]]);
  });

  test("noContent prop", () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1", noContent: true },
    });
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });

  test("ariaLabel applies", () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1", ariaLabel: "My Tabs" },
    });
    expect(wrapper.find(".yd-tabs").attributes("aria-label")).toBe("My Tabs");
  });
});
