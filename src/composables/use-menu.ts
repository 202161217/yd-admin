/**
 * 菜单相关 composables
 * 菜单权限过滤、路由生成、面包屑联动等功能
 */

import type {
  MenuItem,
  MenuFieldMapping,
  UserPermissions,
} from "../components/layout/layout/types.js";
import { DEFAULT_FIELD_MAPPING } from "../components/layout/layout/types.js";
import { findNode as findNodeUtil, findNodePath } from "../utils/tree-utils.js";

/**
 * 检查用户是否有权限访问菜单项
 */
function hasPermission(
  menuPermission: MenuItem["permission"],
  userPermissions: UserPermissions,
): boolean {
  if (!menuPermission) return true;

  const perms = Array.isArray(menuPermission) ? menuPermission : [menuPermission];
  const userPermSet = new Set(userPermissions.permissions || []);

  return perms.some((p) => userPermSet.has(p));
}

/**
 * 检查用户是否有角色访问菜单项
 */
function hasRole(menuRoles: MenuItem["roles"], userPermissions: UserPermissions): boolean {
  if (!menuRoles) return true;

  const roles = Array.isArray(menuRoles) ? menuRoles : [menuRoles];
  const userRoleSet = new Set(userPermissions.roles || []);

  return roles.some((r) => userRoleSet.has(r));
}

/**
 * 过滤菜单项（根据隐藏状态 + 权限/角色）
 */
export function filterMenuItems(items: MenuItem[], userPermissions?: UserPermissions): MenuItem[] {
  if (!items) return [];

  const result: MenuItem[] = [];

  for (const item of items) {
    // 跳过隐藏菜单（无条件过滤 —— hidden 的语义就是「不显示但保留路径」）
    if (item.hidden) continue;

    // 检查权限/角色 —— 仅当调用方**声明**了对应维度才启用该维度过滤：
    // 只传 { roles } 的调用方（如 layout-sidebar）没有 permissions 数据源，
    // 若此时仍用空集校验 permission，会把声明了 permission 的菜单项静默清空。
    if (userPermissions) {
      if (userPermissions.permissions && !hasPermission(item.permission, userPermissions)) continue;
      if (userPermissions.roles && !hasRole(item.roles, userPermissions)) continue;
    }

    // 递归处理子菜单；异步加载函数（() => Promise<MenuItem[]>）不是数组，
    // 原样保留 —— 同步阶段无从过滤，也不得据此把整项丢弃
    const filteredChildren = Array.isArray(item.children)
      ? filterMenuItems(item.children, userPermissions)
      : item.children;

    // 如果没有子菜单，或者有子菜单但过滤后不为空，则添加
    if (!item.children || (Array.isArray(filteredChildren) ? filteredChildren.length > 0 : true)) {
      result.push({
        ...item,
        children: filteredChildren,
      });
    }
  }

  return result;
}

/**
 * 将后端数据映射到 YdMenu 的 MenuItem 格式
 * 支持字段映射、i18n 翻译、自定义过滤
 *
 * @param menus 原始菜单数据
 * @param fieldMapping 字段映射配置（默认值见 DEFAULT_FIELD_MAPPING）
 * @param i18n 可选的 i18n 翻译函数
 * @param filterFn 可选的过滤函数（如权限过滤）
 * @returns 映射后的 MenuItem[]
 */
export function mapMenuItems<T extends Record<string, unknown> = Record<string, unknown>>(
  menus: T[],
  fieldMapping?: MenuFieldMapping,
  i18n?: (key: string) => string,
  filterFn?: (item: T) => boolean,
): MenuItem[] {
  if (!menus || !Array.isArray(menus)) return [];

  const mapping: Required<MenuFieldMapping> = { ...DEFAULT_FIELD_MAPPING, ...fieldMapping };

  function mapItem(raw: T): MenuItem | null {
    // 应用过滤函数
    if (filterFn && !filterFn(raw)) return null;

    const icon = raw[mapping.icon] as MenuItem["icon"];
    const image = raw[mapping.image] as string | undefined;

    // 处理图标：优先使用 image，其次是 icon 中的 URL
    let finalIcon: MenuItem["icon"] = icon;
    if (image && !icon) {
      // 如果 image 字段存在且 icon 为空，使用 image 作为图标
      finalIcon = image;
    } else if (image && icon && typeof icon === "string" && !/^(https?:|\/)/.test(icon)) {
      // 如果 icon 不是 URL 而是组件名，且 image 是 URL，使用对象格式
      // 兼容消费端同时提供 icon（组件名）和 image（URL）的场景
    }

    // 处理子菜单
    let children: MenuItem[] | undefined;
    if (raw[mapping.children] && Array.isArray(raw[mapping.children])) {
      children = (raw[mapping.children] as unknown[])
        .map((child) => mapItem(child as T))
        .filter((child: MenuItem | null): child is MenuItem => child !== null)
        .sort((a: MenuItem, b: MenuItem) => {
          const aOrder = (a.raw?.[mapping.order] ?? 0) as number;
          const bOrder = (b.raw?.[mapping.order] ?? 0) as number;
          return aOrder - bOrder;
        });
      if (children.length === 0) children = undefined;
    }

    return {
      key: raw[mapping.id] != null ? String(raw[mapping.id]) : "",
      label: i18n
        ? i18n(
            (typeof raw[mapping.name] === "string"
              ? raw[mapping.name]
              : raw[mapping.name] != null
                ? String(raw[mapping.name])
                : "") as string,
          )
        : (raw[mapping.name] ?? ""),
      icon: finalIcon,
      path: raw[mapping.path],
      disabled: raw[mapping.disabled] ?? false,
      children,
      // 保留原始数据引用，供消费端在事件回调中使用
      raw,
    } as MenuItem;
  }

  return menus
    .map((item) => mapItem(item))
    .filter((item): item is MenuItem => item !== null)
    .sort((a, b) => {
      const aOrder = (a.raw?.[mapping.order] ?? 0) as number;
      const bOrder = (b.raw?.[mapping.order] ?? 0) as number;
      return aOrder - bOrder;
    });
}

/**
 * 将菜单项转换为路由配置
 * 将 MenuItem[] 转换为基础路由记录数组，用于 vue-router 配置
 *
 * @param items 菜单项数组
 * @param basePath 基础路径（用于拼接子路由路径）
 * @returns 路由记录数组
 */
export function menuToRoutes(items: MenuItem[], basePath: string = ""): Record<string, unknown>[] {
  const routes: Record<string, unknown>[] = [];

  for (const item of items) {
    if (item.hidden) continue;

    // 构建完整路径
    const childPath = item.path || "";
    const fullPath = basePath
      ? `${basePath}/${childPath}`.replace(/\/+/g, "/").replace(/\/+$/, "") || "/"
      : childPath;

    const route: Record<string, unknown> = {
      path: fullPath || `/${item.key}`,
      name: item.key,
      meta: {
        title: item.label,
        icon: typeof item.icon === "string" ? item.icon : undefined,
        hidden: item.hidden || false,
        permission: item.permission,
        roles: item.roles,
      },
    };

    // 递归处理子菜单（使用实际路由路径作为子路径基础，避免空 basePath）
    if (item.children && Array.isArray(item.children)) {
      route.children = menuToRoutes(item.children, (route.path as string) || fullPath);
    }

    routes.push(route);
  }

  return routes;
}

/**
 * 从当前激活菜单 key 获取面包屑路径（使用共享工具函数）
 */
export function getBreadcrumbPaths(
  items: MenuItem[],
  activeKey: string,
  _currentPath: MenuItem[] = [],
): MenuItem[] {
  return findNodePath(
    items as unknown as { key?: string; children?: { key?: string }[] }[],
    activeKey,
    "children",
  ) as MenuItem[];
}

/**
 * 从菜单 key 查找菜单项（使用共享工具函数）
 */
export function findMenuItem(items: MenuItem[], key: string): MenuItem | undefined {
  return findNodeUtil(
    items as unknown as { key?: string; children?: { key?: string }[] }[],
    key,
  ) as MenuItem | undefined;
}

/**
 * 查找菜单项的完整路径（使用共享工具函数）
 */
export function findMenuPath(
  items: MenuItem[],
  key: string,
  _parents: MenuItem[] = [],
): MenuItem[] {
  return findNodePath(
    items as unknown as { key?: string; children?: { key?: string }[] }[],
    key,
    "children",
  ) as MenuItem[];
}

/**
 * 搜索菜单项（模糊搜索，支持权限过滤）
 */
export function searchMenuItems(
  items: MenuItem[],
  query: string,
  userPermissions?: UserPermissions,
): MenuItem[] {
  if (!query || !query.trim()) {
    return filterMenuItems(items, userPermissions);
  }

  const searchTerm = query.trim().toLowerCase();
  const result: MenuItem[] = [];

  for (const item of items) {
    // 跳过隐藏菜单
    if (item.hidden) continue;

    // 检查权限
    if (userPermissions) {
      if (!hasPermission(item.permission, userPermissions)) continue;
      if (!hasRole(item.roles, userPermissions)) continue;
    }

    // 检查是否匹配搜索词
    // `label` 在类型上是必填 string，但 JS 消费者与后端回填的菜单数据常常缺字段；
    // 裸 `.toLowerCase()` 抛 TypeError，整个搜索返回空结果。
    // 与同目录 `use-search.ts` 的 `node.label?.toLowerCase()` 保持同一口径。
    const labelMatch = String(item.label ?? "")
      .toLowerCase()
      .includes(searchTerm);

    // 递归搜索子菜单；异步加载函数（() => Promise<MenuItem[]>）不是数组，
    // 不能展开搜索（否则 for...of 抛 TypeError）—— 按无匹配处理并原样保留
    const matchedChildren = Array.isArray(item.children)
      ? searchMenuItems(item.children, query, userPermissions)
      : [];

    // 如果当前项匹配或子菜单有匹配项，则添加
    if (labelMatch || matchedChildren.length > 0) {
      result.push({
        ...item,
        // 如果子菜单有匹配，保留匹配结果；否则保留原始子菜单（如果有）
        children: matchedChildren.length > 0 ? matchedChildren : item.children,
      });
    }
  }

  return result;
}

/**
 * 获取菜单项的扁平化列表（用于搜索）
 */
export function flattenMenuItems(items: MenuItem[]): MenuItem[] {
  const result: MenuItem[] = [];

  for (const item of items) {
    result.push(item);
    if (item.children && item.children.length > 0) {
      result.push(...flattenMenuItems(item.children as MenuItem[]));
    }
  }

  return result;
}
