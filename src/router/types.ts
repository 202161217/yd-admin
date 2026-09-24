/**
 * Router Types - 路由类型定义
 * 扩展 Vue Router 类型，提供动态路由、守卫、权限集成等能力
 */

import type {
  RouteRecordRaw,
  Router,
  NavigationGuardNext,
  RouteLocationNormalized,
  RouteRecordName,
} from "vue-router";
import type { VNode } from "vue";

/**
 * 路由菜单项（避免与组件库冲突）
 */
export interface AppMenuItem {
  /** 唯一标识 */
  key: string;
  /** 显示标题 */
  label: string;
  /** 图标 */
  icon?: string;
  /** 子菜单 */
  children?: AppMenuItem[];
  /** 路由路径 */
  path?: string;
  /** 权限 */
  permission?: string | string[];
  /** 角色 */
  roles?: string[];
  /** 禁用 */
  disabled?: boolean;
}

/**
 * 用户权限
 */
export interface UserPermissions {
  /** 角色列表 */
  roles?: string[];
  /** 权限列表 */
  permissions?: string[];
}

/**
 * 路由元信息扩展 - 扩展标准 Route Meta
 * 支持布局、包装器、自定义渲染等能力
 */
export interface RouteMeta {
  // ==================== 基础信息 ====================
  /** 页面标题 */
  title?: string;
  /** 页面图标 */
  icon?: string;
  /** 页面描述 */
  description?: string;

  // ==================== 权限控制 ====================
  /** 是否需要认证 */
  requiresAuth?: boolean;
  /** 是否忽略认证 */
  ignoreAuth?: boolean;
  /** 需要的权限 */
  permission?: string | string[];
  /** 需要的角色 */
  roles?: string[];

  // ==================== 缓存与显示 ====================
  /** 是否缓存页面（配合 keep-alive） */
  keepAlive?: boolean;
  /** 是否在标签页显示 */
  tabAffix?: boolean;
  /** 面包屑配置 */
  breadcrumb?: boolean | Array<{ label: string; path: string }>;

  // ==================== 外部链接 ====================
  /** 是否外部链接 */
  external?: boolean;
  /** 打开方式 */
  target?: "_blank" | "_self" | "_parent" | "_top";

  // ==================== 自定义渲染（优先级：layout > wrapper > render > component） ====================
  /** 布局组件 - 包裹页面的布局组件 */
  layout?: string;
  /** 包装器组件 - 包裹页面内容 */
  wrapper?: string;
  /** 自定义渲染组件 */
  render?: string;
  /** Slot 名称 */
  slot?: string;
  /** 自定义渲染函数（高级场景） */
  renderFn?: (props: { route: RouteLocationNormalized }) => VNode;

  // ==================== 自定义元信息 ====================
  /** 扩展字段 */
  [key: string]: unknown;
}

/**
 * 路由记录（扩展）- 支持自定义 meta 和子路由
 */
export interface AppRouteRecordRaw extends Omit<RouteRecordRaw, "meta" | "name" | "children"> {
  /** 路由名称 */
  name?: RouteRecordName;
  /** 路由元信息 */
  meta?: RouteMeta;
  /** 子路由 */
  children?: AppRouteRecordRaw[];
  /** 组件（支持异步导入） */
  component?: RouteRecordRaw["component"];
}

/**
 * 路由守卫类型
 */
export type RouteGuard = (
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
  next: NavigationGuardNext,
) => unknown;

/**
 * 异步路由守卫类型
 */
export type AsyncRouteGuard = (
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
  next: NavigationGuardNext,
) => Promise<void>;

/**
 * 路由守卫配置 - 支持多种守卫类型
 */
export interface GuardConfig {
  /** 全局前置守卫 - 导航开始前调用 */
  beforeEach?: AsyncRouteGuard | AsyncRouteGuard[];
  /** 全局后置守卫 - 导航完成后调用 */
  afterEach?: RouteGuard | RouteGuard[];
  /** 解析守卫 - 路由解析后（组件加载前）调用 */
  beforeResolve?: AsyncRouteGuard | AsyncRouteGuard[];
}

/**
 * 路由历史模式
 */
export type RouterHistoryMode = "hash" | "html5" | "memory";

/**
 * 路由创建选项
 */
export interface CreateRouterOptions {
  /** 历史模式 - 默认 html5 */
  history?: RouterHistoryMode;
  /** 基础路径 */
  base?: string;
  /** 初始路由记录 */
  routes?: AppRouteRecordRaw[];
  /** 路由守卫配置 */
  guards?: GuardConfig;
  /** 公共路由路径（未登录时重定向） */
  publicPath?: string;
  /** 登录页面路径 */
  loginPath?: string;
  /** 404 页面路径 */
  notFoundPath?: string;
  /** 是否严格模式 */
  strict?: boolean;
  /** 敏感信息匹配 */
  sensitive?: boolean;
}

/**
 * 动态路由选项
 */
export interface DynamicRouteOptions {
  /** 父路由名称 */
  parentName?: string;
  /** 是否覆盖已存在 */
  overwrite?: boolean;
  /** 是否立即生效 */
  immediate?: boolean;
}

/**
 * 路由解析器配置 - 用于多库适配
 */
export interface ResolverConfig {
  /** 库名称 */
  libraryName: "yd-admin" | "ant-design-vue" | "element-plus" | "other";
  /** 组件前缀 */
  componentPrefix?: string;
  /** 额外解析规则 */
  extraRules?: Array<{
    test: (name: string) => boolean;
    resolve: (name: string) => { name: string; from: string };
  }>;
}

/**
 * 路由解析结果
 */
export interface ResolverResult {
  /** 导入名称 */
  importName: string;
  /** 导入路径 */
  path: string;
}

// (RouteContentRenderer, RenderPriority, RouterBuildOptions, RouteNavigateResult, RenderContext removed — zero references outside types.ts)

// 重新导出 Vue Router 类型
export type {
  Router,
  RouteRecordRaw,
  NavigationGuardNext,
  RouteLocationNormalized,
  RouteRecordName,
};
