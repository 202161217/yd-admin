/**
 * Router Module - 路由模块入口
 * 统一导出路由相关的所有类型、函数和工具
 */

// 类型
export type {
  AppMenuItem,
  UserPermissions,
  RouteMeta,
  AppRouteRecordRaw,
  RouteGuard,
  AsyncRouteGuard,
  GuardConfig,
  RouterHistoryMode,
  CreateRouterOptions,
  DynamicRouteOptions,
  ResolverConfig,
  ResolverResult,
} from "./types.js";

// 函数
export { createAppRouter, getDefaultRoutes, getNotFoundRoute } from "./create-router.js";
export { createWebHistory, createWebHashHistory, createMemoryHistory } from "./create-router.js";

// 守卫
export { createAuthGuard, defaultAuthGuardOptions } from "./guards/auth.js";
export type { AuthChecker } from "./guards/auth.js";
export { createPermissionGuard, createRoleGuard } from "./guards/permission.js";
export type { PermissionChecker, RoleChecker } from "./guards/permission.js";

// 组合式函数
export {
  setRouter,
  getRouterInstance,
  addRoute,
  addRoutes,
  removeRoute,
  getRoutes,
  getCurrentRoute,
  getCurrentPath,
  getCurrentName,
  push,
  replace,
} from "./composables/index.js";

// 工具函数 - 使用别名避免冲突
export {
  filterMenuItems,
  menuToRoutes,
  requiresAuth,
  hasPermission,
  generateBreadcrumbs,
} from "./utils/route-helpers.js";
