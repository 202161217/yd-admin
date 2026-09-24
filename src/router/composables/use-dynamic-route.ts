/**
 * Use Dynamic Route - 动态路由管理组合式函数
 * 提供动态添加/移除路由的能力
 */

import { ref } from "vue";
import { logger } from "../../utils/logger";
import type {
  Router,
  RouteLocationNormalized,
  RouteRecordRaw,
  RouteRecordNormalized,
} from "vue-router";
import type { AppRouteRecordRaw, DynamicRouteOptions } from "../types";

/** 路由实例 ref - 使用 Router | null 类型 */
const routerInstance = ref<Router | null>(null);

/**
 * 设置路由实例
 * @param router Vue Router 实例
 */
export function setRouter(router: Router): void {
  routerInstance.value = router as Router | null;
}

/**
 * 获取当前路由实例
 */
export function getRouterInstance(): Router | null {
  return routerInstance.value as Router | null;
}

/**
 * 添加单条路由
 * @param route 路由配置
 * @param options 添加选项
 * @returns 是否成功
 */
export function addRoute(route: AppRouteRecordRaw, options: DynamicRouteOptions = {}): boolean {
  const router = routerInstance.value;
  if (!router) {
    logger.router.warn("Router not initialized");
    return false;
  }

  const { parentName, overwrite = false } = options;

  try {
    if (parentName) {
      router.addRoute(parentName, route as RouteRecordRaw);
    } else {
      if (overwrite) {
        router.addRoute(route as RouteRecordRaw);
      } else {
        const existing = router
          .getRoutes()
          .find((r: RouteRecordNormalized) => r.name === route.name);
        if (!existing) {
          router.addRoute(route as RouteRecordRaw);
        }
      }
    }
    return true;
  } catch (error) {
    logger.router.error("Failed to add route:", error);
    return false;
  }
}

/**
 * 批量添加路由
 * @param routes 路由数组
 * @param options 添加选项
 * @returns 成功数量
 */
export function addRoutes(routes: AppRouteRecordRaw[], options: DynamicRouteOptions = {}): number {
  let successCount = 0;
  for (const route of routes) {
    if (addRoute(route, options)) {
      successCount++;
    }
  }
  return successCount;
}

/**
 * 移除路由
 * @param name 路由名称
 * @returns 是否成功
 */
export function removeRoute(name: string): boolean {
  const router = routerInstance.value;
  if (!router) return false;

  try {
    router.removeRoute(name);
    return true;
  } catch {
    return false;
  }
}

/**
 * 获取所有路由
 */
export function getRoutes() {
  return routerInstance.value?.getRoutes() ?? [];
}

/**
 * 获取当前路由信息
 */
export function getCurrentRoute(): RouteLocationNormalized | undefined {
  return routerInstance.value?.currentRoute;
}

/**
 * 获取当前路径
 */
export function getCurrentPath(): string | undefined {
  return routerInstance.value?.currentRoute?.fullPath;
}

/**
 * 获取当前路由名称
 */
export function getCurrentName(): string | undefined | null {
  const name = routerInstance.value?.currentRoute.name;
  return typeof name === "string" ? name : undefined;
}

/**
 * 导航到指定路径
 * @param path 路径
 * @param query 查询参数
 */
export function push(path: string, query?: Record<string, string>) {
  return routerInstance.value?.push({ path, query });
}

/**
 * 替换当前路径
 * @param path 路径
 */
export function replace(path: string) {
  return routerInstance.value?.replace({ path });
}
