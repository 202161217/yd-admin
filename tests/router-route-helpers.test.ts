/**
 * route-helpers 测试 — 菜单转路由、权限检查与面包屑生成。
 */
import { describe, test, expect } from "vite-plus/test";
import {
  menuToRoutes,
  requiresAuth,
  hasPermission,
  generateBreadcrumbs,
  filterMenuItems,
} from "../src/router/utils/route-helpers";
import type { AppMenuItem } from "../src/router/types";

const menu: AppMenuItem[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    path: "/dashboard",
    permission: "dash:view",
  },
  {
    key: "sys",
    label: "System",
    children: [
      { key: "user", label: "Users", path: "users" },
      { key: "role", label: "Roles", path: "roles", hidden: true },
    ],
  },
];

describe("menuToRoutes", () => {
  test("converts menu items with keepAlive meta", () => {
    const routes = menuToRoutes(menu);
    expect(routes).toHaveLength(2);

    const dash = routes[0];
    expect(dash.path).toBe("/dashboard");
    expect(dash.name).toBe("dashboard");
    expect(dash.meta).toMatchObject({
      title: "Dashboard",
      keepAlive: true,
      permission: "dash:view",
    });

    const sys = routes[1];
    expect(sys.path).toBe("/sys");
    // hidden 子菜单被 menuToRoutes 跳过
    expect(sys.children).toHaveLength(1);
    expect(sys.children![0]).toMatchObject({ path: "/sys/users", name: "user" });
  });

  test("keepAlive can be disabled", () => {
    const routes = menuToRoutes(menu, { keepAlive: false });
    expect(routes[0].meta.keepAlive).toBe(false);
  });

  test("basePath joins child paths", () => {
    const routes = menuToRoutes(menu, { basePath: "/app" });
    expect(routes[0].path).toBe("/app/dashboard");
  });

  test("userPermissions filter menu items", () => {
    const routes = menuToRoutes(menu, {
      userPermissions: { permissions: ["other"] },
    });
    // dashboard 无权限 → 被过滤；sys 无权限要求 → 保留
    expect(routes.map((r) => r.name)).toEqual(["sys"]);
  });

  test("filterMenuItems is re-exported", () => {
    const filtered = filterMenuItems([
      { key: "a", label: "A", hidden: true },
      { key: "b", label: "B" },
    ] as unknown as Parameters<typeof filterMenuItems>[0]);
    expect(filtered.map((i) => i.key)).toEqual(["b"]);
  });
});

describe("requiresAuth", () => {
  test("defaults to true and honors requiresAuth=false", () => {
    expect(requiresAuth({ path: "/x" })).toBe(true);
    expect(requiresAuth({ path: "/x", meta: { requiresAuth: false } })).toBe(false);
    expect(requiresAuth({ path: "/x", meta: { requiresAuth: true } })).toBe(true);
  });
});

describe("hasPermission", () => {
  test("returns true without meta constraints", () => {
    expect(hasPermission({ path: "/x" })).toBe(true);
  });

  test("checks permission strings and arrays", () => {
    const route = { path: "/x", meta: { permission: "a:view" } };
    expect(hasPermission(route, { permissions: ["a:view"] })).toBe(true);
    expect(hasPermission(route, { permissions: ["b:view"] })).toBe(false);
    expect(hasPermission(route)).toBe(false);

    const multi = { path: "/x", meta: { permission: ["a:view", "b:view"] } };
    expect(hasPermission(multi, { permissions: ["b:view"] })).toBe(true);
  });

  test("checks roles when no permission is set", () => {
    const route = { path: "/x", meta: { roles: ["admin"] } };
    expect(hasPermission(route, { roles: ["admin"] })).toBe(true);
    expect(hasPermission(route, { roles: ["user"] })).toBe(false);

    const multi = { path: "/x", meta: { roles: ["admin", "super"] } };
    expect(hasPermission(multi, { roles: ["user"] })).toBe(false);
    expect(hasPermission(multi, { roles: ["super"] })).toBe(true);
  });

  test("permission takes precedence over roles", () => {
    const route = { path: "/x", meta: { permission: "a", roles: ["admin"] } };
    expect(hasPermission(route, { permissions: ["a"], roles: [] })).toBe(true);
    expect(hasPermission(route, { permissions: [], roles: ["admin"] })).toBe(false);
  });
});

describe("generateBreadcrumbs", () => {
  const routes = [
    {
      path: "/",
      name: "Home",
      meta: { title: "首页" },
      children: [
        {
          path: "users",
          name: "Users",
          meta: { title: "用户管理" },
          children: [{ path: "detail", name: "UserDetail" }],
        },
      ],
    },
  ];

  test("builds the full parent chain", () => {
    expect(generateBreadcrumbs(routes, "/users/detail")).toEqual([
      { label: "首页", path: "/" },
      { label: "用户管理", path: "/users" },
      { label: "UserDetail", path: "/users/detail" },
    ]);
  });

  test("stops at exact match", () => {
    expect(generateBreadcrumbs(routes, "/users")).toEqual([
      { label: "首页", path: "/" },
      { label: "用户管理", path: "/users" },
    ]);
  });

  test("falls back to name and normalized path", () => {
    const bare = [{ path: "list/", name: "List" }];
    expect(generateBreadcrumbs(bare, "/list")).toEqual([{ label: "List", path: "/list" }]);
  });

  test("returns the root chain when nothing deeper matches", () => {
    expect(generateBreadcrumbs(routes, "/nope")).toEqual([{ label: "首页", path: "/" }]);
  });
});
