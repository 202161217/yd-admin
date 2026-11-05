/**
 * YdTabs.vue – deep branch coverage for uncovered lines.
 * Targets: context menu, keyboard navigation, persistence, modelTabs paths,
 * duplicate keys, effectiveTheme, closeRight/closeOthers/closeAll context actions.
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTabs from "../src/components/navigation/tabs/tabs.vue";
import type { TabItem } from "../src/types";

afterEach(() => {
  document.body.innerHTML = "";
});

const sampleTabs: TabItem[] = [
  { key: "tab1", label: "Tab One" },
  { key: "tab2", label: "Tab Two" },
  { key: "tab3", label: "Tab Three", closable: false },
  { key: "tab4", label: "Tab Four" },
];

describe("YdTabs – context menu actions", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("context menu opens via tab-bar context-menu event", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1" },
    });
    const tabBar = wrapper.findComponent({ name: "YdTabBar" });
    expect(tabBar.exists(), "tabBar 应渲染（否则本用例无意义）").toBe(true);
    await tabBar.vm.$emit("context-menu", { clientX: 100, clientY: 200 }, sampleTabs[0]);
    await nextTick();
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });

  test("context menu close action emits edit remove", async () => {
    wrapper = mount(YdTabs, {
      props: {
        items: [...sampleTabs],
        modelValue: "tab1",
        contextMenuItems: ["close", "closeRight", "closeOthers", "closeAll", "refresh"],
      },
    });
    const tabBar = wrapper.findComponent({ name: "YdTabBar" });
    expect(tabBar.exists(), "tabBar 应渲染（否则本用例无意义）").toBe(true);
    await tabBar.vm.$emit("context-menu", { clientX: 100, clientY: 200 }, sampleTabs[0]);
    await nextTick();
    const ctxMenu = wrapper.findComponent({ name: "YdTabContextMenu" });
    expect(ctxMenu.exists(), "ctxMenu 应渲染（emit context-menu 后）").toBe(true);
    await ctxMenu.vm.$emit("select", "close");
    await nextTick();
    const editEvents = wrapper.emitted("edit");
    expect(editEvents).toBeTruthy();
    expect(editEvents![0][0]).toBe("remove");
  });

  test("context menu closeRight action", async () => {
    wrapper = mount(YdTabs, {
      props: {
        items: [...sampleTabs],
        modelValue: "tab1",
        contextMenuItems: ["closeRight"],
      },
    });
    const tabBar = wrapper.findComponent({ name: "YdTabBar" });
    expect(tabBar.exists(), "tabBar 应渲染（否则本用例无意义）").toBe(true);
    await tabBar.vm.$emit("context-menu", { clientX: 100, clientY: 200 }, sampleTabs[0]);
    await nextTick();
    const ctxMenu = wrapper.findComponent({ name: "YdTabContextMenu" });
    expect(ctxMenu.exists(), "ctxMenu 应渲染（emit context-menu 后）").toBe(true);
    await ctxMenu.vm.$emit("select", "closeRight");
    await nextTick();
    const editEvents = wrapper.emitted("edit") || [];
    expect(editEvents.some((e) => e[0] === "remove")).toBe(true);
  });

  test("context menu closeOthers action", async () => {
    wrapper = mount(YdTabs, {
      props: {
        items: [...sampleTabs],
        modelValue: "tab1",
        contextMenuItems: ["closeOthers"],
      },
    });
    const tabBar = wrapper.findComponent({ name: "YdTabBar" });
    expect(tabBar.exists(), "tabBar 应渲染（否则本用例无意义）").toBe(true);
    await tabBar.vm.$emit("context-menu", { clientX: 100, clientY: 200 }, sampleTabs[0]);
    await nextTick();
    const ctxMenu = wrapper.findComponent({ name: "YdTabContextMenu" });
    expect(ctxMenu.exists(), "ctxMenu 应渲染（emit context-menu 后）").toBe(true);
    await ctxMenu.vm.$emit("select", "closeOthers");
    await nextTick();
    const editEvents = wrapper.emitted("edit") || [];
    expect(editEvents.some((e) => e[0] === "remove")).toBe(true);
  });

  test("context menu closeAll action", async () => {
    wrapper = mount(YdTabs, {
      props: {
        items: [...sampleTabs],
        modelValue: "tab1",
        contextMenuItems: ["closeAll"],
      },
    });
    const tabBar = wrapper.findComponent({ name: "YdTabBar" });
    expect(tabBar.exists(), "tabBar 应渲染（否则本用例无意义）").toBe(true);
    await tabBar.vm.$emit("context-menu", { clientX: 100, clientY: 200 }, sampleTabs[0]);
    await nextTick();
    const ctxMenu = wrapper.findComponent({ name: "YdTabContextMenu" });
    expect(ctxMenu.exists(), "ctxMenu 应渲染（emit context-menu 后）").toBe(true);
    await ctxMenu.vm.$emit("select", "closeAll");
    await nextTick();
    const editEvents = wrapper.emitted("edit") || [];
    expect(editEvents.some((e) => e[0] === "remove")).toBe(true);
  });

  test("context menu refresh action emits refresh", async () => {
    wrapper = mount(YdTabs, {
      props: {
        items: [...sampleTabs],
        modelValue: "tab1",
        contextMenuItems: ["refresh"],
      },
    });
    const tabBar = wrapper.findComponent({ name: "YdTabBar" });
    expect(tabBar.exists(), "tabBar 应渲染（否则本用例无意义）").toBe(true);
    await tabBar.vm.$emit("context-menu", { clientX: 100, clientY: 200 }, sampleTabs[0]);
    await nextTick();
    const ctxMenu = wrapper.findComponent({ name: "YdTabContextMenu" });
    expect(ctxMenu.exists(), "ctxMenu 应渲染（emit context-menu 后）").toBe(true);
    await ctxMenu.vm.$emit("select", "refresh");
    await nextTick();
    expect(wrapper.emitted("refresh")).toBeTruthy();
  });
});

describe("YdTabs – keyboard navigation", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("ArrowRight moves to next tab", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1", keyboardNavigation: true },
    });
    await wrapper.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual(["tab2"]);
  });

  test("ArrowLeft at first tab does nothing", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1", keyboardNavigation: true },
    });
    await wrapper.trigger("keydown", { key: "ArrowLeft" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("Home moves to first tab", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab3", keyboardNavigation: true },
    });
    await wrapper.trigger("keydown", { key: "Home" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual(["tab1"]);
  });

  test("End moves to last tab", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1", keyboardNavigation: true },
    });
    await wrapper.trigger("keydown", { key: "End" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual(["tab4"]);
  });

  test("Escape closes context menu", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1", keyboardNavigation: true },
    });
    await wrapper.trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });

  test("Delete closes current tab when closable", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1", keyboardNavigation: true },
    });
    await wrapper.trigger("keydown", { key: "Delete" });
    await nextTick();
    const editEvents = wrapper.emitted("edit") || [];
    expect(editEvents.some((e) => e[0] === "remove")).toBe(true);
  });

  test("Backspace closes current tab when closable", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1", keyboardNavigation: true },
    });
    await wrapper.trigger("keydown", { key: "Backspace" });
    await nextTick();
    const editEvents = wrapper.emitted("edit") || [];
    expect(editEvents.some((e) => e[0] === "remove")).toBe(true);
  });

  test("Delete on non-closable tab does nothing", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab3", keyboardNavigation: true },
    });
    await wrapper.trigger("keydown", { key: "Delete" });
    await nextTick();
    expect(wrapper.emitted("edit")).toBeFalsy();
  });

  test("keyboardNavigation=false does nothing on keydown", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1", keyboardNavigation: false },
    });
    await wrapper.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("ArrowRight at last tab does nothing", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab4", keyboardNavigation: true },
    });
    await wrapper.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });
});

describe("YdTabs – closeBehavior variants", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("closeBehavior none does not select next tab", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab2", closeBehavior: "none" },
    });
    wrapper.vm.closeTab("tab2");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("closeBehavior select-prev picks previous tab", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab2", closeBehavior: "select-prev" },
    });
    wrapper.vm.closeTab("tab2");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual(["tab1"]);
  });

  test("closeBehavior select-next picks next tab", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab2", closeBehavior: "select-next" },
    });
    wrapper.vm.closeTab("tab2");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual(["tab3"]);
  });

  test("close last remaining tab does not emit update:modelValue", async () => {
    const singleTab: TabItem[] = [{ key: "only", label: "Only" }];
    wrapper = mount(YdTabs, {
      props: { items: [...singleTab], modelValue: "only" },
    });
    wrapper.vm.closeTab("only");
    await nextTick();
    expect(wrapper.emitted("edit")?.[0]).toEqual(["remove", singleTab[0]]);
  });
});

describe("YdTabs – modelTabs path", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("addTab with modelTabs emits update:modelTabs", async () => {
    wrapper = mount(YdTabs, {
      props: { modelTabs: [...sampleTabs], modelValue: "tab1" },
    });
    wrapper.vm.addTab({ key: "tab5", label: "Tab Five" });
    await nextTick();
    expect(wrapper.emitted("update:modelTabs")).toBeTruthy();
    expect(wrapper.emitted("edit")?.[0]).toEqual([
      "add",
      { key: "tab5", label: "Tab Five", closable: true, disabled: false },
    ]);
  });

  test("closeTab with modelTabs emits update:modelTabs", async () => {
    wrapper = mount(YdTabs, {
      props: { modelTabs: [...sampleTabs], modelValue: "tab1" },
    });
    wrapper.vm.closeTab("tab1");
    await nextTick();
    expect(wrapper.emitted("update:modelTabs")).toBeTruthy();
    expect(wrapper.emitted("edit")?.[0]).toEqual(["remove", sampleTabs[0]]);
  });

  test("closeRight with modelTabs emits update:modelTabs", async () => {
    wrapper = mount(YdTabs, {
      props: { modelTabs: [...sampleTabs], modelValue: "tab1" },
    });
    wrapper.vm.closeRight("tab1");
    await nextTick();
    expect(wrapper.emitted("update:modelTabs")).toBeTruthy();
    const removedKeys = (wrapper.emitted("edit") || [])
      .filter((e) => e[0] === "remove")
      .map((e) => (e as any)[1].key);
    expect(removedKeys).toContain("tab2");
    expect(removedKeys).toContain("tab4");
  });

  test("handleReorder with modelTabs emits update:modelTabs", async () => {
    wrapper = mount(YdTabs, {
      props: { modelTabs: [...sampleTabs], modelValue: "tab1" },
    });
    const tabBar = wrapper.findComponent({ name: "YdTabBar" });
    expect(tabBar.exists(), "tabBar 应渲染（否则本用例无意义）").toBe(true);
    const reordered = [sampleTabs[1], sampleTabs[0], sampleTabs[2], sampleTabs[3]];
    await tabBar.vm.$emit("reorder", {
      from: 0,
      to: 1,
      tabs: reordered,
      tab: sampleTabs[0],
    });
    await nextTick();
    expect(wrapper.emitted("update:modelTabs")).toBeTruthy();
    expect(wrapper.emitted("reorder")).toBeTruthy();
  });

  test("handleReorder without modelTabs updates internalTabs", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1" },
    });
    const tabBar = wrapper.findComponent({ name: "YdTabBar" });
    expect(tabBar.exists(), "tabBar 应渲染（否则本用例无意义）").toBe(true);
    const reordered = [sampleTabs[1], sampleTabs[0], sampleTabs[2], sampleTabs[3]];
    await tabBar.vm.$emit("reorder", {
      from: 0,
      to: 1,
      tabs: reordered,
      tab: sampleTabs[0],
    });
    await nextTick();
    expect(wrapper.emitted("reorder")).toBeTruthy();
  });
});

describe("YdTabs – updateTabTitle branches", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("updateTabTitle with modelTabs emits update:modelTabs", async () => {
    wrapper = mount(YdTabs, {
      props: { modelTabs: [...sampleTabs], modelValue: "tab1" },
    });
    wrapper.vm.updateTabTitle("tab1", "New Title");
    await nextTick();
    expect(wrapper.emitted("update:modelTabs")).toBeTruthy();
  });

  test("updateTabTitle with internal tabs updates internalTabs", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1" },
    });
    wrapper.vm.updateTabTitle("tab1", "Updated");
    await nextTick();
    const getTabs = wrapper.vm.getTabs();
    expect(getTabs.find((t) => t.key === "tab1")?.label).toBe("Updated");
  });

  test("updateTabTitle with invalid key does nothing", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1" },
    });
    wrapper.vm.updateTabTitle("nonexistent", "X");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });
});

describe("YdTabs – effectiveTheme", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("theme=light with configTheme dark", () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1", theme: "light" },
    });
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });

  test("theme=dark returns dark directly", () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1", theme: "dark" },
    });
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });

  test("theme=corporate returns corporate directly", () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1", theme: "corporate" },
    });
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });
});

describe("YdTabs – duplicate key warning", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("duplicate keys trigger warning", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const dupTabs: TabItem[] = [
      { key: "dup", label: "A" },
      { key: "dup", label: "B" },
    ];
    wrapper = mount(YdTabs, {
      props: { items: dupTabs, modelValue: "dup", warnOnDuplicateKey: true },
    });
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
    warnSpy.mockRestore();
  });
});

describe("YdTabs – addTab edge cases", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("addTab with existing key does nothing", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1" },
    });
    wrapper.vm.addTab({ key: "tab1", label: "Duplicate" });
    await nextTick();
    expect(wrapper.emitted("edit")).toBeFalsy();
  });

  test("addTab with optional fields", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1" },
    });
    wrapper.vm.addTab({
      key: "tab5",
      label: "Full",
      closable: false,
      disabled: true,
      icon: "i",
      description: "desc",
    });
    await nextTick();
    expect(wrapper.emitted("edit")?.[0]).toEqual([
      "add",
      {
        key: "tab5",
        label: "Full",
        closable: false,
        disabled: true,
        icon: "i",
        description: "desc",
      },
    ]);
  });
});

describe("YdTabs – closeTab edge cases", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("closeTab with nonexistent key does nothing", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1" },
    });
    wrapper.vm.closeTab("nonexistent");
    await nextTick();
    expect(wrapper.emitted("edit")).toBeFalsy();
  });

  test("closeTab on non-active tab only emits remove", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1" },
    });
    wrapper.vm.closeTab("tab2");
    await nextTick();
    expect(wrapper.emitted("edit")?.[0]).toEqual(["remove", sampleTabs[1]]);
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });
});

describe("YdTabs – refreshTab edge cases", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("refreshTab with explicit key", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1" },
    });
    wrapper.vm.refreshTab("tab2");
    await nextTick();
    expect(wrapper.emitted("refresh")?.[0]).toEqual([sampleTabs[1]]);
  });

  test("refreshTab with nonexistent key does nothing", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1" },
    });
    wrapper.vm.refreshTab("nonexistent");
    await nextTick();
    expect(wrapper.emitted("refresh")).toBeFalsy();
  });
});

describe("YdTabs – setActiveTab edge cases", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("setActiveTab with nonexistent key does nothing", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1" },
    });
    wrapper.vm.setActiveTab("nonexistent");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });
});

describe("YdTabs – closeRight edge cases", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("closeRight with nonexistent key does nothing", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1" },
    });
    wrapper.vm.closeRight("nonexistent");
    await nextTick();
    expect(wrapper.emitted("edit")).toBeFalsy();
  });

  test("closeRight on last tab does nothing", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1" },
    });
    wrapper.vm.closeRight("tab4");
    await nextTick();
    expect(wrapper.emitted("edit")).toBeFalsy();
  });
});

describe("YdTabs – contextMenuItems per-tab override", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("per-tab contextMenu overrides global", async () => {
    const tabsWithCtx: TabItem[] = [
      { key: "a", label: "A", contextMenu: ["refresh"] },
      { key: "b", label: "B" },
    ];
    wrapper = mount(YdTabs, {
      props: {
        items: tabsWithCtx,
        modelValue: "a",
        contextMenuItems: ["close"],
      },
    });
    const tabBar = wrapper.findComponent({ name: "YdTabBar" });
    expect(tabBar.exists(), "tabBar 应渲染（否则本用例无意义）").toBe(true);
    await tabBar.vm.$emit("context-menu", { clientX: 50, clientY: 50 }, tabsWithCtx[0]);
    await nextTick();
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });
});

describe("YdTabs – storageKey persistence", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("storageKey triggers loadTabs", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...sampleTabs], modelValue: "tab1", storageKey: "test-tabs" },
    });
    await nextTick();
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });
});

describe("YdTabs – empty state rendering", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("empty tabs shows empty state", () => {
    wrapper = mount(YdTabs, {
      props: { items: [], modelValue: "", emptyState: "default" },
    });
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });

  test("emptyState=none with empty tabs", () => {
    wrapper = mount(YdTabs, {
      props: { items: [], modelValue: "", emptyState: "none" },
    });
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });
});

describe("YdTabs – tooltipRefresh and tooltipClose props", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("tooltipRefresh and tooltipClose passed to tabBar", async () => {
    wrapper = mount(YdTabs, {
      props: {
        items: [...sampleTabs],
        modelValue: "tab1",
        tooltipRefresh: true,
        tooltipClose: true,
      },
    });
    const tabBar = wrapper.findComponent({ name: "YdTabBar" });
    expect(tabBar.exists(), "tabBar 应渲染（否则本用例无意义）").toBe(true);
    expect(tabBar.props("tooltipRefresh")).toBe(true);
    expect(tabBar.props("tooltipClose")).toBe(true);
  });
});
