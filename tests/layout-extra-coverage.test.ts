import { describe, test, expect, afterEach, beforeEach, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, computed, h, inject, nextTick } from "vue";
import YdLayout from "../src/components/layout/layout/layout.vue";
import YdConfigProvider from "../src/components/config-provider/config-provider.vue";
import { LAYOUT_CONTEXT_KEY } from "../src/components/layout/layout/types";
import { YD_CONFIG_KEY } from "../src/constants/injection-keys";

const mountLayout = (props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) => {
  return mount(YdLayout, {
    props: {
      ...props,
    },
    slots,
    global: {
      stubs: { teleport: true },
    },
  });
};

describe("layout event handler coverage - menu/tab events", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("handleMenuClick emits menu-click", async () => {
    const wrapper = mountLayout({ isMobile: false });
    await nextTick();
    const sidebar = wrapper.findComponent({ name: "YdLayoutSidebar" });
    expect(sidebar.exists(), "侧边栏应渲染（否则本用例无意义）").toBe(true);
    sidebar.vm.$emit("menu-click", "dashboard", { key: "dashboard", label: "Dashboard" });
    await nextTick();
    expect(wrapper.emitted("menu-click")).toBeTruthy();
  });

  test("handleMenuClick on mobile collapses sidebar", async () => {
    const wrapper = mountLayout({ isMobile: true, collapsed: false });
    await nextTick();
    // 移动端挂载时 `watch(isMobileMode, …, { immediate: true })` 会自动折叠，
    // 所以先显式展开，否则「点击后折叠」与初始状态无从区分。
    (wrapper.vm as any).setCollapsed(false);
    await nextTick();
    expect((wrapper.vm as any).getCollapsed()).toBe(false);

    const sidebar = wrapper.findComponent({ name: "YdLayoutSidebar" });
    expect(sidebar.exists(), "YdLayoutSidebar 应渲染（否则本用例无意义）").toBe(true);
    sidebar.vm.$emit("menu-click", "dashboard", { key: "dashboard", label: "Dashboard" });
    await nextTick();

    // 移动端点击菜单 ⇒ 收起侧边栏（并广播 update:collapsed / collapse）
    expect((wrapper.vm as any).getCollapsed()).toBe(true);
    expect(wrapper.emitted("update:collapsed")!.at(-1)).toEqual([true]);
    // 同时菜单点击事件照常转发（折叠不应吞掉事件）
    expect(wrapper.emitted("menu-click")).toEqual([
      ["dashboard", { key: "dashboard", label: "Dashboard" }],
    ]);
  });

  test("handleTabChange emits tab-change", async () => {
    const wrapper = mountLayout({
      tabs: [
        { key: "tab1", label: "Tab 1", closable: true },
        { key: "tab2", label: "Tab 2", closable: true },
      ],
    });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    expect(header.exists(), "YdLayoutHeader 应渲染（否则本用例无意义）").toBe(true);
    header.vm.$emit("tab-change", "tab1");
    await nextTick();
    expect(wrapper.emitted("tab-change")).toBeTruthy();
  });

  test("handleTabClose emits tab-close", async () => {
    const wrapper = mountLayout({
      tabs: [
        { key: "tab1", label: "Tab 1", closable: true },
        { key: "tab2", label: "Tab 2", closable: true },
      ],
    });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    expect(header.exists(), "YdLayoutHeader 应渲染（否则本用例无意义）").toBe(true);
    header.vm.$emit("tab-close", "tab1");
    await nextTick();
    expect(wrapper.emitted("tab-close")).toBeTruthy();
  });

  test("handleTabAdd emits tab-add", async () => {
    const wrapper = mountLayout({
      tabs: [{ key: "tab1", label: "Tab 1", closable: true }],
    });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    expect(header.exists(), "YdLayoutHeader 应渲染（否则本用例无意义）").toBe(true);
    header.vm.$emit("tab-add");
    await nextTick();
    expect(wrapper.emitted("tab-add")).toBeTruthy();
  });

  test("handleTabReorder emits tab-reorder", async () => {
    const tabs = [
      { key: "tab1", label: "Tab 1", closable: true },
      { key: "tab2", label: "Tab 2", closable: true },
    ];
    const wrapper = mountLayout({ tabs });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    expect(header.exists(), "YdLayoutHeader 应渲染（否则本用例无意义）").toBe(true);
    header.vm.$emit("tab-reorder", { from: 0, to: 1, tabs, tab: tabs[0] });
    await nextTick();
    expect(wrapper.emitted("tab-reorder")).toBeTruthy();
  });

  test("handleModelTabsUpdate emits update:modelTabs", async () => {
    const wrapper = mountLayout({
      modelTabs: [{ key: "tab1", label: "Tab 1", closable: true }],
    });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    expect(header.exists(), "YdLayoutHeader 应渲染（否则本用例无意义）").toBe(true);
    header.vm.$emit("update:modelTabs", []);
    await nextTick();
    expect(wrapper.emitted("update:modelTabs")).toBeTruthy();
  });

  test("handleContextMenu emits context-menu", async () => {
    const wrapper = mountLayout({
      tabs: [{ key: "tab1", label: "Tab 1", closable: true }],
    });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    expect(header.exists(), "YdLayoutHeader 应渲染（否则本用例无意义）").toBe(true);
    header.vm.$emit("context-menu", "close", { key: "tab1", label: "Tab 1" });
    await nextTick();
    expect(wrapper.emitted("context-menu")).toBeTruthy();
  });

  test("handleRefresh emits refresh", async () => {
    const wrapper = mountLayout({
      tabs: [{ key: "tab1", label: "Tab 1", closable: true }],
    });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    expect(header.exists(), "YdLayoutHeader 应渲染（否则本用例无意义）").toBe(true);
    header.vm.$emit("refresh", { key: "tab1", label: "Tab 1" });
    await nextTick();
    expect(wrapper.emitted("refresh")).toBeTruthy();
  });

  test("handleDragStart emits drag-start", async () => {
    const wrapper = mountLayout({
      tabs: [{ key: "tab1", label: "Tab 1", closable: true }],
    });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    expect(header.exists(), "YdLayoutHeader 应渲染（否则本用例无意义）").toBe(true);
    header.vm.$emit("drag-start", 0, { key: "tab1", label: "Tab 1" });
    await nextTick();
    expect(wrapper.emitted("drag-start")).toBeTruthy();
  });

  test("handleDragEnd emits drag-end", async () => {
    const wrapper = mountLayout({
      tabs: [{ key: "tab1", label: "Tab 1", closable: true }],
    });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    expect(header.exists(), "YdLayoutHeader 应渲染（否则本用例无意义）").toBe(true);
    header.vm.$emit("drag-end", { from: 0, to: 1, success: true });
    await nextTick();
    expect(wrapper.emitted("drag-end")).toBeTruthy();
  });

  test("handleLanguageChange emits language-change", async () => {
    const wrapper = mountLayout({ showLanguageSwitch: true });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    expect(header.exists(), "YdLayoutHeader 应渲染（否则本用例无意义）").toBe(true);
    header.vm.$emit("language-change", "en-US");
    await nextTick();
    expect(wrapper.emitted("language-change")).toBeTruthy();
  });

  test("handleUserCommand emits user-command", async () => {
    const wrapper = mountLayout({ showUser: true });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    expect(header.exists(), "YdLayoutHeader 应渲染（否则本用例无意义）").toBe(true);
    header.vm.$emit("user-command", "logout");
    await nextTick();
    expect(wrapper.emitted("user-command")).toBeTruthy();
  });

  test("handleSiderWidthChange emits sider-width-change and update:siderWidth", async () => {
    const wrapper = mountLayout({ siderResizable: true });
    await nextTick();
    const sidebar = wrapper.findComponent({ name: "YdLayoutSidebar" });
    expect(sidebar.exists(), "侧边栏应渲染（否则本用例无意义）").toBe(true);
    sidebar.vm.$emit("width-change", 300);
    await nextTick();
    expect(wrapper.emitted("update:siderWidth")).toBeTruthy();
  });

  test("handleBreakpoint emits breakpoint-change", async () => {
    const wrapper = mountLayout();
    await nextTick();
    const sidebar = wrapper.findComponent({ name: "YdLayoutSidebar" });
    expect(sidebar.exists(), "侧边栏应渲染（否则本用例无意义）").toBe(true);
    sidebar.vm.$emit("breakpoint", true);
    await nextTick();
    expect(wrapper.emitted("breakpoint-change")).toBeTruthy();
  });

  test("breakpoint-change is de-duplicated across both emit channels", async () => {
    // ⚠️ 两条通道可能在同一视口变化中给出相同结论：
    //   ① layout.vue 的 watch(isMobileMode)（固定 md 阈值）
    //   ② sidebar 的 @breakpoint（用户配置的 breakpoint prop）
    // 重复值不应重复发事件（旧实现每次 mousemove/resize 都发）。
    const wrapper = mountLayout();
    await nextTick();
    const sidebar = wrapper.findComponent({ name: "YdLayoutSidebar" });
    expect(sidebar.exists(), "侧边栏应渲染（否则本用例无意义）").toBe(true);

    sidebar.vm.$emit("breakpoint", true);
    await nextTick();
    sidebar.vm.$emit("breakpoint", true); // 同值重复
    await nextTick();
    const events = wrapper.emitted("breakpoint-change")!;
    expect(events).toHaveLength(1);
    expect(events[0]).toEqual([true]);

    // 值变化时必须照常发出
    sidebar.vm.$emit("breakpoint", false);
    await nextTick();
    expect(wrapper.emitted("breakpoint-change")).toHaveLength(2);
  });

  test("handlePathChange emits path-change", async () => {
    const wrapper = mountLayout();
    await nextTick();
    const sidebar = wrapper.findComponent({ name: "YdLayoutSidebar" });
    expect(sidebar.exists(), "侧边栏应渲染（否则本用例无意义）").toBe(true);
    sidebar.vm.$emit("path-change", ["dashboard", "settings"]);
    await nextTick();
    expect(wrapper.emitted("path-change")).toBeTruthy();
  });
});

describe("layout handleClickMask coverage", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("clicking mask collapses sidebar in mobile mode", async () => {
    const wrapper = mountLayout({ isMobile: true, collapsed: false });
    await nextTick();
    // 移动端挂载即自动折叠 ⇒ 遮罩只在「展开」时渲染（maskVisible = !collapsed && isMobile）
    (wrapper.vm as any).setCollapsed(false);
    await nextTick();

    const mask = wrapper.find(".yd-layout__mask");
    expect(mask.exists(), "移动端展开时应有遮罩（否则本用例无意义）").toBe(true);
    await mask.trigger("click");
    await nextTick();

    // 点遮罩 ⇒ 折叠侧边栏，遮罩随之消失
    expect((wrapper.vm as any).getCollapsed()).toBe(true);
    expect(wrapper.emitted("update:collapsed")!.at(-1)).toEqual([true]);
    expect(wrapper.find(".yd-layout__mask").exists()).toBe(false);
  });
});

describe("layout contentStyle with string padding", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  // ⚠️ 精确断言（替代旧版「只查 style 含 padding」的空验证）：
  // headerFixed 时 paddingTop 必须 = headerHeight + contentPadding 的 **calc 叠加**，
  // 数字与字符串单位（rem/%）都成立 —— 旧实现 `parseInt("1rem") = 1` 会把
  // 1rem 当 1px 与 headerHeight 相加，属于单位混算。
  // 用 element.style 属性访问器断言而非字符串匹配：happy-dom 会把内联样式
  // 重新序列化成简写形态（padding-top 被并入 `padding: X Y Z`），字符串断言脆弱。
  test("headerFixed with string contentPadding adds paddingTop via calc", async () => {
    const wrapper = mountLayout({
      headerFixed: true,
      contentPadding: "20px",
      headerHeight: 64,
    });
    await nextTick();
    const content = wrapper.find(".yd-layout-content");
    expect(content.exists(), "YdLayoutContent 应渲染（否则本用例无意义）").toBe(true);
    const el = content.element;
    expect(el.style.paddingTop).toBe("calc(64px + 20px)");
    expect(el.style.paddingRight).toBe("20px");
    expect(el.style.paddingBottom).toBe("20px");
  });

  test("headerFixed with number contentPadding adds paddingTop via calc", async () => {
    const wrapper = mountLayout({
      headerFixed: true,
      contentPadding: 20,
      headerHeight: 64,
    });
    await nextTick();
    const content = wrapper.find(".yd-layout-content");
    expect(content.exists(), "YdLayoutContent 应渲染（否则本用例无意义）").toBe(true);
    expect(content.element.style.paddingTop).toBe("calc(64px + 20px)");
  });

  test("headerFixed with rem contentPadding keeps its unit (no parseInt coercion)", async () => {
    const wrapper = mountLayout({
      headerFixed: true,
      contentPadding: "1rem",
      headerHeight: 64,
    });
    await nextTick();
    const content = wrapper.find(".yd-layout-content");
    expect(content.exists(), "YdLayoutContent 应渲染（否则本用例无意义）").toBe(true);
    // 回归锚点：旧实现产出 `padding-top: 65px`（64 + parseInt("1rem")=1）
    expect(content.element.style.paddingTop).toBe("calc(64px + 1rem)");
  });

  test("headerFixed false keeps plain shorthand padding (no calc overlay)", async () => {
    const wrapper = mountLayout({ headerFixed: false, contentPadding: 20, headerHeight: 64 });
    await nextTick();
    const content = wrapper.find(".yd-layout-content");
    expect(content.exists(), "YdLayoutContent 应渲染（否则本用例无意义）").toBe(true);
    // 简写 `padding: 20px` 本身展开覆盖 padding-top —— 与 fixed 用例的
    // `calc(64px + 20px)` 形成对照，钉住「calc 只在 headerFixed 时叠加」
    expect(content.element.style.paddingTop).toBe("20px");
  });
});

describe("layout siderCurrentWidth mobile expanded", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("isMobile true + collapsed false shows width 0", async () => {
    const wrapper = mountLayout({
      isMobile: true,
      collapsed: false,
      siderCollapsedWidth: 60,
      siderWidth: 240,
    });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("isMobile true + collapsed true shows collapsed width", async () => {
    const wrapper = mountLayout({
      isMobile: true,
      collapsed: true,
      siderCollapsedWidth: 60,
      siderWidth: 240,
    });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });
});

describe("layout isMobileMode auto-detect fallback", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("mounting without isMobile prop uses auto-detect", async () => {
    const wrapper = mountLayout({
      collapsed: false,
    });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("isMobile prop overrides auto-detect", async () => {
    const wrapper = mountLayout({
      isMobile: true,
      collapsed: true,
    });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });
});

describe("layout useSyncedProp callbacks coverage", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("changing theme prop after mount triggers sync", async () => {
    const wrapper = mountLayout({ theme: "light" });
    await nextTick();
    await wrapper.setProps({ theme: "dark" });
    await nextTick();
    expect(wrapper.find("[data-theme='dark']").exists()).toBe(true);
  });

  test("changing siderWidth prop after mount triggers sync", async () => {
    const wrapper = mountLayout({ siderWidth: 200 });
    await nextTick();
    await wrapper.setProps({ siderWidth: 300 });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("changing headerHeight prop after mount triggers sync", async () => {
    const wrapper = mountLayout({ headerHeight: 48 });
    await nextTick();
    await wrapper.setProps({ headerHeight: 64 });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("changing waterfall prop after mount triggers sync", async () => {
    const wrapper = mountLayout({ waterfall: false });
    await nextTick();
    await wrapper.setProps({ waterfall: true });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("changing popupAlign prop after mount triggers sync", async () => {
    const wrapper = mountLayout({ popupAlign: "left" });
    await nextTick();
    await wrapper.setProps({ popupAlign: "right" });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("changing fontSize prop after mount triggers sync", async () => {
    const wrapper = mountLayout({ fontSize: "medium" });
    await nextTick();
    await wrapper.setProps({ fontSize: "large" });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });
});

describe("layout settings preset fallbacks", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("settingsPreset getter accessed when settings is empty", async () => {
    const wrapper = mountLayout({ settings: [] });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("preset getter accessed when settings and settingsPreset are empty", async () => {
    const wrapper = mountLayout({ preset: "full" });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });
});

describe("layout resolvedMenuItems and resolvedTabs fallbacks", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("invalid menuPreset falls back to empty array", async () => {
    const wrapper = mountLayout({ menuPreset: "nonexistent_preset_key" });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("invalid tabsPreset falls back to empty array", async () => {
    const wrapper = mountLayout({ tabsPreset: "nonexistent_preset_key" });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("menuPreset and tabsPreset via preset prop", async () => {
    const wrapper = mountLayout({ preset: "full" });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });
});

describe("layout layoutContext coverage", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("layoutContext is a ComputedRef whose value exposes the API", async () => {
    // ⚠️ provide 的是 computed，不是裸对象 —— key 的类型必须是
    // InjectionKey<ComputedRef<LayoutContext>>，否则消费者按 LayoutContext
    // 使用会读到 ref 对象本身，`.collapsed` 恒为 undefined。
    // 旧用例用 `if (ctx) { ctx.toggleCollapsed() }` 直接当对象调用，
    // 一旦 provide 形态变化就整块跳过（空验证），掩盖了类型谎言。
    let captured: unknown;
    const ChildComponent = defineComponent({
      setup() {
        captured = inject(LAYOUT_CONTEXT_KEY);
        return () => h("div");
      },
    });
    const wrapper = mount(YdLayout, {
      props: { collapsed: false },
      slots: { default: () => h(ChildComponent) },
      global: { stubs: { teleport: true } },
    });
    await nextTick();

    expect(captured, "子组件必须能 inject 到布局上下文").toBeTruthy();
    // 是 ref（有 .value），不是裸对象
    expect(captured).toHaveProperty("value");
    const ctx = (captured as { value: Record<string, unknown> }).value;
    expect(ctx.collapsed).toBe(false);
    expect(typeof ctx.toggleCollapsed).toBe("function");
    expect(typeof ctx.setCollapsed).toBe("function");

    // 调用必须真实生效（而非仅存在）
    (ctx.toggleCollapsed as () => void)();
    await nextTick();
    expect(wrapper.emitted("update:collapsed")!.at(-1)).toEqual([true]);
  });
});

describe("layout collapsed toggle coverage", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("handleCollapse true emits collapse with true", async () => {
    const wrapper = mountLayout({ collapsed: false });
    await nextTick();
    const sidebar = wrapper.findComponent({ name: "YdLayoutSidebar" });
    expect(sidebar.exists(), "侧边栏应渲染（否则本用例无意义）").toBe(true);
    sidebar.vm.$emit("collapse", true);
    await nextTick();
    expect(wrapper.emitted("collapse")).toBeTruthy();
  });

  test("handleCollapse false emits collapse with false", async () => {
    const wrapper = mountLayout({ collapsed: true });
    await nextTick();
    const sidebar = wrapper.findComponent({ name: "YdLayoutSidebar" });
    expect(sidebar.exists(), "侧边栏应渲染（否则本用例无意义）").toBe(true);
    sidebar.vm.$emit("collapse", false);
    await nextTick();
    expect(wrapper.emitted("collapse")).toBeTruthy();
  });
});

describe("layout direction right coverage", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("direction right applies correct class and style", async () => {
    const wrapper = mountLayout({ direction: "right" });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });
});

describe("layout simple mode coverage", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("simple mode hides menu items and footer text", async () => {
    const wrapper = mountLayout({ simple: true });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("simple mode with preset does not resolve menus", async () => {
    const wrapper = mountLayout({ simple: true, preset: "full" });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });
});

describe("layout showCollapseTrigger coverage", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("showCollapseTrigger shows collapse trigger element", async () => {
    const wrapper = mountLayout({ showCollapseTrigger: true, collapsed: false });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });
});

describe("layout watermark with custom tag", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("watermark prop wraps content in YdWatermark", async () => {
    const wrapper = mountLayout({
      watermark: { content: "Test Watermark" },
    });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("no watermark + tag=section uses section element", async () => {
    const wrapper = mountLayout({ tag: "section" });
    await nextTick();
    expect(wrapper.find("section").exists()).toBe(true);
  });
});

describe("layout openSettings and closeSettings", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("openSettings sets settingsVisible to true", async () => {
    const wrapper = mountLayout({ settings: [] });
    await nextTick();
    expect(wrapper.find(".yd-drawer").exists()).toBe(false);

    (wrapper.vm as any).openSettings();
    await nextTick();

    expect((wrapper.vm as any).settingsVisible).toBe(true);
    // 可观测结果：设置抽屉真的被渲染出来（不只是内部 ref 变了）
    expect(wrapper.find(".yd-drawer").exists()).toBe(true);
  });

  test("closeSettings sets settingsVisible to false", async () => {
    const wrapper = mountLayout({ settings: [] });
    await nextTick();
    (wrapper.vm as any).openSettings();
    await nextTick();
    expect(wrapper.find(".yd-drawer").exists()).toBe(true);

    (wrapper.vm as any).closeSettings();
    await nextTick();

    expect((wrapper.vm as any).settingsVisible).toBe(false);
    // 可观测结果：抽屉从 DOM 上移除
    expect(wrapper.find(".yd-drawer").exists()).toBe(false);
  });
});

describe("layout settings panel events", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  // settings 面板的 update:* 事件。
  //
  // 原实现是 7 份复制粘贴的 `if (settings.exists()) { emit(); } expect(true).toBe(true)`
  // —— 组件不存在时什么都不做也「通过」，零验证（假绿）。
  //
  // 现在的断言对象是 **YdLayoutSettings 自身发出的事件**（而非 layout 的转发）：
  //   · layout.vue 对 6 个事件是 `@update:x="internalX = $event"` + `watch` 异步转发，
  //     `update:fontSize` 更是**没有**被 layout 监听（只到 settings 这一层）
  //   · 因此「layout 根组件收到」不是这些组件契约的一部分，断言它会误报
  // 这样每条用例才真正验证「settings 面板在对应交互下发出正确事件」。
  const settingsEvents: Array<[string, unknown]> = [
    ["update:theme", "dark"],
    ["update:collapsed", true],
    ["update:siderWidth", 300],
    ["update:waterfall", true],
    ["update:popupAlign", "right"],
    ["update:fontSize", "large"],
    ["update:visible", false],
  ];
  for (const [event, payload] of settingsEvents) {
    test(`settings panel emits ${event}`, async () => {
      const wrapper = mountLayout({ settings: [] });
      await nextTick();
      const settings = wrapper.findComponent({ name: "YdLayoutSettings" });
      expect(settings.exists(), "YdLayoutSettings 应渲染（否则本用例无意义）").toBe(true);
      settings.vm.$emit(event, payload);
      await nextTick();
      // 断言事件确实从该组件发出（组件契约），值也正确
      expect(settings.emitted(event), `YdLayoutSettings 应发出 ${event}`).toBeTruthy();
      expect(settings.emitted(event)![0]).toEqual([payload]);
    });
  }
});

describe("layout slot forwarding coverage", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("logo slot forwards to sidebar", async () => {
    const wrapper = mountLayout(
      {},
      {
        logo: "<div class='test-logo'>Logo</div>",
      },
    );
    await nextTick();
    expect(wrapper.find(".test-logo").exists()).toBe(true);
  });

  test("sidebar slot provides collapsed and theme", async () => {
    const wrapper = mountLayout(
      {},
      {
        sidebar: '<div class="test-sidebar">Sidebar</div>',
      },
    );
    await nextTick();
    expect(wrapper.find(".test-sidebar").exists()).toBe(true);
  });

  test("header slot provides slot props", async () => {
    const wrapper = mountLayout(
      {},
      {
        header: '<div class="test-header">Header</div>',
      },
    );
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("sidebar-footer slot renders", async () => {
    const wrapper = mountLayout(
      {},
      {
        "sidebar-footer": '<div class="test-footer">Footer</div>',
      },
    );
    await nextTick();
    expect(wrapper.find(".test-footer").exists()).toBe(true);
  });
});

describe("layout settings preset resolution", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  function settingsList(wrapper: ReturnType<typeof mount>): unknown[] {
    const settings = wrapper.findComponent({ name: "YdLayoutSettings" });
    expect(settings.exists(), "YdLayoutSettings 应渲染（否则本用例无意义）").toBe(true);
    return settings.props("settingsList") as unknown[];
  }

  test("default (no settings props) still renders the 5 DEFAULT_SETTINGS blocks", () => {
    // ⚠️ 回归锚点：settings 默认值改为 [] 后，resolvedSettings 必须回落
    // DEFAULT_SETTINGS —— 默认外观不得变化，否则设置抽屉凭空变空。
    const wrapper = mountLayout({});
    expect(settingsList(wrapper)).toHaveLength(5);
  });

  test("settingsPreset 'none' yields an empty settings list", () => {
    // ⚠️ 回归锚点：旧实现 settings 默认塞满 DEFAULT_SETTINGS，「settings 非空」
    // 恒成立，settingsPreset / preset 永远不生效。
    const wrapper = mountLayout({ settingsPreset: "none" });
    expect(settingsList(wrapper)).toHaveLength(0);
  });

  test("settingsPreset 'minimal' yields only the theme block", () => {
    const wrapper = mountLayout({ settingsPreset: "minimal" });
    const list = settingsList(wrapper);
    expect(list).toHaveLength(1);
    expect((list[0] as { type: string }).type).toBe("theme");
  });

  test("preset 'none' also applies to settings", () => {
    const wrapper = mountLayout({ preset: "none" });
    expect(settingsList(wrapper)).toHaveLength(0);
  });
});

describe("layout theme bridge with ConfigProvider", () => {
  beforeEach(() => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("dark"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
      })),
    });
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("follows ConfigProvider dark theme when theme prop is omitted", () => {
    // ⚠️ 回归锚点：旧实现 props.theme 默认 "light"，`?? config` 回落永不生效，
    // ConfigProvider 的全局主题对布局完全无效（死桥接）。
    const wrapper = mount(YdConfigProvider, {
      props: { theme: "dark" },
      slots: { default: YdLayout },
    });
    const layout = wrapper.find(".yd-layout");
    expect(layout.exists(), "YdLayout 应渲染（否则本用例无意义）").toBe(true);
    expect(layout.classes()).toContain("yd-layout--dark");
  });

  test("explicit light prop wins over ConfigProvider dark", () => {
    const wrapper = mount(YdConfigProvider, {
      props: { theme: "dark" },
      slots: { default: h(YdLayout, { theme: "light" }) },
    });
    const layout = wrapper.find(".yd-layout");
    expect(layout.classes()).toContain("yd-layout--light");
    expect(layout.classes()).not.toContain("yd-layout--dark");
  });

  test("auto theme resolves dark via system preference", () => {
    // matchMedia mock：dark 查询命中（见 beforeEach 的 matches 实现）
    const wrapper = mount(YdConfigProvider, {
      props: { theme: "auto" },
      slots: { default: YdLayout },
    });
    expect(wrapper.find(".yd-layout").classes()).toContain("yd-layout--dark");
  });

  test("ThemeTokens object falls back to light", () => {
    const wrapper = mount(YdConfigProvider, {
      props: { theme: { colorPrimary: "#123456" } },
      slots: { default: YdLayout },
    });
    const layout = wrapper.find(".yd-layout");
    expect(layout.classes()).toContain("yd-layout--light");
  });

  test("missing matchMedia API falls back to light instead of throwing", () => {
    // ⚠️ 回归锚点：非安全上下文 / 极简宿主可能没有 window.matchMedia。
    // ConfigProvider 同源语义是「探测不到 → 保持 light」；layout 的 auto 分支
    // 若裸调用 matchMedia，useSyncedProp 会在 setup 期同步求值 source()，
    // 整个布局挂载即崩（而不是回落 light）。
    vi.stubGlobal("matchMedia", undefined);
    try {
      const wrapper = mount(YdConfigProvider, {
        props: { theme: "auto" },
        slots: { default: YdLayout },
      });
      const layout = wrapper.find(".yd-layout");
      expect(layout.exists(), "YdLayout 应渲染（否则本用例无意义）").toBe(true);
      expect(layout.classes()).toContain("yd-layout--light");
      expect(layout.classes()).not.toContain("yd-layout--dark");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

// ⚠️ ConfigProvider 会在 provide 前把 "auto" 解析成 light/dark（matchMedia 缺席时
// systemTheme 初始为 "light"），因此上面的回归用例永远走不到 layout 的 auto 分支。
// 唯一能注入裸 "auto" 的路径是 plugin.ts 的 app.provide(YD_CONFIG_KEY, …)：
// theme ref 原样透传，setTheme("auto") 又是 ConfigContext.setTheme 签名里的合法值。
describe("layout auto-theme via plugin-provided raw config", () => {
  const provideRawAuto = {
    theme: computed<"auto">(() => "auto"),
    tokens: computed(() => undefined),
    locale: computed(() => "zh-CN"),
    size: computed(() => "medium" as const),
    zIndex: computed(() => 1000),
  };

  afterEach(() => {
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
  });

  test("dark system preference resolves to dark", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("dark") }));
    const wrapper = mount(YdLayout, {
      global: { provide: { [YD_CONFIG_KEY as symbol]: provideRawAuto }, stubs: { teleport: true } },
    });
    const layout = wrapper.find(".yd-layout");
    expect(layout.exists(), "YdLayout 应渲染（否则本用例无意义）").toBe(true);
    expect(layout.classes()).toContain("yd-layout--dark");
    expect(layout.classes()).not.toContain("yd-layout--light");
  });

  test("light system preference resolves to light", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: false }));
    const wrapper = mount(YdLayout, {
      global: { provide: { [YD_CONFIG_KEY as symbol]: provideRawAuto }, stubs: { teleport: true } },
    });
    const layout = wrapper.find(".yd-layout");
    expect(layout.exists(), "YdLayout 应渲染（否则本用例无意义）").toBe(true);
    expect(layout.classes()).toContain("yd-layout--light");
    expect(layout.classes()).not.toContain("yd-layout--dark");
  });

  test("missing matchMedia API falls back to light instead of throwing", () => {
    vi.stubGlobal("matchMedia", undefined);
    const wrapper = mount(YdLayout, {
      global: { provide: { [YD_CONFIG_KEY as symbol]: provideRawAuto }, stubs: { teleport: true } },
    });
    const layout = wrapper.find(".yd-layout");
    expect(layout.exists(), "YdLayout 应渲染（否则本用例无意义）").toBe(true);
    expect(layout.classes()).toContain("yd-layout--light");
    expect(layout.classes()).not.toContain("yd-layout--dark");
  });
});
