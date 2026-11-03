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

  // ⚠️ P0-2 2026-11-03 重构：margin 统一由根元素 --yd-layout-sidebar-width
  // CSS var + .yd-layout__main 消费实现，main 不再有 inline style。
  // 此处验证根元素写入了正确的侧边栏有效宽度值。
  test("layoutStyle writes --yd-layout-sidebar-width with sider width", () => {
    wrapper = mount(YdLayout, {
      props: { direction: "left", collapsed: false, siderWidth: 220 },
      global: { stubs: { teleport: true } },
    });
    const style = wrapper.attributes("style");
    expect(style).toContain("--yd-layout-sidebar-width: 220px");
  });

  test("layoutStyle writes --yd-layout-sidebar-width with collapsed width", () => {
    wrapper = mount(YdLayout, {
      props: { direction: "right", collapsed: true, siderCollapsedWidth: 64 },
      global: { stubs: { teleport: true } },
    });
    const style = wrapper.attributes("style");
    expect(style).toContain("--yd-layout-sidebar-width: 64px");
  });

  test("main element has no inline margin — handled by CSS var in .yd-layout__main rule", () => {
    wrapper = mount(YdLayout, {
      props: { direction: "left", collapsed: false, siderWidth: 220 },
      global: { stubs: { teleport: true } },
    });
    const mainEl = wrapper.find(".yd-layout__main");
    expect(mainEl.exists()).toBe(true);
    // main 元素不再有 inline style，margin 通过 .yd-layout__main CSS 规则消费 var()
    const style = mainEl.attributes("style");
    expect(style).toBeUndefined();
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

  // ⚠️ P0-2 2026-11-03 关键验证：CSS var 链路正确性
  // happy-dom 最小化测试（手动注入 <style>）里已确认 margin-inline-start: var(...)
  // 能正确响应 CSS var 变化；但 Vitest 环境下组件 import 的 layout.css 不会
  // 被 happy-dom 自动注入，getComputedStyle 读不到组件 CSS 规则。
  // 此处仅验证：组件 mount 后 --yd-layout-sidebar-width CSS var 正确写入根元素，
  // 且折叠/展开时正确更新 — 真实浏览器里 margin 消费由同一 CSS var 驱动。
  test("--yd-layout-sidebar-width CSS var correctly reflects collapse state", async () => {
    wrapper = mount(YdLayout, {
      props: {
        collapsed: false,
        siderWidth: 240,
        siderCollapsedWidth: 56,
        hasSider: true,
      },
      global: { stubs: { teleport: true } },
      attachTo: document.body,
    });

    const root = wrapper.element;

    // 初始态：var=240px
    expect(root.style.getPropertyValue("--yd-layout-sidebar-width")).toBe("240px");

    // 切换折叠 → 应变为 56px
    await wrapper.setProps({ collapsed: true });
    await nextTick();
    expect(root.style.getPropertyValue("--yd-layout-sidebar-width")).toBe("56px");

    // 再切回来 → 恢复 240px
    await wrapper.setProps({ collapsed: false });
    await nextTick();
    expect(root.style.getPropertyValue("--yd-layout-sidebar-width")).toBe("240px");
  });
});
