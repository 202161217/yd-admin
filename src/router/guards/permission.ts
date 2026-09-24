/**
 * Permission Guard - 权限守卫
 * 处理角色/权限相关的路由守卫
 */

import type { AsyncRouteGuard } from "../types";
import type { UserPermissions } from "../types";
import { logger } from "../../utils/logger.js";

/**
 * 权限检查函数
 */
export type PermissionChecker = (
  required: string | string[],
  userPermissions?: UserPermissions,
) => boolean | Promise<boolean>;

/**
 * 角色检查函数
 */
export type RoleChecker = (
  required: string[],
  userPermissions?: UserPermissions,
) => boolean | Promise<boolean>;

/**
 * 用户权限获取函数
 */
export type GetUserPermissions = () => UserPermissions | Promise<UserPermissions>;

/**
 * 公共访问守卫选项
 */
interface AccessGuardOptions<TCheck> {
  /** 检查函数 */
  checker: TCheck;
  /** 403 页面路径 */
  forbiddenPath?: string;
  /** 403 页面名称 */
  forbiddenName?: string;
  /** 获取用户权限的函数（可选） */
  getUserPermissions?: GetUserPermissions;
}

/**
 * 提取的通用访问守卫工厂
 * 从路由 meta 中提取所需值，执行检查，统一处理重定向
 */
function createAccessGuard<TCheck extends (...args: unknown[]) => boolean | Promise<boolean>>(
  options: AccessGuardOptions<{ check: TCheck }> & {
    getRequired: (to: { meta?: Record<string, unknown> }) => unknown;
    label: string;
  },
): AsyncRouteGuard {
  return async (to, _from, next) => {
    const required = options.getRequired(to);

    // 不需要检查
    if (!required || (Array.isArray(required) && required.length === 0)) {
      next();
      return;
    }

    // 获取用户权限
    let userPermissions: UserPermissions = { roles: [], permissions: [] };
    if (options.getUserPermissions) {
      const perms = await options.getUserPermissions();
      userPermissions = perms ?? userPermissions;
    } else {
      logger.router.warn(
        `${options.label} required for route "${to.path}" but no getUserPermissions configured. All ${options.label.toLowerCase()} will be denied.`,
      );
    }

    // 执行检查
    const hasAccess = await (
      options.checker.check as unknown as (...args: unknown[]) => boolean | Promise<boolean>
    )(required, userPermissions);

    if (!hasAccess) {
      if (options.forbiddenName) {
        next({ name: options.forbiddenName });
      } else {
        next({ path: options.forbiddenPath ?? "/403" });
      }
      return;
    }

    next();
  };
}

/**
 * 创建权限守卫
 * @param options 权限守卫选项
 * @returns 权限守卫函数
 */
export function createPermissionGuard(
  options: AccessGuardOptions<PermissionChecker>,
): AsyncRouteGuard {
  return createAccessGuard({
    ...options,
    checker: {
      check: options.checker as unknown as (...args: unknown[]) => boolean | Promise<boolean>,
    },
    getRequired: (to) => to.meta?.permission,
    label: "Permission",
  });
}

/**
 * 创建角色守卫
 * @param options 角色守卫选项
 * @returns 角色守卫函数
 */
export function createRoleGuard(options: AccessGuardOptions<RoleChecker>): AsyncRouteGuard {
  return createAccessGuard({
    ...options,
    checker: {
      check: options.checker as unknown as (...args: unknown[]) => boolean | Promise<boolean>,
    },
    getRequired: (to) => to.meta?.roles,
    label: "Roles",
  });
}
