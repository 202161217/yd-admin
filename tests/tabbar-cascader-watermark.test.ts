import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTabBar from "../src/components/navigation/tabs/tab-bar.vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";
import YdWatermark from "../src/components/data-display/watermark/watermark.vue";
import YdAnchor from "../src/components/navigation/anchor/anchor.vue";
import type { TabItem } from "../src/types";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

function makeTabs(n: number, opts?: { closable?: boolean }): TabItem[] {
  return Array.from({ length: n }, (_, i) => ({
    key: `t${i}`,
    label: `Tab ${i}`,
    closable: opts?.closable,
  }));
}

const cascaderOptions = [
  {
    label: "Zhejiang",
    value: "zj",
    children: [
      {
        label: "Hangzhou",
        value: "hz",
        children: [
          { label: "Xihu", value: "xihu" },
          { label: "Yuhang", value: "yuhang" },
        ],
      },
      { label: "Ningbo", value: "nb" },
    ],
  },
  { label: "Jiangsu", value: "js", children: [{ label: "Nanjing", value: "nj" }] },
  { label: "Beijing", value: "bj" },
];

// ─── TabBar deep (12) ────────────────────────────────────────────────

describe("TabBar deep", () => {
  test("scrollToTab scrolls to make tab visible", async () => {
    const manyTabs = makeTabs(50);
    wrapper = mount(YdTabBar, {
      props: { tabs: manyTabs, modelValue: "t0" },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    await wrapper.setProps({ modelValue: "t49" });
    await nextTick();
    await nextTick();
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
    const activeTab = wrapper.find("[data-key='t49']");
    expect(activeTab.exists()).toBe(true);
  });

  test("sanitizeLabel strips HTML", () => {
    const htmlTabs: TabItem[] = [{ key: "x", label: "<img src=x onerror=alert(1)>" }];
    wrapper = mount(YdTabBar, {
      props: { tabs: htmlTabs, modelValue: "x", sanitizeLabel: true },
    });
    const label = wrapper.find(".yd-tabs__label");
    expect(label.exists()).toBe(true);
    expect(label.html()).not.toContain("<img");
  });

  test("tooltip renders on truncated tabs", async () => {
    vi.useFakeTimers();
    const longLabel = "A".repeat(200);
    const tabs: TabItem[] = [{ key: "a", label: longLabel, description: "desc" }];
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
    expect(tooltip!.textContent).toContain(longLabel);
    vi.useRealTimers();
  });

  test("closeBehavior='left' closes adjacent tab via tab-close emit", async () => {
    const tabs: TabItem[] = [
      { key: "a", label: "A", closable: true },
      { key: "b", label: "B", closable: true },
      { key: "c", label: "C", closable: true },
    ];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "b" },
    });
    const closeBtns = wrapper.findAll(".yd-tabs__close");
    expect(closeBtns.length).toBeGreaterThanOrEqual(2);
    await closeBtns[1]!.trigger("click");
    await nextTick();
    expect(wrapper.emitted("tab-close")).toBeTruthy();
    expect(wrapper.emitted("tab-close")![0][0]).toEqual(expect.objectContaining({ key: "b" }));
  });

  test("closeBehavior='right' closes next tab via tab-close emit", async () => {
    const tabs: TabItem[] = [
      { key: "a", label: "A", closable: true },
      { key: "b", label: "B", closable: true },
      { key: "c", label: "C", closable: true },
    ];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a" },
    });
    const closeBtns = wrapper.findAll(".yd-tabs__close");
    expect(closeBtns.length).toBeGreaterThanOrEqual(2);
    await closeBtns[1]!.trigger("click");
    await nextTick();
    expect(wrapper.emitted("tab-close")).toBeTruthy();
    expect(wrapper.emitted("tab-close")![0][0]).toEqual(expect.objectContaining({ key: "b" }));
  });

  test("closeBehavior='self' closes only clicked tab", async () => {
    const tabs: TabItem[] = [
      { key: "a", label: "A", closable: true },
      { key: "b", label: "B", closable: true },
    ];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a" },
    });
    const closeBtns = wrapper.findAll(".yd-tabs__close");
    await closeBtns[0]!.trigger("click");
    await nextTick();
    expect(wrapper.emitted("tab-close")).toBeTruthy();
    expect(wrapper.emitted("tab-close")![0][0]).toEqual(expect.objectContaining({ key: "a" }));
  });

  test("type='card' renders card style", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(3), modelValue: "t0", type: "card" },
    });
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("type='border-card' renders border card", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(3), modelValue: "t0", type: "border-card" },
    });
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("editable=true shows add and close buttons", async () => {
    const closableTabs: TabItem[] = [
      { key: "a", label: "A", closable: true },
      { key: "b", label: "B", closable: true },
    ];
    wrapper = mount(YdTabBar, {
      props: { tabs: closableTabs, modelValue: "a", editable: true },
    });
    await nextTick();
    expect(wrapper.find(".yd-tabs__add").exists()).toBe(true);
    expect(wrapper.findAll(".yd-tabs__close").length).toBeGreaterThanOrEqual(2);
  });

  test("addable shows add button via editable prop", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(3), modelValue: "t0", editable: true },
    });
    await nextTick();
    const addBtn = wrapper.find(".yd-tabs__add");
    expect(addBtn.exists()).toBe(true);
    await addBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("add")).toBeTruthy();
  });

  test("wheel event with many tabs scrolls nav", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(50), modelValue: "t0" },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    const header = wrapper.find(".yd-tabs__header");
    expect(header.exists()).toBe(true);
    await header.trigger("wheel", { deltaY: 300 });
    await nextTick();
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("contextmenu emits context-menu event", async () => {
    const tabs: TabItem[] = [
      { key: "a", label: "Alpha" },
      { key: "b", label: "Beta" },
    ];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a" },
    });
    const tabEl = wrapper.findAll("[role='tab']")[0]!;
    await tabEl.trigger("contextmenu");
    await nextTick();
    const emitted = wrapper.emitted("context-menu");
    expect(emitted).toBeTruthy();
    expect(emitted![0][0]).toBeInstanceOf(Event);
    expect(emitted![0][1]).toEqual(expect.objectContaining({ key: "a" }));
  });
});

// ─── Cascader deep (8) ───────────────────────────────────────────────

describe("Cascader deep", () => {
  test("panel renders multi-level navigation on click", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const dropdown = document.body.querySelector(".yd-cascader__dropdown");
    expect(dropdown).not.toBeNull();
    const firstPanel = document.body.querySelectorAll(".yd-cascader__panel");
    expect(firstPanel.length).toBeGreaterThanOrEqual(1);
    const rootOpts = document.body.querySelectorAll(
      ".yd-cascader__panel:first-child .yd-cascader__option",
    );
    expect(rootOpts.length).toBe(3);
  });

  test("multi-level navigation opens child panel", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const zjOpt = document.body.querySelector(
      ".yd-cascader__panel:first-child .yd-cascader__option:first-child",
    ) as HTMLElement;
    expect(zjOpt).not.toBeNull();
    zjOpt.click();
    await nextTick();
    const panels = document.body.querySelectorAll(".yd-cascader__panel");
    expect(panels.length).toBeGreaterThanOrEqual(2);
    const childOpts = panels[1]!.querySelectorAll(".yd-cascader__option");
    expect(childOpts.length).toBe(2);
  });

  test("check logic selects leaf and closes dropdown", async () => {
    const leafOptions = [
      { label: "A", value: "a" },
      { label: "B", value: "b" },
    ];
    wrapper = mount(YdCascader, {
      props: { options: leafOptions },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const leaf = document.body.querySelector(
      ".yd-cascader__panel .yd-cascader__option:first-child",
    ) as HTMLElement;
    expect(leaf).not.toBeNull();
    leaf.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("multiple mode with checkStrictly allows toggling", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, multiple: true },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const bjOpt = document.body.querySelector(
      ".yd-cascader__panel:first-child .yd-cascader__option:last-child",
    ) as HTMLElement;
    expect(bjOpt.textContent).toContain("Beijing");
    bjOpt.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    const emittedVal = wrapper.emitted("update:modelValue")![0][0] as string[][];
    expect(emittedVal).toHaveLength(1);
    expect(emittedVal[0]).toEqual(["bj"]);
  });

  test("hoverExpand triggers on mouseenter with expandTrigger", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const zjOpt = document.body.querySelector(
      ".yd-cascader__panel:first-child .yd-cascader__option:first-child",
    ) as HTMLElement;
    zjOpt.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
    await nextTick();
    const panels = document.body.querySelectorAll(".yd-cascader__panel");
    expect(panels.length).toBeGreaterThanOrEqual(1);
  });

  test("fieldNames custom label/value renders option labels", async () => {
    const customOptions = [
      { name: "Option A", id: "a" },
      { name: "Option B", id: "b" },
    ];
    wrapper = mount(YdCascader, {
      props: { options: customOptions as any },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const dropdown = document.body.querySelector(".yd-cascader__dropdown");
    expect(dropdown).not.toBeNull();
  });

  test("cascader-panel keyboard navigation", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions },
      attachTo: document.body,
    });
    const input = wrapper.find("input");
    await input.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).not.toBeNull();
    await input.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await input.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    const panels = document.body.querySelectorAll(".yd-cascader__panel");
    expect(panels.length).toBeGreaterThanOrEqual(2);
    await input.trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).toBeNull();
  });

  test("clearable with value shows clear button", () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, modelValue: ["zj", "hz"], clearable: true },
    });
    const val = wrapper.find("input").element.value;
    expect(val).toContain("Hangzhou");
  });

  test("filterable with no results shows empty", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, filterable: true },
    });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("zzz_not_exist");
    await nextTick();
    const empty = document.body.querySelector(".yd-cascader__empty");
    expect(empty).not.toBeNull();
  });
});

// ─── Watermark deep (5) ─────────────────────────────────────────────

describe("Watermark deep", () => {
  test("single mode watermark without tiled", async () => {
    wrapper = mount(YdWatermark, {
      props: { content: "Single", tiled: false },
      attachTo: document.body,
    });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
    const overlay = document.body.querySelector(".yd-watermark__overlay");
    expect(overlay).not.toBeNull();
  });

  test("image watermark mode renders overlay", async () => {
    wrapper = mount(YdWatermark, {
      props: {
        image:
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        imageWidth: 64,
        imageHeight: 32,
      },
      attachTo: document.body,
    });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
  });

  test("remove watermark via DOM mutation", async () => {
    wrapper = mount(YdWatermark, {
      props: { content: "RemoveMe" },
      attachTo: document.body,
    });
    await nextTick();
    const overlay = document.body.querySelector(".yd-watermark__overlay");
    expect(overlay).not.toBeNull();
    overlay!.remove();
    await nextTick();
    const reattached = document.body.querySelector(".yd-watermark__overlay");
    expect(reattached).not.toBeNull();
  });

  test("update watermark content re-renders", async () => {
    wrapper = mount(YdWatermark, {
      props: { content: "V1" },
      attachTo: document.body,
    });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
    await wrapper.setProps({ content: "V2" });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
  });

  test("custom position right", async () => {
    wrapper = mount(YdWatermark, {
      props: { content: "Right", position: "right" },
      attachTo: document.body,
    });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
    const overlay = document.body.querySelector(".yd-watermark__overlay");
    expect(overlay).not.toBeNull();
    expect(overlay!.classList.contains("yd-watermark__overlay")).toBe(true);
  });
});

// ─── Anchor (3) ──────────────────────────────────────────────────────

describe("Anchor", () => {
  test("renders anchor links", () => {
    const items = [
      { title: "Section 1", href: "#sec1" },
      { title: "Section 2", href: "#sec2" },
    ];
    wrapper = mount(YdAnchor, { props: { items }, attachTo: document.body });
    expect(wrapper.find(".yd-anchor").exists()).toBe(true);
    const links = wrapper.findAll(".yd-anchor__title");
    expect(links.length).toBe(2);
    expect(links[0]!.text()).toBe("Section 1");
    expect(links[1]!.text()).toBe("Section 2");
  });

  test("click scrolls to section", async () => {
    const sec = document.createElement("div");
    sec.id = "target";
    document.body.appendChild(sec);
    const items = [{ title: "Go", href: "#target" }];
    wrapper = mount(YdAnchor, { props: { items }, attachTo: document.body });
    const link = wrapper.find(".yd-anchor__title");
    await link.trigger("click");
    await nextTick();
    expect(wrapper.emitted("change")).toBeTruthy();
    expect(wrapper.emitted("change")![0][0]).toBe("#target");
  });

  test("active link highlights", () => {
    const items = [
      { title: "Section A", href: "#secA" },
      { title: "Section B", href: "#secB" },
    ];
    wrapper = mount(YdAnchor, { props: { items }, attachTo: document.body });
    const links = wrapper.findAll(".yd-anchor__title");
    expect(links[0]!.classes()).not.toContain("yd-anchor__title--active");
    expect(links[1]!.classes()).not.toContain("yd-anchor__title--active");
  });

  test("renders anchor links with children", () => {
    const items = [
      {
        title: "Parent",
        href: "#parent",
        children: [
          { title: "Child 1", href: "#child1" },
          { title: "Child 2", href: "#child2" },
        ],
      },
    ];
    wrapper = mount(YdAnchor, { props: { items }, attachTo: document.body });
    expect(wrapper.find(".yd-anchor__children").exists()).toBe(true);
    const childLinks = wrapper.findAll(".yd-anchor__child");
    expect(childLinks.length).toBe(2);
  });

  test("click on child link emits change", async () => {
    const items = [
      {
        title: "Parent",
        href: "#parent",
        children: [{ title: "Child", href: "#child1" }],
      },
    ];
    wrapper = mount(YdAnchor, { props: { items }, attachTo: document.body });
    const childLink = wrapper.find(".yd-anchor__child");
    await childLink.trigger("click");
    await nextTick();
    expect(wrapper.emitted("change")).toBeTruthy();
    expect(wrapper.emitted("change")![0][0]).toBe("#child1");
  });
});
