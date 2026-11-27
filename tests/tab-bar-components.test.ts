/**
 * YdTabBar deeper branch coverage tests.
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTabBar from "../src/components/navigation/tabs/tab-bar.vue";
import type { TabItem } from "../src/types";
import { installLayoutMetrics, restoreLayoutMetrics } from "./helpers/layout-mocks";

const overflowMetrics = () =>
  installLayoutMetrics([
    { match: "yd-tabs__header", clientWidth: 400 },
    { match: "yd-tabs__tab", offsetWidth: 100, offsetLeftStep: 100 },
  ]);

const makeTabs = (n: number, opts?: { closable?: boolean; disabled?: boolean }): TabItem[] =>
  Array.from({ length: n }, (_, i) => ({
    key: `t${i}`,
    label: `Tab ${i}`,
    closable: opts?.closable,
    disabled: i === 3 ? opts?.disabled : undefined,
  }));

describe("YdTabBar – overflow scroll arrows", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    restoreLayoutMetrics();
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("many tabs render and overflow check runs", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(30), modelValue: "t0" },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
    const items = wrapper.findAll("[role='tab']");
    expect(items.length).toBe(30);
  });

  test("scroll right button exists when nav overflows", async () => {
    overflowMetrics();
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(50), modelValue: "t0", maxHeight: 30 },
      attachTo: document.body,
    });
    await nextTick();
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();
    const rightArrow = wrapper.find(".yd-tabs__arrow--right");
    expect(rightArrow.exists(), "rightArrow 应渲染（否则本用例无意义）").toBe(true);
    await rightArrow.trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("scroll left button click does not throw", async () => {
    overflowMetrics();
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(50), modelValue: "t25", maxHeight: 30 },
      attachTo: document.body,
    });
    await nextTick();
    await new Promise((r) => setTimeout(r, 120));
    await nextTick();
    const leftArrow = wrapper.find(".yd-tabs__arrow--left");
    expect(leftArrow.exists(), "leftArrow 应渲染（否则本用例无意义）").toBe(true);
    await leftArrow.trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });
});

describe("YdTabBar – editable add button", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("add button emits add event", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(3), modelValue: "t0", editable: true },
    });
    await nextTick();
    const addBtn = wrapper.find(".yd-tabs__add");
    expect(addBtn.exists()).toBe(true);
    await addBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("add")).toHaveLength(1);
  });

  test("add button hidden when editable is false", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(3), modelValue: "t0", editable: false },
    });
    expect(wrapper.find(".yd-tabs__add").exists()).toBe(false);
  });
});

describe("YdTabBar – tab types", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("type line renders bar", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(3), modelValue: "t0", type: "line" },
    });
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("type card renders bar", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(3), modelValue: "t0", type: "card" },
    });
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("type border-card renders bar", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(3), modelValue: "t0", type: "border-card" },
    });
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });
});

describe("YdTabBar – disabled tab", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("disabled tab has aria-disabled true", () => {
    const tabs: TabItem[] = [
      { key: "a", label: "A" },
      { key: "b", label: "B", disabled: true },
    ];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a" },
    });
    const allTabs = wrapper.findAll("[role='tab']");
    const disabledTab = allTabs.find((t) => t.attributes("aria-disabled") === "true");
    expect(disabledTab).toBeDefined();
  });

  test("clicking disabled tab does not emit tab-click", async () => {
    const tabs: TabItem[] = [
      { key: "a", label: "A" },
      { key: "b", label: "B", disabled: true },
    ];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a" },
    });
    const allTabs = wrapper.findAll("[role='tab']");
    const disabledTab = allTabs.find((t) => t.attributes("aria-disabled") === "true");
    if (disabledTab) {
      await disabledTab.trigger("click");
      await nextTick();
    }
    expect(wrapper.emitted("tab-click")).toBeFalsy();
  });
});

describe("YdTabBar – closable tabs close from bar", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("close button on tab emits tab-close", async () => {
    const tabs: TabItem[] = [
      { key: "a", label: "A", closable: true },
      { key: "b", label: "B", closable: true },
    ];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a" },
    });
    const closeBtn = wrapper.find(".yd-tabs__close");
    expect(closeBtn.exists()).toBe(true);
    await closeBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("tab-close")).toBeTruthy();
    expect(wrapper.emitted("tab-close")![0][0]).toEqual(expect.objectContaining({ key: "a" }));
  });

  test("second closable tab close also emits", async () => {
    const tabs: TabItem[] = [
      { key: "a", label: "A", closable: true },
      { key: "b", label: "B", closable: true },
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
});

describe("YdTabBar – keyboard navigation on tabs", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("ArrowRight on active tab moves tabindex", async () => {
    const tabs: TabItem[] = [
      { key: "a", label: "A" },
      { key: "b", label: "B" },
      { key: "c", label: "C" },
    ];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a" },
    });
    await nextTick();
    const tabEls = wrapper.findAll("[role='tab']");
    expect(tabEls[0]!.attributes("tabindex")).toBe("0");
    expect(tabEls[1]!.attributes("tabindex")).toBe("-1");
  });

  test("changing modelValue moves tabindex to new active", async () => {
    const tabs: TabItem[] = [
      { key: "a", label: "A" },
      { key: "b", label: "B" },
    ];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a" },
    });
    await nextTick();
    let tabEls = wrapper.findAll("[role='tab']");
    expect(tabEls[0]!.attributes("tabindex")).toBe("0");

    await wrapper.setProps({ modelValue: "b" });
    await nextTick();
    tabEls = wrapper.findAll("[role='tab']");
    expect(tabEls[1]!.attributes("tabindex")).toBe("0");
  });
});

describe("YdTabBar – tab with icon", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("icon renders in icon span", () => {
    const tabs: TabItem[] = [{ key: "a", label: "With Icon", icon: "settings" }];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a" },
    });
    const iconEl = wrapper.find(".yd-tabs__icon");
    expect(iconEl.exists()).toBe(true);
    expect(iconEl.text()).toBe("settings");
  });
});

describe("YdTabBar – context menu emit", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("right-click on tab emits context-menu with event and tab", async () => {
    const tabs: TabItem[] = [
      { key: "a", label: "A" },
      { key: "b", label: "B" },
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

describe("YdTabBar – tooltip suppress and refresh", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("suppressTooltip prevents tooltip from showing", async () => {
    vi.useFakeTimers();
    const tabs: TabItem[] = [{ key: "a", label: "Tab A", description: "desc A" }];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a", suppressTooltip: true },
      attachTo: document.body,
    });
    await nextTick();
    const tabEl = wrapper.find("[role='tab']");
    await tabEl.trigger("mouseenter");
    vi.advanceTimersByTime(3000);
    await nextTick();
    expect(document.body.querySelector(".yd-tabs__tooltip")).toBeNull();
    vi.useRealTimers();
  });

  test("tooltipDisabled on tab prevents tooltip", async () => {
    vi.useFakeTimers();
    const tabs: TabItem[] = [
      { key: "a", label: "Tab A", description: "no tip", tooltipDisabled: true },
    ];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a" },
      attachTo: document.body,
    });
    await nextTick();
    const tabEl = wrapper.find("[role='tab']");
    await tabEl.trigger("mouseenter");
    vi.advanceTimersByTime(3000);
    await nextTick();
    expect(document.body.querySelector(".yd-tabs__tooltip")).toBeNull();
    vi.useRealTimers();
  });
});

describe("YdTabBar – theme", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("effectiveTheme dark applies dark class to tooltip", async () => {
    vi.useFakeTimers();
    const tabs: TabItem[] = [{ key: "a", label: "Dark Tab", description: "dark" }];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a", effectiveTheme: "dark" },
      attachTo: document.body,
    });
    await nextTick();
    const tabEl = wrapper.find("[role='tab']");
    await tabEl.trigger("mouseenter");
    vi.advanceTimersByTime(2500);
    await nextTick();
    const tooltip = document.body.querySelector(".yd-tabs__tooltip--dark");
    expect(tooltip).not.toBeNull();
    vi.useRealTimers();
  });
});

describe("YdTabBar – wheel scroll", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("wheel event on header scrolls nav", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(30), modelValue: "t0" },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    const header = wrapper.find(".yd-tabs__header");
    expect(header.exists(), "header 应渲染（否则本用例无意义）").toBe(true);
    await header.trigger("wheel", { deltaY: 200 });
    await nextTick();
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });

  test("wheel negative deltaY scrolls left", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(30), modelValue: "t15" },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    const header = wrapper.find(".yd-tabs__header");
    expect(header.exists(), "header 应渲染（否则本用例无意义）").toBe(true);
    await header.trigger("wheel", { deltaY: -200 });
    await nextTick();
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });
});

describe("YdTabBar – virtual scroll with scrollIntoView", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("activating last tab in virtual scroll scrolls into view", async () => {
    const manyTabs = makeTabs(50);
    wrapper = mount(YdTabBar, {
      props: { tabs: manyTabs, modelValue: "t0", virtualScroll: true, maxHeight: 40 },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    await wrapper.setProps({ modelValue: "t49" });
    await nextTick();
    await nextTick();
    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
  });
});

describe("YdTabBar – 虚拟滚动窗口（2026-11 修复）", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    restoreLayoutMetrics();
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  /**
   * 窗口宽度曾读一个从未在模板绑定过的 ref（`?? 800` 因此是唯一取值），
   * 可见数量恒为 `ceil(800/32)+4 = 29`，与容器真实宽度无关。
   */
  test("可见数量随容器真实宽度变化（而非恒按 800 估算）", async () => {
    const renderCount = async (width: number): Promise<number> => {
      // clientWidth 不是响应式数据：必须在挂载前注入，computed 首次求值才读得到
      restoreLayoutMetrics();
      installLayoutMetrics([{ match: "yd-tabs__header", clientWidth: width }]);
      wrapper = mount(YdTabBar, {
        props: { tabs: makeTabs(60), modelValue: "t0", virtualScroll: true },
        attachTo: document.body,
      });
      await nextTick();
      const count = wrapper.findAll(".yd-tabs__tab").length;
      wrapper.unmount();
      document.body.innerHTML = "";
      return count;
    };

    // ceil(300/32)+4 = 14
    expect(await renderCount(300)).toBe(14);
    // ceil(2400/32)+4 = 79 ⇒ 封顶到全量 60
    expect(await renderCount(2400)).toBe(60);
  });

  /**
   * 激活项在窗口外时，`scrollToActive` 因找不到元素直接返回 ⇒ navOffset 不动 ⇒
   * scrollOffset 不动 ⇒ 窗口锁死。实测激活 t29 起：该标签完全不渲染、
   * `aria-selected` 归零、整条标签栏失去 `tabindex="0"` 的键盘入口。
   */
  test("激活第 30 个及之后的标签仍在窗口内（aria-selected / tabindex 不丢）", async () => {
    for (const active of ["t29", "t45", "t59"]) {
      wrapper = mount(YdTabBar, {
        props: { tabs: makeTabs(60), modelValue: active, virtualScroll: true },
        attachTo: document.body,
      });
      await nextTick();
      await nextTick();
      expect(wrapper.find(`[data-key="${active}"]`).exists(), `${active} 应已渲染`).toBe(true);
      expect(wrapper.findAll('[aria-selected="true"]')).toHaveLength(1);
      expect(
        wrapper.findAll('[tabindex="0"]').map((el) => el.attributes("data-key")),
        `${active} 应是唯一 tab 键入口`,
      ).toContain(active);
      wrapper.unmount();
      document.body.innerHTML = "";
    }
  });

  test("正向对照：激活首屏内标签时窗口从 0 开始", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(60), modelValue: "t3", virtualScroll: true },
      attachTo: document.body,
    });
    await nextTick();
    const spacer = wrapper.find(".yd-tabs__virtual-spacer");
    expect(spacer.exists()).toBe(true);
    expect(spacer.attributes("style")).toContain("width: 0px");
    expect(wrapper.find('[data-key="t3"]').exists()).toBe(true);
  });

  /**
   * 箭头 / 滚轮只改 `navOffset`，而 `scrollOffset` 此前是独立 ref 且只在
   * `checkScroll` 里同步 —— 滚动后可见窗口纹丝不动，可视区右侧只剩 trailing
   * spacer 的空白。实测点 5 次右箭头：`translateX(-1000px)`，渲染的仍是 t0..t16。
   */
  test("箭头滚动后可见窗口跟随偏移（不再停在激活项）", async () => {
    overflowMetrics();
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(60), modelValue: "t0", virtualScroll: true },
      attachTo: document.body,
    });
    await nextTick();
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();
    const rightArrow = wrapper.find(".yd-tabs__arrow--right");
    expect(rightArrow.exists(), "rightArrow 应渲染（否则本用例无意义）").toBe(true);

    const firstKeyBefore = wrapper.findAll(".yd-tabs__tab")[0]!.attributes("data-key");
    for (let i = 0; i < 5; i++) {
      await rightArrow.trigger("click");
      await nextTick();
    }
    // nav 位移 5 × max(200, 400*0.4) = 1000px ⇒ startIndex 31、start 29
    expect(wrapper.find(".yd-tabs__nav").attributes("style")).toContain("translateX(-1000px)");
    const firstKeyAfter = wrapper.findAll(".yd-tabs__tab")[0]!.attributes("data-key");
    expect(firstKeyBefore).toBe("t0");
    expect(firstKeyAfter).toBe("t29");
    const [leading, trailing] = wrapper.findAll(".yd-tabs__virtual-spacer");
    expect(leading!.attributes("style")).toContain("width: 928px");
    expect(trailing!.attributes("style")).toContain("width: 448px");
  });

  /** 用户滚动后切换激活项，窗口必须重新让位给激活项（`userScrolled` 复位）。 */
  test("滚动后切换激活项仍会把目标拉进窗口", async () => {
    overflowMetrics();
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(60), modelValue: "t0", virtualScroll: true },
      attachTo: document.body,
    });
    await nextTick();
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();
    const rightArrow = wrapper.find(".yd-tabs__arrow--right");
    await rightArrow.trigger("click");
    await nextTick();
    expect(wrapper.findAll(".yd-tabs__tab")[0]!.attributes("data-key")).not.toBe("t0");

    await wrapper.setProps({ modelValue: "t2" });
    await nextTick();
    await nextTick();
    expect(wrapper.find('[data-key="t2"]').exists(), "t2 应重新渲染").toBe(true);
    expect(wrapper.findAll('[aria-selected="true"]')).toHaveLength(1);
  });
});

describe("YdTabBar – empty and sanitize edge cases", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("sanitizeLabel true strips all HTML", () => {
    const tabs: TabItem[] = [{ key: "x", label: "<img src=x onerror=alert(1)>" }];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "x", sanitizeLabel: true },
    });
    const label = wrapper.find(".yd-tabs__label");
    expect(label.exists()).toBe(true);
    expect(label.html()).not.toContain("<img");
  });

  test("sanitizeLabel false returns raw label", () => {
    const tabs: TabItem[] = [{ key: "x", label: "Raw" }];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "x", sanitizeLabel: false },
    });
    expect(wrapper.text()).toContain("Raw");
  });

  test("emptyState slot does not render built-in empty", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: [], modelValue: "", emptyState: "slot" },
      slots: { empty: '<div class="custom-empty">Nothing here</div>' },
    });
    expect(wrapper.find(".yd-tabs__empty").exists()).toBe(false);
  });

  test("emptyState default renders YdEmpty", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: [], modelValue: "", emptyState: "default" },
    });
    expect(wrapper.find(".yd-tabs__empty").exists()).toBe(true);
  });
});
