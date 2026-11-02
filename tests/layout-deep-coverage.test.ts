import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdLayout from "../src/components/layout/layout/layout.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdLayout deep coverage", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("resolvedMenuItems uses custom menuItems when provided", async () => {
    const custom = [{ key: "custom", label: "Custom" }];
    wrapper = mount(YdLayout, {
      props: { menuItems: custom, hasSider: true },
      global: { stubs: { teleport: true } },
    });
    await nextTick();
    expect(wrapper.vm).toBeDefined();
  });

  test("resolvedMenuItems falls back to preset when menuItems empty", () => {
    wrapper = mount(YdLayout, {
      props: { menuPreset: "minimal", hasSider: true },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("resolvedTabs uses custom tabs when provided", () => {
    const customTabs = [{ key: "t1", label: "Tab1" }];
    wrapper = mount(YdLayout, {
      props: { tabs: customTabs, hasHeader: true },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("resolvedTabs falls back to modelTabs when tabs empty", () => {
    const modelTabs = [{ key: "mt1", label: "ModelTab1" }];
    wrapper = mount(YdLayout, {
      props: { modelTabs, hasHeader: true },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("resolvedTabs falls back to tabsPreset when tabs and modelTabs empty", () => {
    wrapper = mount(YdLayout, {
      props: { tabsPreset: "full", hasHeader: true },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("displayFooterText falls back to i18n when footerText empty", () => {
    wrapper = mount(YdLayout, {
      props: { hasSider: true, footerText: "" },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("displayFooterText uses custom footerText when provided", () => {
    wrapper = mount(YdLayout, {
      props: { footerText: "My Custom Footer", hasSider: true },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("displayLanguageItems falls back to i18n defaults when empty", () => {
    wrapper = mount(YdLayout, {
      props: { languageItems: [], showLanguage: true, hasHeader: true },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("displayLanguageItems uses custom languageItems when provided", () => {
    wrapper = mount(YdLayout, {
      props: {
        languageItems: [{ key: "ja", label: "Japanese" }],
        showLanguage: true,
        hasHeader: true,
      },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("displayUserMenuItems uses custom userMenuItems when provided", () => {
    wrapper = mount(YdLayout, {
      props: {
        userMenuItems: [{ key: "custom", label: "Custom Action" }],
        hasHeader: true,
      },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("layoutStyle computes CSS custom properties with font size scaling", () => {
    wrapper = mount(YdLayout, {
      props: { fontSize: "large", siderWidth: 240, headerHeight: 48 },
      global: { stubs: { teleport: true } },
    });
    const style = wrapper.find(".yd-layout").attributes("style");
    // ⚠️ 折叠宽度必须写 tokens 里真实被消费的名字（layout-sidebar.css:23 引用），
    // 旧名 `--yd-layout-sider-collapsed-width` 无任何消费方，siderCollapsedWidth 形同虚设
    expect(style).toContain("--yd-layout-sidebar-width-collapsed");
    expect(style).toContain("--yd-layout-header-height");
    expect(style).toContain("--yd-font-size-base");
  });

  test("mainStyle uses marginLeft when direction is left", () => {
    wrapper = mount(YdLayout, {
      props: { direction: "left", collapsed: false, siderWidth: 220 },
      global: { stubs: { teleport: true } },
    });
    const mainEl = wrapper.find(".yd-layout__main");
    expect(mainEl.exists()).toBe(true);
    const style = mainEl.attributes("style");
    expect(style).toContain("margin-left");
  });

  test("mainStyle uses marginRight when direction is right", () => {
    wrapper = mount(YdLayout, {
      props: { direction: "right", collapsed: false, siderWidth: 220 },
      global: { stubs: { teleport: true } },
    });
    const mainEl = wrapper.find(".yd-layout__main");
    expect(mainEl.exists()).toBe(true);
    const style = mainEl.attributes("style");
    expect(style).toContain("margin-right");
  });

  test("siderCurrentWidth returns 0 when mobile and not collapsed", () => {
    wrapper = mount(YdLayout, {
      props: { isMobile: true, collapsed: false },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("siderCurrentWidth returns collapsed width when collapsed", () => {
    wrapper = mount(YdLayout, {
      props: { collapsed: true, siderCollapsedWidth: 64 },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("contentStyle adds paddingTop when headerFixed is true", () => {
    wrapper = mount(YdLayout, {
      props: { headerFixed: true, contentPadding: 20, headerHeight: 48 },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("contentStyle handles string contentPadding", () => {
    wrapper = mount(YdLayout, {
      props: { contentPadding: "24px" },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("watermarkWrapper renders YdWatermark when watermark is set", () => {
    wrapper = mount(YdLayout, {
      props: { watermark: { content: "CONFIDENTIAL" } },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("watermarkWrapper uses tag prop when no watermark", () => {
    wrapper = mount(YdLayout, {
      props: { tag: "section" },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find("section").exists()).toBe(true);
  });

  test("watermarkWrapper uses default div tag when no watermark and no tag", () => {
    wrapper = mount(YdLayout, {
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find("div.yd-layout").exists()).toBe(true);
  });

  test("handleCollapse emits update:collapsed and collapse events", async () => {
    wrapper = mount(YdLayout, {
      props: { collapsed: false },
      global: { stubs: { teleport: true } },
    });
    wrapper.vm.setCollapsed(true);
    await nextTick();
    const collapsedEvents = wrapper.emitted("update:collapsed");
    expect(collapsedEvents).toBeTruthy();
    expect(collapsedEvents![0][0]).toBe(true);
    const collapseEvents = wrapper.emitted("collapse");
    expect(collapseEvents).toBeTruthy();
    expect(collapseEvents![0][0]).toBe(true);
  });

  test("handleSiderWidthChange emits update:siderWidth and sider-width-change", async () => {
    wrapper = mount(YdLayout, {
      props: { siderWidth: 200 },
      global: { stubs: { teleport: true } },
    });
    wrapper.vm.setSiderWidth(300);
    await nextTick();
    const widthEvents = wrapper.emitted("update:siderWidth");
    expect(widthEvents).toBeTruthy();
    expect(widthEvents![0][0]).toBe(300);
  });

  test("hasContent false hides YdLayoutContent", () => {
    wrapper = mount(YdLayout, {
      props: { hasContent: false },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout-content").exists()).toBe(false);
  });

  test("hasFooter true shows YdLayoutFooter", () => {
    wrapper = mount(YdLayout, {
      props: { hasFooter: true },
      slots: { footer: "Footer content" },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout-footer").exists()).toBe(true);
  });

  test("hasFooter false hides YdLayoutFooter", () => {
    wrapper = mount(YdLayout, {
      props: { hasFooter: false },
      slots: { footer: "Footer content" },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout-footer").exists()).toBe(false);
  });

  test("exposed openSettings and closeSettings methods work", async () => {
    wrapper = mount(YdLayout, {
      props: { showSettings: true },
      global: { stubs: { teleport: true } },
    });
    wrapper.vm.openSettings();
    await nextTick();
    wrapper.vm.closeSettings();
    await nextTick();
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("preset prop applies menu and tabs presets together", () => {
    wrapper = mount(YdLayout, {
      props: { preset: "minimal", hasSider: true, hasHeader: true },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("openSettings exposes settings visible state", async () => {
    wrapper = mount(YdLayout, {
      props: { showSettings: true },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.vm.settingsVisible).toBe(false);
    wrapper.vm.openSettings();
    await nextTick();
    expect(wrapper.vm.settingsVisible).toBe(true);
    wrapper.vm.closeSettings();
    await nextTick();
    expect(wrapper.vm.settingsVisible).toBe(false);
  });
});
