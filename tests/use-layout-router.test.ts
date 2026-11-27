/**
 * useLayoutRouter 测试 — 路由→菜单/标签同步、watch 生命周期与清理。
 *
 * `setupRouteSync` 走 `inject(routeLocationKey, null)`（无默认值的 `useRoute()`
 * 在没装 vue-router 的应用里返回 `undefined`，`route.path` 会抛），因此这条路径
 * 必须有真实组件上下文 —— 用一个宿主组件 `provide(routeLocationKey, route)`
 * 模拟「已安装路由」，另一个宿主不 provide 模拟「没装路由」。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { reactive, computed, nextTick, defineComponent, h, provide, inject } from "vue";
import { mount } from "@vue/test-utils";
import { useLayoutRouter } from "../src/composables/use-layout-router";
import { routeLocationKey } from "vue-router";
import type { MenuItem, TabItem } from "../src/components/layout/layout/layout-types";

const MENU: MenuItem[] = [
  { label: "Home", key: "home", route: "/home" },
  {
    label: "Docs",
    key: "docs",
    route: "/docs",
    children: [{ label: "Guide", key: "guide", route: "/docs/guide" }],
  },
];

const TABS: TabItem[] = [{ label: "Home", key: "home", path: "/home" }];

function setup(overrides: { syncWithRouter?: boolean } = {}) {
  const emit = vi.fn();
  const api = useLayoutRouter({
    syncWithRouter: overrides.syncWithRouter ?? false,
    resolvedMenuItems: computed(() => MENU),
    resolvedTabs: computed(() => TABS),
    emit,
  });
  return { api, emit };
}

/**
 * 在真实组件上下文里执行 `setupRouteSync`，可选地提供路由（模拟装/未装 vue-router）。
 *
 * ⚠️ `provide` 只对**后代**生效 —— 在同一个 `setup()` 里先 `provide` 再 `inject`
 * 拿不到自己的值。因此必须是父组件 provide、子组件执行同步，否则无论装没装路由
 * `inject(routeLocationKey, null)` 都返回 `null`，「不崩」的三条用例全是假绿。
 */
function mountWithRoute(
  api: ReturnType<typeof useLayoutRouter>,
  withRoute: boolean,
  route?: { path: string },
) {
  let injected: unknown = "not-run";
  const Child = defineComponent({
    setup() {
      api.setupRouteSync();
      injected = inject(routeLocationKey, null);
      return () => h("div");
    },
  });
  const Parent = defineComponent({
    setup() {
      if (withRoute && route) provide(routeLocationKey, route as never);
      return () => h(Child);
    },
  });
  const wrapper = mount(Parent, { attachTo: document.body });
  return {
    wrapper,
    injected: () => injected,
    unmount: () => {
      api.cleanupRouteSync();
      wrapper.unmount();
      document.body.innerHTML = "";
    },
  };
}

describe("useLayoutRouter — syncWithRoute", () => {
  test("emits menu-click, tab-change and route-change", () => {
    const { api, emit } = setup();
    api.syncWithRoute("/home");
    expect(emit).toHaveBeenCalledWith("menu-click", "home");
    expect(emit).toHaveBeenCalledWith("tab-change", "home");
    expect(emit).toHaveBeenCalledWith("route-change", {
      path: "/home",
      menuKey: "home",
      tabId: "home",
    });
  });

  test("matches nested menu items by route", () => {
    const { api, emit } = setup();
    api.syncWithRoute("/docs/guide");
    expect(emit).toHaveBeenCalledWith("menu-click", "guide");
    expect(emit).toHaveBeenCalledWith("route-change", {
      path: "/docs/guide",
      menuKey: "guide",
      tabId: undefined,
    });
  });

  test("unknown paths emit undefined keys", () => {
    const { api, emit } = setup();
    api.syncWithRoute("/unknown");
    expect(emit).toHaveBeenCalledWith("route-change", {
      path: "/unknown",
      menuKey: undefined,
      tabId: undefined,
    });
    expect(emit).not.toHaveBeenCalledWith("menu-click", expect.anything());
  });
});

describe("useLayoutRouter — route sync lifecycle", () => {
  test("setupRouteSync is a no-op when disabled", () => {
    const { api, emit } = setup({ syncWithRouter: false });
    emit.mockClear();
    const host = mountWithRoute(api, true, reactive({ path: "/home" }));
    try {
      expect(emit).not.toHaveBeenCalled();
    } finally {
      host.unmount();
    }
  });

  test("setupRouteSync runs initial sync and follows path changes", async () => {
    const { api, emit } = setup({ syncWithRouter: true });
    const route = reactive({ path: "/home" });
    const host = mountWithRoute(api, true, route);
    try {
      expect(emit).toHaveBeenCalledWith("route-change", {
        path: "/home",
        menuKey: "home",
        tabId: "home",
      });
      emit.mockClear();
      route.path = "/docs";
      await nextTick();
      expect(emit).toHaveBeenCalledWith("menu-click", "docs");
      expect(emit).toHaveBeenCalledWith("route-change", {
        path: "/docs",
        menuKey: "docs",
        tabId: undefined,
      });
    } finally {
      host.unmount();
    }
  });

  test("cleanupRouteSync stops following path changes", async () => {
    const { api, emit } = setup({ syncWithRouter: true });
    const route = reactive({ path: "/home" });
    const host = mountWithRoute(api, true, route);
    host.unmount();
    emit.mockClear();
    route.path = "/docs";
    await nextTick();
    expect(emit).not.toHaveBeenCalled();
  });

  test("没装 vue-router 时 setupRouteSync 不崩、也不发任何事件", () => {
    // 缺陷形态：`useRoute()` 是无默认值的 `inject(routeLocationKey)` —— 应用没 install
    // 路由时返回 `undefined`，随后 `route.path` 在 onMounted 抛 TypeError，整个布局挂载即崩。
    const { api, emit } = setup({ syncWithRouter: true });
    expect(() => mountWithRoute(api, false)).not.toThrow();
    expect(emit).not.toHaveBeenCalled();
  });
});
