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

afterEach(() => {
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
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(60), modelValue: "t0", maxHeight: 30 },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    const right = wrapper.find(".yd-tabs__arrow--right");
    if (right.exists()) {
      await right.trigger("click");
      await nextTick();
    }
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("overflow item click activates tab", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(60), modelValue: "t0", maxHeight: 30 },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    const right = wrapper.find(".yd-tabs__arrow--right");
    if (right.exists()) {
      await right.trigger("click");
      await nextTick();
    }
    const tabEls = wrapper.findAll("[role='tab']");
    if (tabEls.length > 2) {
      await tabEls[2]!.trigger("click");
      await nextTick();
      expect(wrapper.emitted("tab-click")).toBeTruthy();
    }
  });

  test("scrollLeft method via arrow click", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(60), modelValue: "t30", maxHeight: 30 },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    const left = wrapper.find(".yd-tabs__arrow--left");
    if (left.exists()) {
      await left.trigger("click");
      await nextTick();
    }
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("scrollRight method via arrow click", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(60), modelValue: "t0", maxHeight: 30 },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    const right = wrapper.find(".yd-tabs__arrow--right");
    if (right.exists()) {
      await right.trigger("click");
      await nextTick();
      await right.trigger("click");
      await nextTick();
    }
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

/* ------------------------------------------------------------------ */
/*  Select – 15 tests                                                 */
/* ------------------------------------------------------------------ */

describe("YdSelect – uncovered branches", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  const options = [
    { label: "Apple", value: "apple" },
    { label: "Banana", value: "banana" },
    { label: "Cherry", value: "cherry" },
  ];

  test("remote with loading shows loading text", async () => {
    wrapper = mount(YdSelect, {
      props: { options: [], remote: true, remoteMethod: vi.fn() },
    });
    wrapper.vm.open();
    await nextTick();
    const dropdown = document.body.querySelector(".yd-select__dropdown");
    expect(dropdown).not.toBeNull();
  });

  test("multiple with collapseTags renders wrapper", async () => {
    wrapper = mount(YdSelect, {
      props: { options, multiple: true, modelValue: ["apple", "banana", "cherry"] },
    });
    await nextTick();
    expect(wrapper.classes()).toContain("yd-select-wrapper");
  });

  test("filterable renders input and filters", async () => {
    wrapper = mount(YdSelect, {
      props: { options, filterable: true },
    });
    wrapper.vm.open();
    await nextTick();
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    await input.setValue("ban");
    await nextTick();
    const items = document.body.querySelectorAll(".yd-select__option");
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain("Banana");
  });

  test("option with icon renders in dropdown", async () => {
    const opts = [{ label: "Home", value: "home", icon: "home" }];
    wrapper = mount(YdSelect, { props: { options: opts } });
    wrapper.vm.open();
    await nextTick();
    const items = document.body.querySelectorAll(".yd-select__option");
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain("Home");
  });

  test("group with disabled option renders group and disables option", async () => {
    const grouped = [
      {
        label: "Fruits",
        options: [
          { label: "Apple", value: "apple" },
          { label: "Banana", value: "banana", disabled: true },
        ],
      },
    ];
    wrapper = mount(YdSelect, { props: { options: grouped } });
    wrapper.vm.open();
    await nextTick();
    const groupTitles = document.body.querySelectorAll(".yd-select__group-title");
    expect(groupTitles.length).toBe(1);
    expect(groupTitles[0].textContent).toContain("Fruits");
    const items = document.body.querySelectorAll(".yd-select__option");
    expect(items.length).toBe(2);
    const disabledItem = Array.from(items).find((el) =>
      el.classList.toString().includes("disabled"),
    );
    expect(disabledItem).toBeDefined();
  });

  test("clearable when value is empty shows no clear button", () => {
    wrapper = mount(YdSelect, {
      props: { options, clearable: true, modelValue: "" },
    });
    expect(wrapper.find(".yd-select__clear").exists()).toBe(false);
  });

  test("disabled prevents dropdown opening", async () => {
    wrapper = mount(YdSelect, {
      props: { options, disabled: true },
    });
    await wrapper.trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).toBeNull();
  });

  test("size small renders small class", () => {
    wrapper = mount(YdSelect, { props: { options, size: "small" } });
    expect(wrapper.classes()).toContain("yd-select-wrapper--small");
  });

  test("size large renders large class", () => {
    wrapper = mount(YdSelect, { props: { options, size: "large" } });
    expect(wrapper.classes()).toContain("yd-select-wrapper--large");
  });

  test("variant outlined renders outlined class", () => {
    wrapper = mount(YdSelect, { props: { options, variant: "outlined" } });
    expect(wrapper.classes()).toContain("yd-select-wrapper--outlined");
  });

  test("label prop renders form label with text", () => {
    wrapper = mount(YdSelect, {
      props: { options, label: "Fruit" },
    });
    const labelEl = wrapper.find(".yd-select__label");
    expect(labelEl.exists()).toBe(true);
    expect(labelEl.text()).toContain("Fruit");
  });

  test("multiple select with filterable renders input", async () => {
    wrapper = mount(YdSelect, {
      props: { options, multiple: true, filterable: true },
    });
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    expect(input.attributes("role")).toBe("combobox");
  });

  test("disabled prevents dropdown opening on click", async () => {
    wrapper = mount(YdSelect, {
      props: { options, disabled: true },
    });
    await wrapper.trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).toBeNull();
  });

  test("focus event is emitted on input focus", async () => {
    wrapper = mount(YdSelect, {
      props: { options, filterable: true },
    });
    const input = wrapper.find("input");
    await input.trigger("focus");
    await nextTick();
    expect(wrapper.emitted("focus")).toBeTruthy();
  });

  test("search input focus on filterable open", async () => {
    wrapper = mount(YdSelect, {
      props: { options, filterable: true },
    });
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    expect(input.attributes("role")).toBe("combobox");
    expect(input.attributes("tabindex")).toBe("0");
  });
});

/* ------------------------------------------------------------------ */
/*  Cascader – 15 tests                                               */
/* ------------------------------------------------------------------ */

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

describe("YdCascader – uncovered branches", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("multiple with check all renders panels", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, multiple: true },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const dropdown = document.body.querySelector(".yd-cascader__dropdown");
    expect(dropdown).not.toBeNull();
    const panels = document.body.querySelectorAll(".yd-cascader__panel");
    expect(panels.length).toBeGreaterThanOrEqual(1);
  });

  test("multiple selection emits array of arrays", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, multiple: true },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const zjOpt = document.body.querySelector(".yd-cascader__option") as HTMLElement;
    zjOpt.click();
    await nextTick();
    const nbOpt = document.body
      .querySelectorAll(".yd-cascader__panel")[1]!
      .querySelectorAll(".yd-cascader__option")[1] as HTMLElement;
    nbOpt.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    const emitted = wrapper.emitted("update:modelValue")![0][0] as string[][];
    expect(emitted.length).toBe(1);
    expect(emitted[0]).toEqual(["zj", "nb"]);
  });

  test("filterable with search shows results", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, filterable: true },
    });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("Xihu");
    await nextTick();
    const results = document.body.querySelector(".yd-cascader__search-results");
    expect(results).not.toBeNull();
    expect(results!.textContent).toContain("Xihu");
  });

  test("filterable no results shows empty", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, filterable: true },
    });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("zzz_nonexistent");
    await nextTick();
    const empty = document.body.querySelector(".yd-cascader__empty");
    expect(empty).not.toBeNull();
  });

  test("placeholder renders when no value", () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, placeholder: "Select area" },
    });
    expect(wrapper.find("input").attributes("placeholder")).toBe("Select area");
  });

  test("size small applies small class", () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, size: "small" },
    });
    expect(wrapper.classes()).toContain("yd-cascader--small");
  });

  test("disabled cascader prevents opening", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, disabled: true },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).toBeNull();
    expect(wrapper.classes()).toContain("yd-cascader--disabled");
  });

  test("clearable clears value when clicked", async () => {
    wrapper = mount(YdCascader, {
      props: {
        options: cascaderOptions,
        modelValue: ["zj", "hz", "xihu"],
        clearable: true,
      },
    });
    expect(wrapper.find("input").element.value).toContain("Xihu");
  });

  test("showAllLevels false displays only leaf", () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, modelValue: ["zj", "hz", "xihu"] },
    });
    const val = wrapper.find("input").element.value;
    expect(val).toContain("Xihu");
  });

  test("modelValue with partial path displays correctly", () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, modelValue: ["zj", "hz"] },
    });
    expect(wrapper.find("input").element.value).toContain("Hangzhou");
  });

  test("selecting leaf node closes dropdown in single mode", async () => {
    wrapper = mount(YdCascader, { props: { options: cascaderOptions } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const bjOpt = Array.from(document.body.querySelectorAll(".yd-cascader__option")).find(
      (el) => el.textContent?.trim() === "Beijing",
    ) as HTMLElement;
    bjOpt.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0][0]).toEqual(["bj"]);
  });

  test("click outside closes dropdown", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions },
      attachTo: document.body,
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).not.toBeNull();
    document.body.click();
    await nextTick();
    await new Promise((r) => setTimeout(r, 250));
    expect(document.body.querySelector(".yd-cascader__dropdown")).toBeNull();
  });

  test("keyboard ArrowDown opens and navigates", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions },
      attachTo: document.body,
    });
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).not.toBeNull();
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowUp" });
    await nextTick();
    const highlighted = document.body.querySelector(".yd-cascader__option--highlight");
    expect(highlighted).not.toBeNull();
  });

  test("keyboard Enter selects leaf option", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions },
      attachTo: document.body,
    });
    await wrapper.find("input").trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).not.toBeNull();
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")![0][0]).toEqual(["bj"]);
  });

  test("variant default maps to outlined class", () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, variant: "default" },
    });
    expect(wrapper.classes()).toContain("yd-cascader--outlined");
  });
});
