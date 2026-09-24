/**
 * Route Helpers - 路由辅助函数
 * 提供路由匹配、权限检查等工具
 */

import type { AppRouteRecordRaw, AppMenuItem, UserPermissions } from "../types.js";
import type { MenuItem } from "../../components/layout/layout/types.js";
import {
  filterMenuItems as baseFilterMenuItems,
  menuToRoutes as baseMenuToRoutes,
} from "../../composables/use-menu.js";

// Re-export composables functions directly (type-compatible)
export { baseFilterMenuItems as filterMenuItems };

/**
 * Safely cast AppMenuItem[] to MenuItem[].
 * AppMenuItem is structurally a subset of MenuItem
 * (all AppMenuItem fields exist in MenuItem with matching types),
 * so this cast is safe — it only narrows the type, never drops data.
 */
function toMenuItems(items: AppMenuItem[]): MenuItem[] {
  return items as MenuItem[];
}

/**
 * Convert MenuItem[] back to AppMenuItem[], dropping layout-only fields
 * (icon-as-object, route config, extra, hidden, etc.) that have no
 * equivalent in the router type system.
 */
function toAppMenuItems(items: MenuItem[]): AppMenuItem[] {
  return items.map(toAppMenuItem);
}

function toAppMenuItem(item: MenuItem): AppMenuItem {
  return {
    key: item.key,
    label: item.label,
    icon: typeof item.icon === "string" ? item.icon : undefined,
    path: item.path,
    disabled: item.disabled,
    permission: item.permission,
    roles: item.roles,
    children: item.children
      ? Array.isArray(item.children)
        ? item.children.map(toAppMenuItem)
        : undefined
      : undefined,
  };
}

/**
 * 将菜单项转换为路由记录
 * @param items 菜单项数组
 * @param options 选项
 * @returns 路由记录数组
 */
export function menuToRoutes(
  items: AppMenuItem[],
  options: {
    basePath?: string;
    userPermissions?: UserPermissions;
    keepAlive?: boolean;
  } = {},
): AppRouteRecordRaw[] {
  const { basePath = "", userPermissions, keepAlive = true } = options;

  const filteredItems: AppMenuItem[] = userPermissions
    ? toAppMenuItems(baseFilterMenuItems(toMenuItems(items), userPermissions))
    : items;

  const routes = baseMenuToRoutes(toMenuItems(filteredItems), basePath);

  return routes.map((route) => ({
    ...route,
    meta: {
      ...(route.meta as Record<string, unknown>),
      keepAlive,
    },
  })) as AppRouteRecordRaw[];
}

/**
 * 检查路由是否需要认证
 */
export function requiresAuth(route: AppRouteRecordRaw): boolean {
  return route.meta?.requiresAuth !== false;
}

/**
 * 检查路由是否有权限
 */
export function hasPermission(route: AppRouteRecordRaw, permissions?: UserPermissions): boolean {
  const meta = route.meta;

  if (meta?.permission) {
    const required = Array.isArray(meta.permission) ? meta.permission : [meta.permission];
    const userPermSet = new Set(permissions?.permissions || []);
    return required.some((p: string) => userPermSet.has(p));
  }

  if (meta?.roles) {
    const required = meta.roles;
    const userRoleSet = new Set(permissions?.roles || []);
    return required.some((r: string) => userRoleSet.has(r));
  }

  return true;
}

/**
 * 生成面包屑 — builds the full parent chain from root to the matched path
 */
export function generateBreadcrumbs(
  routes: AppRouteRecordRaw[],
  currentPath: string,
): Array<{ label: string; path: string }> {
  const breadcrumbs: Array<{ label: string; path: string }> = [];

  /**
   * Recursively walk the route tree. When the accumulator path matches
   * a prefix of currentPath, push a breadcrumb and descend into children.
   */
  function walk(list: AppRouteRecordRaw[], parentPath: string): void {
    for (const route of list) {
      // Resolve the full path: parent + relative child path
      const childPath = route.path.startsWith("/")
        ? route.path
        : parentPath === "/" || parentPath === ""
          ? `/${route.path}`
          : `${parentPath}/${route.path}`;
      const normalized = childPath.replace(/\/+$/, "") || "/";

      // Check if this route matches a prefix of the target path
      if (currentPath.startsWith(normalized)) {
        breadcrumbs.push({
          label: route.meta?.title || (route.name as string) || normalized,
          path: normalized,
        });

        // If this is an exact match, we're done
        if (normalized === currentPath) return;

        // Recurse into children
        if (route.children) {
          walk(route.children, normalized);
        }
        return;
      }
    }
  }

  walk(routes, "");

  return breadcrumbs;
}
