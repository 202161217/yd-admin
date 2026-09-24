import { type ComputedRef, type WatchStopHandle, watch } from "vue";
import { useRoute } from "vue-router";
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

    const route = useRoute();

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
