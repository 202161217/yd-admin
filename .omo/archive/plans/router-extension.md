# 路由扩展方案

## 需求确认

- ✅ 扩展现有路由机制
- ✅ 提供动态路由方法
- ✅ 支持配置路由守卫
- ✅ 提供好支持能力
- ✅ 支持组件库用户方便适配兼容

---

## 设计目标

### 核心能力

1. **静态路由注册** - 基础路由定义
2. **动态路由注册** - 运行时添加/移除路由
3. **路由守卫系统** - 全局/单路由守卫
4. **权限集成** - 与现有 MenuItem permission/roles 集成
5. **多库适配** - 抽象层支持不同 UI 库

### 设计原则

- **渐进式** - 可以单独使用基础功能，也可以使用完整功能
- **可扩展** - 守卫、中间件、解析器都可扩展
- **类型安全** - 完整 TypeScript 类型定义
- **与现有系统兼容** - 复用 `MenuItem`, `UserPermissions` 类型

---

## 文件结构

```
src/
├── router/                          # 新增目录
│   ├── index.ts                     # 主入口，导出所有
│   ├── types.ts                     # 路由相关类型定义
│   ├── create-router.ts             # 路由创建工厂
│   ├── guards/                      # 路由守卫
│   │   ├── index.ts                 # 守卫入口
│   │   ├── auth.ts                 # 认证守卫
│   │   ├── permission.ts           # 权限守卫
│   │   └── loading.ts              # 加载状态守卫
│   ├── plugins/                     # 中间件/插件
│   │   ├── index.ts
│   │   └── meta.ts                 # Meta 处理插件
│   ├── composables/                # 组合式函数
│   │   ├── index.ts
│   │   ├── use-route.ts            # 路由实例
│   │   ├── use-dynamic-route.ts    # 动态路由
│   │   ├── use-route-guard.ts      # 守卫管理
│   │   └── use-resolve.ts          # 解析器管理
│   └── utils/                       # 工具函数
│       ├── index.ts
│       └── route-helpers.ts        # 路由辅助函数
```

---

## 类型设计

### 路由选项

```typescript
// src/router/types.ts

import type {
  RouteRecordRaw,
  Router,
  NavigationGuardNext,
  RouteLocationNormalized,
} from "vue-router";
import type { VNode } from "vue";
import type { MenuItem, UserPermissions } from "../components/layout/layout/layout-types.js";

/** 路由元信息扩展 */
export interface RouteMeta {
  /** 页面标题 */
  title?: string;
  /** 页面图标 */
  icon?: string;
  /** 是否需要认证 */
  requiresAuth?: boolean;
  /** 是否忽略认证 */
  ignoreAuth?: boolean;
  /** 需要的权限 */
  permission?: string | string[];
  /** 需要的角色 */
  roles?: string[];
  /** 是否缓存页面 */
  keepAlive?: boolean;
  /** 是否在标签页显示 */
  tabAffix?: boolean;
  /** 面包屑 */
  breadcrumb?: boolean;
  /** 外部链接 */
  external?: boolean;
  /** 打开方式 */
  target?: "_blank" | "_self" | "_parent" | "_top";
  /** 布局组件 */
  layout?: string;
  /** 包装器组件 - 包裹页面内容 */
  wrapper?: string;
  /** 自定义渲染组件 */
  render?: string;
  /** Slot 名称 */
  slot?: string;
  /** 自定义渲染函数（用于高级场景） */
  renderFn?: (props: { route: RouteLocationNormalized }) => VNode;
  /** 自定义元信息 */
  [key: string]: unknown;
}

/** 路由记录（扩展） */
export interface AppRouteRecordRaw extends Omit<RouteRecordRaw, "meta"> {
  meta?: RouteMeta;
  children?: AppRouteRecordRaw[];
}

/** 路由守卫类型 */
export type RouteGuard = (
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
  next: NavigationGuardNext,
) => unknown;

/** 异步路由守卫 */
export type AsyncRouteGuard = (
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
  next: NavigationGuardNext,
) => Promise<void>;

/** 路由守卫配置 */
export interface GuardConfig {
  /** 全局前置守卫 */
  beforeEach?: AsyncRouteGuard | AsyncRouteGuard[];
  /** 全局后置守卫 */
  afterEach?: RouteGuard | RouteGuard[];
  /** 路由变更前 */
  beforeResolve?: AsyncRouteGuard | AsyncRouteGuard[];
  /** 路由离开 */
  beforeLeave?: AsyncRouteGuard | AsyncRouteGuard[];
}

/** 路由创建选项 */
export interface CreateRouterOptions {
  /** 路由历史模式 */
  history?: "hash" | "html5" | "memory";
  /** 基础路径 */
  base?: string;
  /** 路由记录 */
  routes?: AppRouteRecordRaw[];
  /** 路由守卫配置 */
  guards?: GuardConfig;
  /** 公共路由路径（用于重定向） */
  publicPath?: string;
  /** 登录页面路径 */
  loginPath?: string;
  /** 404 页面路径 */
  notFoundPath?: string;
}

/** 动态路由选项 */
export interface DynamicRouteOptions {
  /** 父路由名称 */
  parentName?: string;
  /** 是否覆盖已存在 */
  overwrite?: boolean;
  /** 是否立即生效 */
  immediate?: boolean;
}

/** 路由表来源 */
export type RouteSource = MenuItem[] | AppRouteRecordRaw[];

/** 路由解析器配置 */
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
```

---

## 核心 API 设计

### createRouter - 路由工厂

```typescript
// src/router/create-router.ts

import {
  createRouter as vueCreateRouter,
  createWebHistory,
  createWebHashHistory,
} from "vue-router";
import type { CreateRouterOptions, AppRouteRecordRaw } from "./types";
import { setupGuards } from "./guards";

/**
 * 创建应用路由器
 */
export function createRouter(options: CreateRouterOptions): Router {
  const { history = "html5", base = "/", routes = [], guards = {} } = options;

  // 创建历史模式
  const createHistory = history === "hash" ? createWebHashHistory : createWebHistory;

  // 创建路由实例
  const router = vueCreateRouter({
    history: createHistory(base),
    routes,
    scrollBehavior: (to, from, savedPosition) => {
      if (savedPosition) {
        return savedPosition;
      }
      return { top: 0 };
    },
  });

  // 设置守卫
  setupGuards(router, guards);

  return router;
}
```

### useDynamicRoute - 动态路由管理

```typescript
// src/router/composables/use-dynamic-route.ts

import { ref, computed } from "vue";
import type { Router } from "vue-router";
import type { AppRouteRecordRaw, DynamicRouteOptions } from "../types";

const routerInstance = ref<Router | null>(null);

/**
 * 注册动态路由
 */
export function addRoute(route: AppRouteRecordRaw, options: DynamicRouteOptions = {}): boolean {
  if (!routerInstance.value) {
    console.warn("[useDynamicRoute] Router not initialized");
    return false;
  }

  const { parentName, overwrite = false } = options;

  try {
    if (parentName) {
      routerInstance.value.addRoute(parentName, route);
    } else {
      if (overwrite) {
        routerInstance.value.addRoute(route);
      } else {
        // 检查是否已存在
        const existing = routerInstance.value.getRoutes().find((r) => r.name === route.name);
        if (!existing) {
          routerInstance.value.addRoute(route);
        }
      }
    }
    return true;
  } catch (error) {
    console.error("[useDynamicRoute] Failed to add route:", error);
    return false;
  }
}

/**
 * 批量注册动态路由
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
 */
export function removeRoute(name: string): boolean {
  if (!routerInstance.value) return false;
  try {
    routerInstance.value.removeRoute(name);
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
 * 设置路由实例
 */
export function setRouter(router: Router) {
  routerInstance.value = router;
}
```

### useRouteGuard - 守卫管理

```typescript
// src/router/composables/use-route-guard.ts

import type { AsyncRouteGuard, GuardConfig } from "../types";

const guards = ref<GuardConfig>({});

/**
 * 注册全局守卫
 */
export function registerGuard(guard: AsyncRouteGuard, type: keyof GuardConfig): void {
  const current = guards.value[type];
  if (Array.isArray(current)) {
    guards.value[type] = [...current, guard];
  } else {
    guards.value[type] = guard;
  }
}

/**
 * 取消注册守卫
 */
export function unregisterGuard(guard: AsyncRouteGuard, type: keyof GuardConfig): void {
  const current = guards.value[type];
  if (Array.isArray(current)) {
    guards.value[type] = current.filter((g) => g !== guard);
  }
}
```

### useRouteContent - 自定义路由渲染内容

```typescript
// src/router/composables/use-route-content.ts

import { h, shallowRef, computed } from "vue";
import type { RouteLocationNormalized } from "vue-router";
import type { VNode } from "vue";
import type { RouteMeta } from "../types";

/**
 * 路由渲染优先级: layout > wrapper > render > component
 */
export type RenderPriority = ["layout", "wrapper", "render", "component"];

/**
 * 渲染上下文
 */
interface RenderContext {
  route: RouteLocationNormalized;
  component?: any;
  slots?: Record<string, (props: any) => VNode>;
}

/**
 * 路由内容渲染器
 */
export interface RouteContentRenderer {
  /** 渲染优先级 */
  priority: RenderPriority;
  /** 解析渲染组件 */
  resolve: (ctx: RenderContext) => VNode | null;
  /** 获取渲染配置 */
  getMeta: () => RouteMeta;
  /** 自定义渲染函数 */
  renderFn?: (props: { route: RouteLocationNormalized }) => VNode;
}

/**
 * 路由内容管理器
 */
export function useRouteContent() {
  const renderers = shallowRef<Map<string, RouteContentRenderer>>(new Map());

  /**
   * 注册路由渲染器
   */
  function registerRenderer(name: string, renderer: RouteContentRenderer): void {
    renderers.value.set(name, renderer);
  }

  /**
   * 注销路由渲染器
   */
  function unregisterRenderer(name: string): void {
    renderers.value.delete(name);
  }

  /**
   * 根据路由获取渲染结果
   */
  function resolveContent(route: RouteLocationNormalized): VNode | null {
    const meta = route.meta as RouteMeta;
    const renderersMap = renderers.value;

    // 按优先级解析渲染
    for (const level of ["layout", "wrapper", "render", "component"] as RenderPriority) {
      const renderer = renderersMap.get(level);
      if (renderer) {
        const result = renderer.resolve({
          route,
          component: route.matched[0]?.components?.default,
        });
        if (result) return result;
      }
    }

    // 默认使用 renderFn
    if (meta.renderFn) {
      return meta.renderFn({ route });
    }

    return null;
  }

  /**
   * 获取路由的自定义 slot
   */
  function getSlot(name: string, props: any = {}): VNode | null {
    return () => h("div", { class: `route-slot-${name}`, ...props });
  }

  return {
    renderers: computed(() => renderers.value),
    registerRenderer,
    unregisterRenderer,
    resolveContent,
    getSlot,
  };
}
```

### MenuItem 转 Route 转换

```typescript
// src/router/utils/route-helpers.ts

import type { MenuItem, UserPermissions } from "../../components/layout/layout/layout-types.js";
import type { AppRouteRecordRaw } from "../types";
import { filterMenuItems } from "../../composables/index.js";

/**
 * 将 MenuItem 数组转换为路由记录
 */
export function menuToRoutes(
  items: MenuItem[],
  options: {
    basePath?: string;
    parentName?: string;
    userPermissions?: UserPermissions;
  } = {},
): AppRouteRecordRaw[] {
  const { basePath = "", parentName, userPermissions } = options;

  // 过滤菜单项
  const filteredItems = userPermissions ? filterMenuItems(items, userPermissions) : items;

  return filteredItems.map((item) => {
    const route: AppRouteRecordRaw = {
      path: item.path || item.key,
      name: item.key,
      meta: {
        title: item.label,
        icon: item.icon,
        permission: item.permission,
        roles: item.roles,
        keepAlive: true,
        ...(typeof item.route === "object" ? item.route : {}),
      },
    };

    // 递归处理子路由
    if (item.children && item.children.length > 0) {
      route.children = menuToRoutes(item.children, {
        basePath: `${basePath}/${route.path}`,
        parentName: item.key,
        userPermissions,
      });
    }

    return route;
  });
}
```

---

## 多库适配方案

### Resolver 扩展

```typescript
// src/resolver/index.ts (扩展)

export function createMultiLibraryResolver(configs: ResolverConfig[]): ComponentResolverFunc {
  return (componentName: string): ResolverResult | undefined => {
    for (const config of configs) {
      const prefix = config.componentPrefix || "Yd";

      if (componentName.startsWith(prefix)) {
        return {
          name: componentName,
          from: `yd-admin`,
        };
      }
    }
    return undefined;
  };
}
```

### 使用示例

```typescript
// apps/demo/src/router/index.ts

import { createRouter, createWebHistory } from "vue-router";
import { YdAdminResolver } from "yd-admin/resolver";
import type { AppRouteRecordRaw } from "yd-admin";

// 静态路由
const staticRoutes: AppRouteRecordRaw[] = [
  {
    path: "/login",
    name: "Login",
    component: () => import("@/views/Login.vue"),
    meta: { title: "登录", ignoreAuth: true },
  },
];

// 动态路由（从菜单生成）
import { menuToRoutes } from "yd-admin";

const menuItems = [
  { key: "dashboard", label: "首页", path: "/dashboard" },
  {
    key: "system",
    label: "��统",
    children: [
      { key: "users", label: "用户", path: "/users" },
      { key: "roles", label: "角色", path: "/roles" },
    ],
  },
];

const dynamicRoutes = menuToRoutes(menuItems, {
  userPermissions: { roles: ["admin"], permissions: ["user:view"] },
});

// 创建路由
const router = createRouter({
  history: "html5",
  base: "/",
  routes: staticRoutes,
  guards: {
    beforeEach: async (to, from, next) => {
      // 认证检查
      const isLoggedIn = checkAuth();

      if (to.meta.requiresAuth && !isLoggedIn) {
        next({ name: "Login", query: { redirect: to.fullPath } });
      } else {
        next();
      }
    },
  },
});

// 动态添加路由
router.addRoute("Layout", dynamicRoutes);

export default router;
```

---

## 实施计划

### Wave 1: 基础架构 (Day 1)

1. 创建 `src/router/` 目录结构
2. 实现 `src/router/types.ts` - 类型定义
3. 实现 `src/router/create-router.ts` - 路由工厂
4. 实现 `src/router/types.ts` - 守卫类型

### Wave 2: 守卫系统 (Day 2)

1. 实现 `src/router/guards/auth.ts` - 认证守卫
2. 实现 `src/router/guards/permission.ts` - 权限守卫
3. 实现 `src/router/guards/loading.ts` - 加载状态守卫
4. 实现守卫安装逻辑

### Wave 3: 组合式函数 (Day 3)

1. 实现 `src/router/composables/use-dynamic-route.ts`
2. 实现 `src/router/composables/use-route-guard.ts`
3. 实现 `src/router/composables/use-resolve.ts`
4. 更新 `src/composables/index.ts` 导出

### Wave 4: 工具函数 (Day 4)

1. 实现 `src/router/utils/route-helpers.ts` - menuToRoutes
2. 实现路由匹配工具
3. 实现面包屑生成工具

### Wave 5: 集成与导出 (Day 5)

1. 更新 `src/router/index.ts` 主入口
2. 更新 `src/index.ts` 导出路由模块
3. 编写使用文档
4. 更新 Demo 示例

---

## 兼容性保证

### 现有系统兼容

- ✅ 复用 `MenuItem` 类型
- ✅ 复用 `UserPermissions` 类型
- ✅ 复用 `filterMenuItems` composable
- ✅ 保持 `data-theme` 主题切换

### Vue Router 兼容

- ✅ 完整导出 Vue Router 类型
- ✅ 支持 Vue Router 全部 API
- ✅ 向后兼容 Vue Router 4

### 打包兼容

- ✅ Tree-shaking 支持
- ✅ 按需导入
- ✅ ESM/CJS 双格式
