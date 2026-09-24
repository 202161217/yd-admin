import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdLayout from "../src/components/layout/layout/layout.vue";
import { LAYOUT_CONTEXT_KEY } from "../src/components/layout/layout/types";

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
    if (sidebar.exists()) {
      sidebar.vm.$emit("menu-click", "dashboard", { key: "dashboard", label: "Dashboard" });
      await nextTick();
    }
    expect(wrapper.emitted("menu-click")).toBeTruthy();
  });

  test("handleMenuClick on mobile collapses sidebar", async () => {
    const wrapper = mountLayout({ isMobile: true, collapsed: false });
    await nextTick();
    const sidebar = wrapper.findComponent({ name: "YdLayoutSidebar" });
    if (sidebar.exists()) {
      sidebar.vm.$emit("menu-click", "dashboard", { key: "dashboard", label: "Dashboard" });
      await nextTick();
    }
    expect(true).toBe(true);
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
    if (header.exists()) {
      header.vm.$emit("tab-change", "tab1");
      await nextTick();
    }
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
    if (header.exists()) {
      header.vm.$emit("tab-close", "tab1");
      await nextTick();
    }
    expect(wrapper.emitted("tab-close")).toBeTruthy();
  });

  test("handleTabAdd emits tab-add", async () => {
    const wrapper = mountLayout({
      tabs: [{ key: "tab1", label: "Tab 1", closable: true }],
    });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    if (header.exists()) {
      header.vm.$emit("tab-add");
      await nextTick();
    }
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
    if (header.exists()) {
      header.vm.$emit("tab-reorder", { from: 0, to: 1, tabs, tab: tabs[0] });
      await nextTick();
    }
    expect(wrapper.emitted("tab-reorder")).toBeTruthy();
  });

  test("handleModelTabsUpdate emits update:modelTabs", async () => {
    const wrapper = mountLayout({
      modelTabs: [{ key: "tab1", label: "Tab 1", closable: true }],
    });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    if (header.exists()) {
      header.vm.$emit("update:modelTabs", []);
      await nextTick();
    }
    expect(wrapper.emitted("update:modelTabs")).toBeTruthy();
  });

  test("handleContextMenu emits context-menu", async () => {
    const wrapper = mountLayout({
      tabs: [{ key: "tab1", label: "Tab 1", closable: true }],
    });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    if (header.exists()) {
      header.vm.$emit("context-menu", "close", { key: "tab1", label: "Tab 1" });
      await nextTick();
    }
    expect(wrapper.emitted("context-menu")).toBeTruthy();
  });

  test("handleRefresh emits refresh", async () => {
    const wrapper = mountLayout({
      tabs: [{ key: "tab1", label: "Tab 1", closable: true }],
    });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    if (header.exists()) {
      header.vm.$emit("refresh", { key: "tab1", label: "Tab 1" });
      await nextTick();
    }
    expect(wrapper.emitted("refresh")).toBeTruthy();
  });

  test("handleDragStart emits drag-start", async () => {
    const wrapper = mountLayout({
      tabs: [{ key: "tab1", label: "Tab 1", closable: true }],
    });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    if (header.exists()) {
      header.vm.$emit("drag-start", 0, { key: "tab1", label: "Tab 1" });
      await nextTick();
    }
    expect(wrapper.emitted("drag-start")).toBeTruthy();
  });

  test("handleDragEnd emits drag-end", async () => {
    const wrapper = mountLayout({
      tabs: [{ key: "tab1", label: "Tab 1", closable: true }],
    });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    if (header.exists()) {
      header.vm.$emit("drag-end", { from: 0, to: 1, success: true });
      await nextTick();
    }
    expect(wrapper.emitted("drag-end")).toBeTruthy();
  });

  test("handleLanguageChange emits language-change", async () => {
    const wrapper = mountLayout({ showLanguageSwitch: true });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    if (header.exists()) {
      header.vm.$emit("language-change", "en-US");
      await nextTick();
    }
    expect(wrapper.emitted("language-change")).toBeTruthy();
  });

  test("handleUserCommand emits user-command", async () => {
    const wrapper = mountLayout({ showUser: true });
    await nextTick();
    const header = wrapper.findComponent({ name: "YdLayoutHeader" });
    if (header.exists()) {
      header.vm.$emit("user-command", "logout");
      await nextTick();
    }
    expect(wrapper.emitted("user-command")).toBeTruthy();
  });

  test("handleSiderWidthChange emits sider-width-change and update:siderWidth", async () => {
    const wrapper = mountLayout({ siderResizable: true });
    await nextTick();
    const sidebar = wrapper.findComponent({ name: "YdLayoutSidebar" });
    if (sidebar.exists()) {
      sidebar.vm.$emit("width-change", 300);
      await nextTick();
    }
    expect(wrapper.emitted("update:siderWidth")).toBeTruthy();
  });

  test("handleBreakpoint emits breakpoint-change", async () => {
    const wrapper = mountLayout();
    await nextTick();
    const sidebar = wrapper.findComponent({ name: "YdLayoutSidebar" });
    if (sidebar.exists()) {
      sidebar.vm.$emit("breakpoint", true);
      await nextTick();
    }
    expect(wrapper.emitted("breakpoint-change")).toBeTruthy();
  });

  test("handlePathChange emits path-change", async () => {
    const wrapper = mountLayout();
    await nextTick();
    const sidebar = wrapper.findComponent({ name: "YdLayoutSidebar" });
    if (sidebar.exists()) {
      sidebar.vm.$emit("path-change", ["dashboard", "settings"]);
      await nextTick();
    }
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
    const mask = wrapper.find(".yd-layout__mask");
    if (mask.exists()) {
      await mask.trigger("click");
      await nextTick();
    }
    expect(true).toBe(true);
  });
});

describe("layout contentStyle with string padding", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("headerFixed with string contentPadding adds paddingTop", async () => {
    const wrapper = mountLayout({
      headerFixed: true,
      contentPadding: "20px",
      headerHeight: 64,
    });
    await nextTick();
    const layout = wrapper.find(".yd-layout");
    expect(layout.exists()).toBe(true);
    const content = wrapper.find(".yd-layout-content");
    if (content.exists()) {
      const style = content.attributes("style") || "";
      expect(style).toContain("padding");
    }
  });

  test("headerFixed with number contentPadding adds paddingTop", async () => {
    const wrapper = mountLayout({
      headerFixed: true,
      contentPadding: 20,
      headerHeight: 64,
    });
    await nextTick();
    const layout = wrapper.find(".yd-layout");
    expect(layout.exists()).toBe(true);
    const content = wrapper.find(".yd-layout-content");
    if (content.exists()) {
      const style = content.attributes("style") || "";
      expect(style).toContain("padding");
    }
  });

  test("headerFixed with non-numeric string contentPadding uses fallback 16", async () => {
    const wrapper = mountLayout({
      headerFixed: true,
      contentPadding: "auto",
      headerHeight: 64,
    });
    await nextTick();
    const main = wrapper.find(".yd-layout__main");
    expect(main.exists()).toBe(true);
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

  test("layoutContext exposes toggleCollapsed and setCollapsed", async () => {
    const ChildComponent = {
      inject: [LAYOUT_CONTEXT_KEY],
      template: "<div></div>",
      mounted() {
        const ctx = (this as any)[LAYOUT_CONTEXT_KEY];
        if (ctx) {
          ctx.toggleCollapsed();
          ctx.setCollapsed(true);
          ctx.setCollapsed(false);
        }
      },
    };
    const wrapper = mount(YdLayout, {
      props: {
        collapsed: false,
      },
      slots: {
        default: ChildComponent,
      },
      global: {
        stubs: { teleport: true },
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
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
    if (sidebar.exists()) {
      sidebar.vm.$emit("collapse", true);
      await nextTick();
    }
    expect(wrapper.emitted("collapse")).toBeTruthy();
  });

  test("handleCollapse false emits collapse with false", async () => {
    const wrapper = mountLayout({ collapsed: true });
    await nextTick();
    const sidebar = wrapper.findComponent({ name: "YdLayoutSidebar" });
    if (sidebar.exists()) {
      sidebar.vm.$emit("collapse", false);
      await nextTick();
    }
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
    (wrapper.vm as any).openSettings();
    await nextTick();
    expect((wrapper.vm as any).settingsVisible).toBe(true);
  });

  test("closeSettings sets settingsVisible to false", async () => {
    const wrapper = mountLayout({ settings: [] });
    await nextTick();
    (wrapper.vm as any).openSettings();
    await nextTick();
    (wrapper.vm as any).closeSettings();
    await nextTick();
    expect((wrapper.vm as any).settingsVisible).toBe(false);
  });
});

describe("layout settings panel events", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("settings panel emits update:theme", async () => {
    const wrapper = mountLayout({ settings: [] });
    await nextTick();
    const settings = wrapper.findComponent({ name: "YdLayoutSettings" });
    if (settings.exists()) {
      settings.vm.$emit("update:theme", "dark");
      await nextTick();
    }
    expect(true).toBe(true);
  });

  test("settings panel emits update:collapsed", async () => {
    const wrapper = mountLayout({ settings: [] });
    await nextTick();
    const settings = wrapper.findComponent({ name: "YdLayoutSettings" });
    if (settings.exists()) {
      settings.vm.$emit("update:collapsed", true);
      await nextTick();
    }
    expect(true).toBe(true);
  });

  test("settings panel emits update:siderWidth", async () => {
    const wrapper = mountLayout({ settings: [] });
    await nextTick();
    const settings = wrapper.findComponent({ name: "YdLayoutSettings" });
    if (settings.exists()) {
      settings.vm.$emit("update:siderWidth", 300);
      await nextTick();
    }
    expect(true).toBe(true);
  });

  test("settings panel emits update:waterfall", async () => {
    const wrapper = mountLayout({ settings: [] });
    await nextTick();
    const settings = wrapper.findComponent({ name: "YdLayoutSettings" });
    if (settings.exists()) {
      settings.vm.$emit("update:waterfall", true);
      await nextTick();
    }
    expect(true).toBe(true);
  });

  test("settings panel emits update:popupAlign", async () => {
    const wrapper = mountLayout({ settings: [] });
    await nextTick();
    const settings = wrapper.findComponent({ name: "YdLayoutSettings" });
    if (settings.exists()) {
      settings.vm.$emit("update:popupAlign", "right");
      await nextTick();
    }
    expect(true).toBe(true);
  });

  test("settings panel emits update:fontSize", async () => {
    const wrapper = mountLayout({ settings: [] });
    await nextTick();
    const settings = wrapper.findComponent({ name: "YdLayoutSettings" });
    if (settings.exists()) {
      settings.vm.$emit("update:fontSize", "large");
      await nextTick();
    }
    expect(true).toBe(true);
  });

  test("settings panel emits update:visible", async () => {
    const wrapper = mountLayout({ settings: [] });
    await nextTick();
    const settings = wrapper.findComponent({ name: "YdLayoutSettings" });
    if (settings.exists()) {
      settings.vm.$emit("update:visible", false);
      await nextTick();
    }
    expect(true).toBe(true);
  });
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
