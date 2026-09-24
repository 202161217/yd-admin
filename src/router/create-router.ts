/**
 * Create Router - 路由工厂
 * 创建配置化的 Vue Router 实例
 */

import {
  createRouter as createVueRouter,
  createWebHistory,
  createWebHashHistory,
  createMemoryHistory,
  type Router,
  type RouterHistory,
} from "vue-router";
import type {
  CreateRouterOptions,
  GuardConfig,
  AppRouteRecordRaw,
  AsyncRouteGuard,
  RouteGuard,
} from "./types";
import { logger } from "../utils/logger.js";

/**
 * 安装路由守卫
 */
function setupGuards(router: Router, guards: GuardConfig): void {
  // 数组转守卫链
  const toGuardArray = (
    guard: AsyncRouteGuard | AsyncRouteGuard[] | RouteGuard | RouteGuard[],
  ): Function[] => {
    return Array.isArray(guard) ? guard : [guard];
  };

  // 全局前置守卫
  if (guards.beforeEach) {
    const guardArray = toGuardArray(guards.beforeEach);
    const GUARD_TIMEOUT = 10000; // 10秒超时
    router.beforeEach(async (to, from, next) => {
      let resolved = false;
      let nextCalled = false;
      const timeoutId = setTimeout(() => {
        if (!resolved) {
          logger.router.error(
            `Guard timeout (${GUARD_TIMEOUT}ms) for route: "${to.fullPath}". Redirecting to fallback.`,
          );
          next({ path: "/" });
        }
      }, GUARD_TIMEOUT);

      const guardedNext = (result?: unknown) => {
        if (nextCalled) return; // 防止重复调用 next()
        nextCalled = true;
        resolved = true;
        clearTimeout(timeoutId);
        next(result as Parameters<typeof next>[0]);
      };

      try {
        for (const guard of guardArray) {
          // eslint-disable-next-line no-await-in-loop
          await guard(to, from, guardedNext);
          if (nextCalled) break; // 一个 guard 已决定导航，停止后续 guard
        }
        // 如果所有guard都没有调用next，自动调用
        if (!resolved) {
          resolved = true;
          clearTimeout(timeoutId);
          next();
        }
      } catch (err) {
        resolved = true;
        clearTimeout(timeoutId);
        logger.router.error(`Guard error:`, err);
        next(err as Error);
      }
    });
  }

  // 全局后置守卫
  if (guards.afterEach) {
    const guardArray = toGuardArray(guards.afterEach);
    router.afterEach((to, from) => {
      for (const guard of guardArray) {
        guard(to, from, () => {});
      }
    });
  }

  // 解析守卫
  if (guards.beforeResolve) {
    const guardArray = toGuardArray(guards.beforeResolve);
    router.beforeResolve(async (to, from, next) => {
      for (const guard of guardArray) {
        // eslint-disable-next-line no-await-in-loop
        await guard(to, from, next);
      }
    });
  }
}

/**
 * 创建路由历史
 */
function createRouterHistory(mode: "hash" | "html5" | "memory", base?: string): RouterHistory {
  switch (mode) {
    case "hash":
      return createWebHashHistory(base);
    case "memory":
      return createMemoryHistory(base);
    case "html5":
    default:
      return createWebHistory(base);
  }
}

/**
 * 创建路由实例
 * @param options 路由选项
 * @returns Vue Router 实例
 */
export function createAppRouter(options: CreateRouterOptions = {}): Router {
  const {
    history = "html5",
    base,
    routes = [],
    guards = {},
    strict = false,
    sensitive = false,
  } = options;

  // 创建路由历史
  const routerHistory = createRouterHistory(history, base);

  // 创建路由实例
  const router = createVueRouter({
    history: routerHistory,
    routes: routes as import("vue-router").RouteRecordRaw[],
    strict,
    sensitive,
  });

  // 安装守卫
  setupGuards(router, guards);

  return router;
}

/**
 * 获取默认路由配置
 * @returns 默认路由数组
 */
export function getDefaultRoutes(): AppRouteRecordRaw[] {
  return [
    {
      path: "/",
      redirect: "/dashboard",
      meta: { ignoreAuth: true },
    },
  ];
}

/**
 * 获取 404 路由
 * @param path 404 页面路径
 * @returns 404 路由配置
 */
export function getNotFoundRoute(path = "/404"): AppRouteRecordRaw {
  return {
    path: "/:pathMatch(.*)*",
    redirect: path,
    meta: { ignoreAuth: true },
  };
}

// 重新导出 Vue Router 函数
export { createVueRouter, createWebHistory, createWebHashHistory, createMemoryHistory };
export type { Router, RouterHistory };
