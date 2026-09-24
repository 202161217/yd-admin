/**
 * useLayoutRouter 测试 — 路由→菜单/标签同步、watch 生命周期与清理。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { reactive, computed, nextTick } from "vue";
import { useLayoutRouter } from "../src/composables/use-layout-router";
import { useRoute } from "vue-router";
import type { MenuItem, TabItem } from "../src/components/layout/layout/layout-types";

vi.mock("vue-router", () => ({
  useRoute: vi.fn(),
}));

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
  const route = reactive({ path: "/home" });
  const useRouteMock = useRoute as unknown as ReturnType<typeof vi.fn>;
  useRouteMock.mockReturnValue(route);
  const emit = vi.fn();
  const api = useLayoutRouter({
    syncWithRouter: overrides.syncWithRouter ?? false,
    resolvedMenuItems: computed(() => MENU),
    resolvedTabs: computed(() => TABS),
    emit,
  });
  return { api, route, emit };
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
    const { api } = setup({ syncWithRouter: false });
    const useRouteMock = useRoute as unknown as ReturnType<typeof vi.fn>;
    useRouteMock.mockClear();
    api.setupRouteSync();
    expect(useRouteMock).not.toHaveBeenCalled();
  });

  test("setupRouteSync runs initial sync and follows path changes", async () => {
    const { api, route, emit } = setup({ syncWithRouter: true });
    api.setupRouteSync();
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
  });

  test("cleanupRouteSync stops following path changes", async () => {
    const { api, route, emit } = setup({ syncWithRouter: true });
    api.setupRouteSync();
    api.cleanupRouteSync();
    emit.mockClear();
    route.path = "/docs";
    await nextTick();
    expect(emit).not.toHaveBeenCalled();
  });
});
