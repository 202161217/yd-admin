import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, ref, computed } from "vue";
import YdLayoutHeader from "../src/components/layout/layout/layout-header.vue";
import { useBreakpoint } from "../src/composables/use-breakpoint";

vi.mock("../src/composables/use-breakpoint", () => ({
  useBreakpoint: vi.fn(),
}));

vi.mock("../src/locales", () => ({
  t: (key: string) => key,
  getCurrentLocale: () => "zh-CN",
  eagerMessages: { "zh-CN": {} },
  resolveNestedKey: (obj: Record<string, unknown>, key: string) => obj[key],
  isI18nAvailable: () => false,
  tc: (key: string) => key,
}));

afterEach(() => {
  document.body.innerHTML = "";
});

function createWrapper(props = {}, mobile = false) {
  const w = ref(mobile ? 375 : 1920);
  vi.mocked(useBreakpoint).mockReturnValue({
    width: w,
    current: computed(() => (mobile ? ("xs" as const) : ("xxl" as const))),
    isMobile: computed(() => w.value < 768),
    isMobileOrTablet: computed(() => w.value < 992),
  });

  return mount(YdLayoutHeader, {
    props,
    global: {
      stubs: {
        teleport: true,
        YdTabs: {
          name: "YdTabs",
          template: "<div class='yd-tabs-stub'><slot /></div>",
          props: ["modelValue", "items", "editable", "type", "noContent", "theme", "modelTabs"],
        },
        YdDropdown: {
          name: "YdDropdown",
          template: "<div class='yd-dropdown-stub'><slot /></div>",
          props: ["items", "placement", "trigger"],
        },
        YdBadge: {
          name: "YdBadge",
          template:
            "<span class='yd-badge-stub' :class='{ \"yd-badge--dot\": dot }'><slot /></span>",
          props: ["value", "max", "show", "dot"],
        },
        YdAvatar: {
          name: "YdAvatar",
          template: "<div class='yd-avatar-stub'><slot /></div>",
          props: ["src", "text", "size"],
        },
        YdIcon: {
          name: "YdIcon",
          template: "<span class='yd-icon-stub' />",
          props: ["name", "size"],
        },
      },
    },
  });
}

describe("YdLayoutHeader deep coverage", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("mobile toggle button emits toggle-sider on click", async () => {
    wrapper = createWrapper({}, true);
    const toggle = wrapper.find("[aria-label='layout.header.toggleMenu']");
    expect(toggle.exists()).toBe(true);
    await toggle.trigger("click");
    expect(wrapper.emitted("toggle-sider")).toHaveLength(1);
  });

  test("mobile toggle button emits toggle-sider on enter keydown", async () => {
    wrapper = createWrapper({}, true);
    const toggle = wrapper.find("[aria-label='layout.header.toggleMenu']");
    await toggle.trigger("keydown.enter");
    expect(wrapper.emitted("toggle-sider")).toHaveLength(1);
  });

  test("mobile toggle button emits toggle-sider on space keydown", async () => {
    wrapper = createWrapper({}, true);
    const toggle = wrapper.find("[aria-label='layout.header.toggleMenu']");
    await toggle.trigger("keydown.space");
    expect(wrapper.emitted("toggle-sider")).toHaveLength(1);
  });

  test("handleTabChange emits tab-change with key", async () => {
    wrapper = createWrapper({
      tabs: [
        { key: "t1", label: "Tab 1" },
        { key: "t2", label: "Tab 2" },
      ],
      activeTab: "t1",
    });
    wrapper.vm.handleTabChange("t2");
    await nextTick();
    expect(wrapper.emitted("tab-change")![0][0]).toBe("t2");
  });

  test("handleTabEdit remove emits tab-close with key", async () => {
    wrapper = createWrapper();
    wrapper.vm.handleTabEdit("remove", { key: "t1" });
    await nextTick();
    expect(wrapper.emitted("tab-close")![0][0]).toBe("t1");
  });

  test("handleTabEdit add emits tab-add", async () => {
    wrapper = createWrapper();
    wrapper.vm.handleTabEdit("add");
    await nextTick();
    expect(wrapper.emitted("tab-add")).toHaveLength(1);
  });

  test("handleTabReorder emits tab-reorder with payload", async () => {
    wrapper = createWrapper();
    const payload = { from: 0, to: 1, tabs: [], tab: { key: "a", label: "A" } };
    wrapper.vm.handleTabReorder(payload);
    await nextTick();
    expect(wrapper.emitted("tab-reorder")![0][0]).toEqual(payload);
  });

  test("handleDragStart emits drag-start with index and item", async () => {
    wrapper = createWrapper();
    const item = { key: "x", label: "X" };
    wrapper.vm.handleDragStart(2, item);
    await nextTick();
    expect(wrapper.emitted("drag-start")![0][0]).toBe(2);
    expect(wrapper.emitted("drag-start")![0][1]).toEqual(item);
  });

  test("handleDragEnd emits drag-end with payload", async () => {
    wrapper = createWrapper();
    const payload = { from: 0, to: 2, success: true };
    wrapper.vm.handleDragEnd(payload);
    await nextTick();
    expect(wrapper.emitted("drag-end")![0][0]).toEqual(payload);
  });

  test("handleModelTabsUpdate emits update:modelTabs", async () => {
    wrapper = createWrapper();
    const tabs = [
      { key: "a", label: "A" },
      { key: "b", label: "B" },
    ];
    wrapper.vm.handleModelTabsUpdate(tabs);
    await nextTick();
    expect(wrapper.emitted("update:modelTabs")).toHaveLength(1);
    const emitted = wrapper.emitted("update:modelTabs")![0][0] as Array<{
      key: string;
      label: string;
    }>;
    expect(emitted).toHaveLength(2);
    expect(emitted[0].key).toBe("a");
  });

  test("handleModelTabsUpdate preserves non-whitelisted TabItem fields", async () => {
    // ⚠️ 回传必须原样透传：path / closable / reload / contextMenu 是 TabItem 的
    // 消费者字段，按字段白名单重建会让一次拖拽重排把它们全部剥掉。
    wrapper = createWrapper();
    const tabs = [
      {
        key: "a",
        label: "A",
        path: "/a",
        closable: false,
        reload: true,
        contextMenu: ["refresh" as const, "close" as const],
      },
    ];
    wrapper.vm.handleModelTabsUpdate(tabs);
    await nextTick();
    const emitted = wrapper.emitted("update:modelTabs")![0][0] as Array<Record<string, unknown>>;
    expect(emitted[0]).toEqual(tabs[0]);
    expect(emitted[0]).not.toBe(tabs[0]); // 浅拷贝，不与内部数组共享引用
  });

  test("handleContextMenu emits context-menu with action and item", async () => {
    wrapper = createWrapper();
    const item = { key: "t1", label: "Tab 1" };
    wrapper.vm.handleContextMenu("refresh", item);
    await nextTick();
    expect(wrapper.emitted("context-menu")![0][0]).toBe("refresh");
    expect(wrapper.emitted("context-menu")![0][1]).toEqual(item);
  });

  test("handleRefresh emits refresh with item", async () => {
    wrapper = createWrapper();
    const item = { key: "t2", label: "Tab 2" };
    wrapper.vm.handleRefresh(item);
    await nextTick();
    expect(wrapper.emitted("refresh")![0][0]).toEqual(item);
  });

  test("handleLanguageSelect emits language-change with key", async () => {
    wrapper = createWrapper();
    wrapper.vm.handleLanguageSelect({ key: "en" });
    await nextTick();
    expect(wrapper.emitted("language-change")![0][0]).toBe("en");
  });

  test("handleUserCommand emits user-command with key", async () => {
    wrapper = createWrapper({ userInfo: { name: "Alice" } });
    wrapper.vm.handleUserCommand({ key: "logout" });
    await nextTick();
    expect(wrapper.emitted("user-command")![0][0]).toBe("logout");
  });

  test("handleMobileUserCommand language toggles to en when zh", async () => {
    wrapper = createWrapper({ currentLanguage: "zh" }, true);
    wrapper.vm.handleMobileUserCommand({ key: "language" });
    await nextTick();
    expect(wrapper.emitted("language-change")![0][0]).toBe("en");
  });

  test("handleMobileUserCommand language toggles to zh when en", async () => {
    wrapper = createWrapper({ currentLanguage: "en" }, true);
    wrapper.vm.handleMobileUserCommand({ key: "language" });
    await nextTick();
    expect(wrapper.emitted("language-change")![0][0]).toBe("zh");
  });

  test("handleMobileUserCommand notification emits notification-click", async () => {
    wrapper = createWrapper({}, true);
    wrapper.vm.handleMobileUserCommand({ key: "notification" });
    await nextTick();
    expect(wrapper.emitted("notification-click")).toHaveLength(1);
  });

  test("handleMobileUserCommand settings emits settings-click", async () => {
    wrapper = createWrapper({}, true);
    wrapper.vm.handleMobileUserCommand({ key: "settings" });
    await nextTick();
    expect(wrapper.emitted("settings-click")).toHaveLength(1);
  });

  test("handleMobileUserCommand default key emits user-command", async () => {
    wrapper = createWrapper({}, true);
    wrapper.vm.handleMobileUserCommand({ key: "profile" });
    await nextTick();
    expect(wrapper.emitted("user-command")![0][0]).toBe("profile");
  });

  test("resolvedUserInfo with custom mapping", async () => {
    wrapper = createWrapper({
      userInfo: { realName: "Bob", picture: "http://img.test/a.png" },
      userInfoMapping: { name: "realName", avatar: "picture" },
    });
    await nextTick();
    expect(wrapper.vm.resolvedUserInfo.name).toBe("Bob");
    expect(wrapper.vm.resolvedUserInfo.avatar).toBe("http://img.test/a.png");
  });

  test("resolvedUserInfo without userInfo returns empty name", async () => {
    wrapper = createWrapper({});
    await nextTick();
    expect(wrapper.vm.resolvedUserInfo.name).toBe("");
  });

  test("headerStyle fixed applies absolute positioning without sider offset", async () => {
    // ⚠️ Header 渲染在 .yd-layout__main 内部，main 已有 --yd-layout-sidebar-width CSS var
    // 避开侧边栏，absolute 的包含块是 main —— 不得再按 siderWidth 偏移 left / 收窄 width（双重偏移）。
    // P0-2 2026-11-03 移除了 --yd-layout-header-sider-width（无消费方的死 CSS var），
    // siderWidth 也不再是 header 的 prop —— 宽度统一由根元素的 CSS var 链路传递。
    wrapper = createWrapper({ fixed: true });
    await nextTick();
    const style = wrapper.attributes("style");
    expect(style).toContain("position: absolute");
    expect(style).toContain("width: 100%");
    expect(style).not.toContain("left:");
    expect(style).toContain("--yd-layout-header-height");
    // siderWidth 不再作为 header 的 prop —— 无 --yd-layout-header-sider-width 暴露
    expect(style).not.toContain("--yd-layout-header-sider-width");
  });

  test("headerStyle not fixed omits position", async () => {
    wrapper = createWrapper({ fixed: false });
    await nextTick();
    const style = wrapper.attributes("style");
    expect(style).not.toContain("position");
  });

  test("notification badge dot mode", async () => {
    wrapper = createWrapper({
      notificationMode: "dot",
      notificationCount: 0,
    });
    await nextTick();
    const notifBtn = wrapper.find("[aria-label='layout.header.notification']");
    expect(notifBtn.exists()).toBe(true);
    const badgeEl = notifBtn.find(".yd-badge-stub");
    expect(badgeEl.exists()).toBe(true);
    expect(badgeEl.classes()).toContain("yd-badge--dot");
  });

  test("notification badge count mode shows value", async () => {
    wrapper = createWrapper({
      notificationMode: "count",
      notificationCount: 5,
    });
    await nextTick();
    const notifBtn = wrapper.find("[aria-label='layout.header.notification']");
    expect(notifBtn.exists()).toBe(true);
    const badgeEl = notifBtn.find(".yd-badge-stub");
    expect(badgeEl.exists()).toBe(true);
    expect(badgeEl.classes()).not.toContain("yd-badge--dot");
  });

  test("mobile user menu shows avatar and dropdown", async () => {
    wrapper = createWrapper({ userInfo: { name: "Eve" } }, true);
    await nextTick();
    expect(wrapper.findComponent({ name: "YdAvatar" }).exists()).toBe(true);
    expect(wrapper.findComponent({ name: "YdDropdown" }).exists()).toBe(true);
  });

  test("isMobile prop forces mobile branch on desktop viewport", async () => {
    // ⚠️ isMobile prop 优先于内部 useBreakpoint —— 此前该 prop 未声明，
    // YdLayout 传入的 :is-mobile 只落成 <header> 上的 fallthrough 属性，
    // layout 侧的移动端覆盖（如用户手动 :is-mobile="true"）对 header 无效。
    wrapper = createWrapper({ isMobile: true }, false); // 断点视口为桌面（1920）
    await nextTick();
    expect(wrapper.find(".yd-layout-header__toggle").exists()).toBe(true);
    expect(wrapper.find(".yd-layout-header__tabs").exists()).toBe(false);
    expect(wrapper.find(".yd-layout-header__actions").exists()).toBe(false);
  });

  test("isMobile false keeps desktop branch on mobile viewport", async () => {
    wrapper = createWrapper({ isMobile: false }, true); // 断点视口为移动端（375）
    await nextTick();
    expect(wrapper.find(".yd-layout-header__toggle").exists()).toBe(false);
    expect(wrapper.find(".yd-layout-header__tabs").exists()).toBe(true);
    expect(wrapper.find(".yd-layout-header__actions").exists()).toBe(true);
  });

  test("normalizedTabs adds disabled false to all tabs", async () => {
    wrapper = createWrapper({
      tabs: [
        { key: "a", label: "A", disabled: true },
        { key: "b", label: "B" },
      ],
    });
    await nextTick();
    const normalized = wrapper.vm.normalizedTabs;
    expect(normalized[0].disabled).toBe(false);
    expect(normalized[1].disabled).toBe(false);
  });

  test("normalizedModelTabs returns empty for empty input", async () => {
    wrapper = createWrapper({ modelTabs: [] });
    await nextTick();
    expect(wrapper.vm.normalizedModelTabs).toEqual([]);
  });

  test("normalizedModelTabs normalizes tabs correctly", async () => {
    wrapper = createWrapper({
      modelTabs: [
        { key: "x", label: "X", icon: "star", disabled: true },
        { key: "y", label: "Y" },
      ],
    });
    await nextTick();
    const normalized = wrapper.vm.normalizedModelTabs;
    expect(normalized).toHaveLength(2);
    expect(normalized[0].key).toBe("x");
    expect(normalized[0].icon).toBe("star");
    expect(normalized[0].disabled).toBe(true);
    expect(normalized[1].disabled).toBe(false);
  });

  test("currentLanguageLabel finds correct label from languageItems", async () => {
    wrapper = createWrapper({
      currentLanguage: "en",
      languageItems: [
        { key: "zh", label: "Chinese" },
        { key: "en", label: "English" },
      ],
    });
    await nextTick();
    expect(wrapper.vm.currentLanguageLabel).toBe("English");
  });

  test("currentLanguageLabel falls back when key not found", async () => {
    wrapper = createWrapper({
      currentLanguage: "fr",
      languageItems: [
        { key: "zh", label: "Chinese" },
        { key: "en", label: "English" },
      ],
    });
    await nextTick();
    expect(wrapper.vm.currentLanguageLabel).toBe("layout.header.languageZh");
  });
});
