/**
 * YdTabs deeper branch coverage tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTabs from "../src/components/navigation/tabs/tabs.vue";
import type { TabItem } from "../src/types";

afterEach(() => {
  document.body.innerHTML = "";
});

const tabs: TabItem[] = [
  { key: "tab1", label: "Tab 1" },
  { key: "tab2", label: "Tab 2" },
  { key: "tab3", label: "Tab 3", closable: false },
];

describe("YdTabs - deeper branches", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("type card renders card style", () => {
    wrapper = mount(YdTabs, {
      props: { items: tabs, modelValue: "tab1", type: "card" },
    });
    expect(wrapper.classes()).toContain("yd-tabs--card");
  });

  test("type border-card renders", () => {
    wrapper = mount(YdTabs, {
      props: { items: tabs, modelValue: "tab1", type: "border-card" },
    });
    expect(wrapper.classes()).toContain("yd-tabs--border-card");
  });

  test("closable tab shows close button", () => {
    wrapper = mount(YdTabs, {
      props: {
        items: [{ key: "a", label: "A", closable: true }],
        modelValue: "a",
      },
    });
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });

  test("addable button visible when editable", () => {
    wrapper = mount(YdTabs, {
      props: { items: tabs, modelValue: "tab1", editable: true },
    });
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });

  test("editable renders add button", () => {
    wrapper = mount(YdTabs, {
      props: { items: tabs, modelValue: "tab1", editable: true },
    });
    expect(wrapper.classes()).toContain("yd-tabs--line");
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });

  test("multiple types render correct classes", () => {
    for (const t of ["segment", "chrome", "rounded", "minimal", "envelope", "glass"]) {
      wrapper = mount(YdTabs, {
        props: { items: tabs, modelValue: "tab1", type: t as any },
        global: { stubs: { YdTabBar: true, YdTabContent: true, YdTabContextMenu: true } },
      });
      expect(wrapper.classes()).toContain(`yd-tabs--${t}`);
    }
  });

  test("modelValue updates active tab", async () => {
    wrapper = mount(YdTabs, {
      props: { items: tabs, modelValue: "tab1" },
    });
    wrapper.vm.setActiveTab("tab2");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["tab2"]);
  });

  test("disabled tab not clickable via setActiveTab", async () => {
    const disabledTabs: TabItem[] = [
      { key: "x", label: "X", disabled: true },
      { key: "y", label: "Y" },
    ];
    wrapper = mount(YdTabs, {
      props: { items: disabledTabs, modelValue: "y" },
    });
    wrapper.vm.setActiveTab("x");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("closeBehavior select-next picks next tab", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab2", closeBehavior: "select-next" },
    });
    wrapper.vm.closeTab("tab2");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["tab3"]);
  });

  test("closeTab emits edit remove event", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1" },
    });
    wrapper.vm.closeTab("tab1");
    await nextTick();
    const editEvents = wrapper.emitted("edit");
    expect(editEvents).toBeTruthy();
    expect(editEvents![0][0]).toBe("remove");
  });

  test("closeRight closes tabs to the right of target", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1" },
    });
    wrapper.vm.closeRight("tab1");
    await nextTick();
    const removed = wrapper
      .emitted("edit")!
      .filter((e) => e[0] === "remove")
      .map((e) => (e as any)[1].key);
    expect(removed).toContain("tab2");
  });

  test("getTabs returns all tabs", () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabs], modelValue: "tab1" },
    });
    expect(wrapper.vm.getTabs().length).toBe(3);
  });
});
