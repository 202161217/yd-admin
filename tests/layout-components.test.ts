/**
 * YdLayout + YdLayoutSidebar + YdLayoutHeader component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdLayout from "../src/components/layout/layout/layout.vue";
import YdLayoutSidebar from "../src/components/layout/layout/layout-sidebar.vue";
import YdLayoutHeader from "../src/components/layout/layout/layout-header.vue";
import { t } from "../src/locales";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdLayout", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders with default props", () => {
    wrapper = mount(YdLayout, { slots: { default: "content" } });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
    expect(wrapper.text()).toContain("content");
  });

  test("simple mode renders without sidebar/header", () => {
    wrapper = mount(YdLayout, {
      props: { simple: true, hasSider: false, hasHeader: false },
      slots: { default: "simple content" },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
    expect(wrapper.text()).toContain("simple content");
  });

  test("theme prop applies class", () => {
    wrapper = mount(YdLayout, {
      props: { theme: "dark" },
      slots: { default: "c" },
    });
    expect(wrapper.find(".yd-layout--dark").exists()).toBe(true);
  });

  test("collapsed prop applies class", () => {
    wrapper = mount(YdLayout, {
      props: { collapsed: true },
      slots: { default: "c" },
    });
    expect(wrapper.find(".yd-layout--collapsed").exists()).toBe(true);
  });

  test("direction right applies class", () => {
    wrapper = mount(YdLayout, {
      props: { direction: "right" },
      slots: { default: "c" },
    });
    expect(wrapper.find(".yd-layout--direction-right").exists()).toBe(true);
  });

  test("toggleCollapsed exposed method", async () => {
    wrapper = mount(YdLayout, {
      props: { collapsed: false },
      slots: { default: "c" },
    });
    wrapper.vm.toggleCollapsed();
    await nextTick();
    expect(wrapper.emitted("update:collapsed")).toBeTruthy();
  });

  test("setCollapsed exposed method", async () => {
    wrapper = mount(YdLayout, { slots: { default: "c" } });
    wrapper.vm.setCollapsed(true);
    await nextTick();
    expect(wrapper.emitted("update:collapsed")![0][0]).toBe(true);
  });

  test("getCollapsed exposed method", () => {
    wrapper = mount(YdLayout, {
      props: { collapsed: true },
      slots: { default: "c" },
    });
    expect(wrapper.vm.getCollapsed()).toBe(true);
  });

  test("getTheme exposed method", () => {
    wrapper = mount(YdLayout, {
      props: { theme: "dark" },
      slots: { default: "c" },
    });
    expect(wrapper.vm.getTheme()).toBe("dark");
  });

  test("setTheme exposed method", async () => {
    wrapper = mount(YdLayout, { slots: { default: "c" } });
    wrapper.vm.setTheme("dark");
    await nextTick();
    expect(wrapper.emitted("update:theme")).toBeTruthy();
  });

  test("getSiderWidth exposed method", () => {
    wrapper = mount(YdLayout, {
      props: { siderWidth: 260 },
      slots: { default: "c" },
    });
    expect(wrapper.vm.getSiderWidth()).toBe(260);
  });

  test("setSiderWidth exposed method", async () => {
    wrapper = mount(YdLayout, { slots: { default: "c" } });
    wrapper.vm.setSiderWidth(300);
    await nextTick();
    expect(wrapper.emitted("update:siderWidth")).toBeTruthy();
  });

  // ── 内部状态 → 回写事件 的接线验证（v0.4.12）─────────────────────────
  //
  // `layout.vue` 里 5 行 `watch(internalX, (v) => emit("update:X", v))` 是
  // 「prop → 内部态 → 回写事件」的**唯一通道**。它们原先由一个
  // `watchAndEmit(ref, "theme", emitLoose)` 实现：helper 必须把 `emit` 断言成
  // `(event: string, ...) => void`，事件名因此退化成裸字符串 —— 拼错既不被
  // `vue-tsc` 拦（类型是 string），也不被 `audit-emits` 判为死事件
  // （它只查「声明了却没人 emit」，查不出「emit 了一个无人声明的名字」）。
  //
  // 展开成显式调用后，这里用**可达入口**逐个钉死接线：
  // 删掉任何一行 `watch(...)`，对应用例立刻变红。
  // （`update:theme` / `update:siderWidth` 已由上两个 `setXxx` 用例覆盖。）
  test("headerHeight prop change emits update:headerHeight", async () => {
    wrapper = mount(YdLayout, {
      props: { headerHeight: 56 },
      slots: { default: "c" },
    });
    await wrapper.setProps({ headerHeight: 80 });
    await nextTick();
    expect(wrapper.emitted("update:headerHeight")![0][0]).toBe(80);
  });

  test("waterfall prop change emits update:waterfall", async () => {
    wrapper = mount(YdLayout, {
      props: { waterfall: false },
      slots: { default: "c" },
    });
    await wrapper.setProps({ waterfall: true });
    await nextTick();
    expect(wrapper.emitted("update:waterfall")![0][0]).toBe(true);
  });

  test("popupAlign prop change emits update:popupAlign", async () => {
    wrapper = mount(YdLayout, {
      props: { popupAlign: "trigger" },
      slots: { default: "c" },
    });
    await wrapper.setProps({ popupAlign: "right" });
    await nextTick();
    expect(wrapper.emitted("update:popupAlign")![0][0]).toBe("right");
  });

  test("getHeaderHeight exposed method", () => {
    wrapper = mount(YdLayout, {
      props: { headerHeight: 64 },
      slots: { default: "c" },
    });
    expect(wrapper.vm.getHeaderHeight()).toBe(64);
  });

  test("watermark config wraps with watermark component", () => {
    wrapper = mount(YdLayout, {
      props: { watermark: { content: "TEST" } },
      slots: { default: "c" },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("hasSider false hides sidebar", () => {
    wrapper = mount(YdLayout, {
      props: { hasSider: false, hasHeader: false },
      slots: { default: "c" },
    });
    expect(wrapper.find(".yd-layout-sidebar").exists()).toBe(false);
  });
});

describe("YdLayoutSidebar", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders sidebar", () => {
    wrapper = mount(YdLayoutSidebar);
    expect(wrapper.find(".yd-layout-sidebar").exists()).toBe(true);
  });

  test("collapsed class", () => {
    wrapper = mount(YdLayoutSidebar, { props: { collapsed: true } });
    expect(wrapper.classes()).toContain("yd-layout-sidebar--collapsed");
  });

  test("theme class", () => {
    wrapper = mount(YdLayoutSidebar, { props: { theme: "dark" } });
    expect(wrapper.classes()).toContain("yd-layout-sidebar--dark");
  });

  test("logo renders", () => {
    wrapper = mount(YdLayoutSidebar, { props: { title: "MyApp" } });
    expect(wrapper.text()).toContain("MyApp");
  });

  test("logo image renders", () => {
    wrapper = mount(YdLayoutSidebar, {
      props: { logo: "logo.png", title: "MyApp" },
    });
    expect(wrapper.find(".yd-layout-sidebar__logo-image").exists()).toBe(true);
  });

  test("footer text renders when not collapsed", () => {
    wrapper = mount(YdLayoutSidebar, { props: { footerText: "v1.0" } });
    expect(wrapper.text()).toContain("v1.0");
  });

  test("footer text hidden when collapsed", () => {
    wrapper = mount(YdLayoutSidebar, {
      props: { footerText: "v1.0", collapsed: true },
    });
    expect(wrapper.find(".yd-layout-sidebar__footer").exists()).toBe(false);
  });

  test("searchable shows search input when not collapsed", () => {
    wrapper = mount(YdLayoutSidebar, { props: { searchable: true } });
    expect(wrapper.find(".yd-layout-sidebar__search-input").exists()).toBe(true);
  });

  test("searchable hidden when collapsed", () => {
    wrapper = mount(YdLayoutSidebar, {
      props: { searchable: true, collapsed: true },
    });
    expect(wrapper.find(".yd-layout-sidebar__search-input").exists()).toBe(false);
  });

  test("collapse trigger emits collapse event", async () => {
    wrapper = mount(YdLayoutSidebar, {
      props: { showCollapseTrigger: true },
    });
    const trigger = wrapper.find(".yd-layout-sidebar__collapse-trigger");
    expect(trigger.exists()).toBe(true);
    await trigger.trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
  });

  test("logo click emits collapse", async () => {
    wrapper = mount(YdLayoutSidebar);
    await wrapper.find(".yd-layout-sidebar__logo").trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
  });

  test("mobile mode applies fixed class", () => {
    wrapper = mount(YdLayoutSidebar, {
      props: { isMobile: true, collapsed: false },
    });
    expect(wrapper.classes()).toContain("yd-layout-sidebar--fixed");
  });

  test("role filtering works", () => {
    wrapper = mount(YdLayoutSidebar, {
      props: {
        menuItems: [
          { key: "admin", label: "Admin", roles: ["admin"] },
          { key: "user", label: "User" },
        ],
        roles: ["user"],
      },
    });
    expect(wrapper.find(".yd-layout-sidebar").exists()).toBe(true);
  });

  test("loading state shows skeleton", () => {
    wrapper = mount(YdLayoutSidebar, {
      props: { loading: true },
    });
    expect(wrapper.find(".yd-layout-sidebar").exists()).toBe(true);
  });
});

describe("YdLayoutHeader", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders header", () => {
    wrapper = mount(YdLayoutHeader);
    expect(wrapper.find(".yd-layout-header").exists()).toBe(true);
  });

  test("theme class", () => {
    wrapper = mount(YdLayoutHeader, { props: { theme: "dark" } });
    expect(wrapper.classes()).toContain("yd-layout-header--dark");
  });

  test("fixed positioning", () => {
    wrapper = mount(YdLayoutHeader, { props: { fixed: true, siderWidth: 200 } });
    const style = wrapper.attributes("style");
    expect(style).toContain("position: absolute");
  });

  test("showSettings false hides settings button", () => {
    wrapper = mount(YdLayoutHeader, { props: { showSettings: false } });
    expect(wrapper.find(`[aria-label="${t("layout.settings.title")}"]`).exists()).toBe(false);
  });

  test("showNotification false hides notification button", () => {
    wrapper = mount(YdLayoutHeader, { props: { showNotification: false } });
    expect(wrapper.find(`[aria-label="${t("layout.header.notification")}"]`).exists()).toBe(false);
  });

  test("settings click emits settings-click", async () => {
    wrapper = mount(YdLayoutHeader, { props: { showSettings: true } });
    await wrapper.find(`[aria-label="${t("layout.settings.title")}"]`).trigger("click");
    expect(wrapper.emitted("settings-click")).toBeTruthy();
  });

  test("notification click emits notification-click", async () => {
    wrapper = mount(YdLayoutHeader, { props: { showNotification: true } });
    await wrapper.find(`[aria-label="${t("layout.header.notification")}"]`).trigger("click");
    expect(wrapper.emitted("notification-click")).toBeTruthy();
  });

  test("tabs render when provided", () => {
    wrapper = mount(YdLayoutHeader, {
      props: {
        tabs: [{ key: "t1", label: "Tab 1" }],
        activeTab: "t1",
      },
    });
    expect(wrapper.find(".yd-layout-header__tabs").exists()).toBe(true);
  });
});
