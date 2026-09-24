/**
 * Auth Guard - 认证守卫
 * 处理登录认证相关的路由守卫
 */

import type { AsyncRouteGuard } from "../types";
import type { RouteLocationNormalized } from "vue-router";

/**
 * 认证状态检查函数
 */
export type AuthChecker = () => boolean | Promise<boolean>;

/**
 * 创建认证守卫
 * @param options 认证守卫选项
 * @returns 认证守卫函数
 */
export function createAuthGuard(options: {
  /** 认证检查函数 */
  checker: AuthChecker;
  /** 登录页路径 */
  loginPath?: string;
  /** 登录页名称 */
  loginName?: string;
  /** 是否忽略路由 */
  ignore?: (to: RouteLocationNormalized) => boolean;
}): AsyncRouteGuard {
  const { checker, loginName = "Login", ignore } = options;

  return async (to, _from, next) => {
    // 检查是否忽略
    if (ignore?.(to)) {
      next();
      return;
    }

    // 检查路由是否需要认证
    const requiresAuth = to.meta?.requiresAuth as boolean | undefined;
    if (requiresAuth === false || Boolean(to.meta?.ignoreAuth)) {
      next();
      return;
    }

    // 检查登录状态
    const isAuthenticated = await checker();

    if (!isAuthenticated) {
      // 未登录，重定向到登录页
      const redirect = to.fullPath;
      next({ name: loginName, query: { redirect } });
      return;
    }

    next();
  };
}

/**
 * 默认认证守卫选项
 */
export const defaultAuthGuardOptions = {
  loginPath: "/login",
  loginName: "Login",
  ignore: (to: RouteLocationNormalized) => Boolean(to.meta?.ignoreAuth),
};
