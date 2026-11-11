# YdRouter 路由管理

`YdRouter` 是命名空间导出（非默认导出），提供路由创建、守卫、动态路由管理和辅助工具，基于 Vue Router 构建。

## 导入方式

```typescript
import { YdRouter } from "yd-admin";

// 创建路由实例
const router = YdRouter.createAppRouter({
  history: "html5",
  routes: [...],
});
```

## 核心类型

### AppMenuItem

菜单项定义，用于配置侧边栏菜单与路由关联：

```typescript
interface AppMenuItem {
  key: string;             // 唯一标识
  label: string;           // 显示标题
  icon?: string;           // 图标名称
  path?: string;           // 路由路径
  children?: AppMenuItem[]; // 子菜单
  permission?: string | string[]; // 所需权限
  roles?: string[];        // 所需角色
  disabled?: boolean;      // 是否禁用
}
```

### AppRouteRecordRaw

扩展 Vue Router `RouteRecordRaw`，支持自定义元信息：

```typescript
interface AppRouteRecordRaw extends Omit<RouteRecordRaw, "meta" | "name" | "children"> {
  name?: RouteRecordName;
  meta?: RouteMeta;         // 自定义路由元信息
  children?: AppRouteRecordRaw[];
  component?: RouteRecordRaw["component"];
}
```

### RouteMeta

路由元信息，支持布局、权限、面包屑等：

```typescript
interface RouteMeta {
  // 基础信息
  title?: string;
  icon?: string;
  description?: string;

  // 权限控制
  requiresAuth?: boolean;
  ignoreAuth?: boolean;
  permission?: string | string[];
  roles?: string[];

  // 缓存与面包屑
  keepAlive?: boolean;
  breadcrumb?: boolean | Array<{ label: string; path: string }>;

  // 自定义渲染 (优先级: layout > wrapper > render > component)
  layout?: string;
  wrapper?: string;
  render?: string;
  renderFn?: (props: { route: RouteLocationNormalized }) => VNode;

  // 外部链接
  external?: boolean;
  target?: "_blank" | "_self" | "_parent" | "_top";

  [key: string]: unknown; // 扩展字段
}
```

### CreateRouterOptions

```typescript
interface CreateRouterOptions {
  history?: "hash" | "html5" | "memory"; // 历史模式，默认 html5
  base?: string;         // 基础路径
  routes?: AppRouteRecordRaw[];
  guards?: GuardConfig;  // 路由守卫配置
  loginPath?: string;    // 登录页路径
  strict?: boolean;      // 严格模式
  sensitive?: boolean;   // 大小写敏感
}
```

### GuardConfig

```typescript
interface GuardConfig {
  beforeEach?: AsyncRouteGuard | AsyncRouteGuard[];
  afterEach?: RouteGuard | RouteGuard[];
  beforeResolve?: AsyncRouteGuard | AsyncRouteGuard[];
}
```

## 路由工厂

### createAppRouter

创建配置化的 Vue Router 实例，支持历史模式、路由守卫链、超时保护等：

```typescript
import { YdRouter } from "yd-admin";
import type { AppRouteRecordRaw } from "yd-admin";

const routes: AppRouteRecordRaw[] = [
  {
    path: "/",
    redirect: "/dashboard",
    meta: { ignoreAuth: true },
  },
  {
    path: "/dashboard",
    component: () => import("./views/Dashboard.vue"),
    meta: { title: "仪表盘", requiresAuth: true },
  },
];

const router = YdRouter.createAppRouter({
  history: "hash",
  routes,
  guards: {
    beforeEach: [authGuard],
  },
});
```

守卫支持数组链式调用，单个守卫 10 秒超时自动 fallback，避免死锁。

### 辅助函数

```typescript
// 获取默认路由（/ -> /dashboard）
const defaultRoutes = YdRouter.getDefaultRoutes();

// 获取 404 路由
const notFoundRoute = YdRouter.getNotFoundRoute("/404");
```

## 路由守卫

### createAuthGuard

创建认证守卫：

```typescript
const authGuard = YdRouter.createAuthGuard({
  checker: () => !!localStorage.getItem("token"),
  loginName: "Login",   // 登录页路由名称
  ignore: (to) => to.meta?.ignoreAuth === true,
});
```

### createPermissionGuard

创建权限守卫（基于 route.meta.permission）：

```typescript
const permGuard = YdRouter.createPermissionGuard({
  checker: (required, userPerms) => {
    return required.some((p) => userPerms.permissions.includes(p));
  },
  getUserPermissions: () => store.getUserPermissions(),
  forbiddenName: "Forbidden",
});
```

### createRoleGuard

创建角色守卫（基于 route.meta.roles）：

```typescript
const roleGuard = YdRouter.createRoleGuard({
  checker: (required, userPerms) => {
    return required.some((r) => userPerms.roles.includes(r));
  },
  getUserPermissions: () => store.getUserPermissions(),
  forbiddenName: "Forbidden",
});
```

### 守卫链组合示例

```typescript
const router = YdRouter.createAppRouter({
  routes,
  guards: {
    beforeEach: [
      YdRouter.createAuthGuard({ checker: checkAuth }),
      YdRouter.createPermissionGuard({ checker: checkPerm, getUserPermissions }),
    ],
  },
});
```

## 动态路由管理

### setRouter / getRouterInstance

```typescript
// 应用入口设置路由实例
const router = YdRouter.createAppRouter({ routes });
YdRouter.setRouter(router);
app.use(router);

// 其他位置获取
const instance = YdRouter.getRouterInstance();
```

### addRoute / addRoutes

```typescript
// 动态添加单条路由
YdRouter.addRoute({
  path: "/new-page",
  component: () => import("./NewPage.vue"),
  meta: { title: "新页面" },
});

// 添加到指定父路由下
YdRouter.addRoute(childRoute, { parentName: "ParentLayout" });

// 批量添加
YdRouter.addRoutes([route1, route2, route3]);
```

### removeRoute

```typescript
YdRouter.removeRoute("NewPage");
```

### 查询路由

```typescript
// 获取所有注册路由
const allRoutes = YdRouter.getRoutes();

// 获取当前路由信息
const route = YdRouter.getCurrentRoute();
const path = YdRouter.getCurrentPath();
const name = YdRouter.getCurrentName();
```

### 编程式导航

```typescript
// 无需 router 实例即可导航
YdRouter.push("/dashboard", { tab: "overview" });
YdRouter.replace("/login");
```

## 路由辅助函数

```typescript
import { YdRouter } from "yd-admin";

// 菜单转路由
const routes = YdRouter.menuToRoutes(menuItems, {
  basePath: "/admin",
  userPermissions: { roles: ["admin"], permissions: ["user:view"] },
  keepAlive: true,
});

// 路由权限检查
if (YdRouter.hasPermission(route, userPermissions)) { ... }

// 路由认证检查
if (YdRouter.requiresAuth(route)) { ... }

// 生成面包屑
const crumbs = YdRouter.generateBreadcrumbs(allRoutes, currentPath);
```

## 完整示例

```typescript
import { createApp } from "vue";
import { createPinia } from "pinia";
import { YdRouter, YdAdmin } from "yd-admin";

const app = createApp(App);
const pinia = createPinia();

const router = YdRouter.createAppRouter({
  history: "hash",
  routes: [
    { path: "/login", component: () => import("./views/Login.vue") },
    {
      path: "/",
      component: () => import("./layouts/MainLayout.vue"),
      children: [
        { path: "dashboard", component: () => import("./views/Dashboard.vue") },
      ],
    },
  ],
  guards: {
    beforeEach: [
      YdRouter.createAuthGuard({
        checker: () => !!localStorage.getItem("token"),
        loginName: "Login",
      }),
    ],
  },
});

YdRouter.setRouter(router);

app.use(pinia);
app.use(router);
app.use(YdAdmin);
app.mount("#app");
```
