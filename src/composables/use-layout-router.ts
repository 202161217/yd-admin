import { type ComputedRef, type WatchStopHandle, inject, watch } from "vue";
import { routeLocationKey } from "vue-router";
import type { MenuItem, TabItem } from "../components/layout/layout/types";

export interface UseLayoutRouterOptions {
  syncWithRouter: boolean;
  resolvedMenuItems: ComputedRef<MenuItem[]>;
  resolvedTabs: ComputedRef<TabItem[]>;
  emit: (event: string, ...args: unknown[]) => void;
}

export function useLayoutRouter(options: UseLayoutRouterOptions) {
  const { resolvedMenuItems, resolvedTabs, emit } = options;

  let stopRouteWatch: WatchStopHandle | null = null;

  function findMenuKeyByPath(items: MenuItem[], targetPath: string): string | undefined {
    for (const item of items) {
      if (item.route === targetPath) return item.key;
      if (item.children) {
        const childItems = Array.isArray(item.children) ? item.children : [];
        const found = findMenuKeyByPath(childItems, targetPath);
        if (found) return found;
      }
    }
    return undefined;
  }

  function syncWithRoute(path: string) {
    const menuKey = findMenuKeyByPath(resolvedMenuItems.value, path);
    const tabId = resolvedTabs.value.find((t) => t.key === path || t.path === path)?.key;

    if (menuKey) {
      emit("menu-click", menuKey);
    }
    if (tabId) {
      emit("tab-change", tabId);
    }

    emit("route-change", { path, menuKey, tabId });
  }

  function setupRouteSync() {
    if (!options.syncWithRouter) return;

    // `useRoute()` 就是无默认值的 `inject(routeLocationKey)`：应用没装 vue-router
    // （或 SSR 首帧、单元测试里没 install）时返回 `undefined`，下一行的 `route.path`
    // 会在 `onMounted` 抛 `Cannot read properties of undefined (reading 'path')`，
    // 整个布局挂载即崩。与 `use-menu-interactive` 同口径：带默认值注入，没有路由
    // 就退化成「不同步」，其余布局能力全保留。
    const route = inject(routeLocationKey, null);
    if (!route) return;

    syncWithRoute(route.path);

    const stop = watch(
      () => route.path,
      (newPath) => {
        syncWithRoute(newPath);
      },
    );
    stopRouteWatch = stop;
  }

  function cleanupRouteSync() {
    if (stopRouteWatch) {
      stopRouteWatch();
      stopRouteWatch = null;
    }
  }

  return {
    syncWithRoute,
    setupRouteSync,
    cleanupRouteSync,
  };
}
