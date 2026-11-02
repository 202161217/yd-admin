/**
 * use-menu 测试 — 权限过滤、后端字段映射、路由生成、面包屑/查找、搜索与扁平化。
 */
import { describe, test, expect } from "vite-plus/test";
import {
  filterMenuItems,
  mapMenuItems,
  menuToRoutes,
  getBreadcrumbPaths,
  findMenuItem,
  findMenuPath,
  searchMenuItems,
  flattenMenuItems,
} from "../src/composables/use-menu";
import type { MenuItem, UserPermissions } from "../src/components/layout/layout/layout-types";

function makeMenu(): MenuItem[] {
  return [
    {
      key: "dashboard",
      label: "仪表盘",
      path: "/dashboard",
    },
    {
      key: "system",
      label: "系统",
      path: "/system",
      children: [
        { key: "users", label: "用户管理", path: "/system/users", permission: "system:user" },
        { key: "roles", label: "角色管理", path: "/system/roles", roles: ["admin"] },
        { key: "logs", label: "日志", path: "/system/logs", hidden: true },
      ],
    },
    { key: "secret", label: "机密", path: "/secret", hidden: true },
  ];
}

describe("filterMenuItems", () => {
  test("returns [] for nullish input", () => {
    expect(filterMenuItems(null as unknown as MenuItem[])).toEqual([]);
    expect(filterMenuItems(undefined as unknown as MenuItem[])).toEqual([]);
  });

  test("keeps all items without userPermissions", () => {
    const items = makeMenu();
    const result = filterMenuItems(items);
    expect(result.map((i) => i.key)).toEqual(["dashboard", "system"]);
    expect(result[1].children?.length).toBe(2);
  });

  test("skips hidden items recursively", () => {
    const items = makeMenu();
    const result = filterMenuItems(items);
    expect(result.some((i) => i.key === "secret")).toBe(false);
    const system = result.find((i) => i.key === "system")!;
    expect(system.children!.some((c) => c.key === "logs")).toBe(false);
  });

  test("drops a parent when all children are filtered out", () => {
    const items: MenuItem[] = [
      {
        key: "parent",
        label: "父级",
        children: [{ key: "child", label: "子级", permission: "only:perm" }],
      },
    ];
    const result = filterMenuItems(items, { permissions: ["other:perm"] });
    expect(result).toEqual([]);
  });

  test("permission matches when ANY requested permission is owned", () => {
    const items: MenuItem[] = [
      { key: "a", label: "A", permission: ["p1", "p2"] },
      { key: "b", label: "B", permission: "p3" },
    ];
    const result = filterMenuItems(items, { permissions: ["p2"] });
    expect(result.map((i) => i.key)).toEqual(["a"]);
  });

  test("role matches when ANY requested role is owned", () => {
    const items: MenuItem[] = [
      { key: "a", label: "A", roles: ["admin", "ops"] },
      { key: "b", label: "B", roles: ["guest"] },
    ];
    const result = filterMenuItems(items, { roles: ["ops"] });
    expect(result.map((i) => i.key)).toEqual(["a"]);
  });

  test("child with no permission/roles passes through", () => {
    const items: MenuItem[] = [
      { key: "open", label: "开放", permission: undefined, roles: undefined },
    ];
    const result = filterMenuItems(items, { permissions: [] });
    expect(result.map((i) => i.key)).toEqual(["open"]);
  });

  test("keeps async-children items (function is not treated as an empty parent)", () => {
    // ⚠️ 回归锚点：children 可以是异步加载函数（MenuItem 类型明示的联合分支）。
    // 旧实现对函数 children 走 Array.isArray → false → filteredChildren undefined
    // → 「过滤后为空的父级」分支，整项被静默丢弃。
    const loader = (): Promise<MenuItem[]> => Promise.resolve([{ key: "lazy", label: "懒加载" }]);
    const items: MenuItem[] = [
      { key: "lazy-menu", label: "懒加载菜单", children: loader },
      { key: "normal", label: "普通", children: [{ key: "child", label: "子级" }] },
    ];
    const kept = filterMenuItems(items);
    expect(kept.map((i) => i.key)).toEqual(["lazy-menu", "normal"]);
    expect(kept[0].children).toBe(loader); // 函数原样保留，交给 YdMenu 异步装载
    const keptWithPerms = filterMenuItems(items, { roles: ["admin"] });
    expect(keptWithPerms.map((i) => i.key)).toEqual(["lazy-menu", "normal"]);
  });

  test("role-only filtering does not drop permission-gated items", () => {
    // 调用方只声明 roles 维度（如 layout-sidebar 没有 permissions 数据源）时，
    // 不得用空集校验 permission —— 否则声明了 permission 的项被静默清空
    const items: MenuItem[] = [
      { key: "a", label: "A", permission: "system:user" },
      { key: "b", label: "B", roles: ["admin"] },
    ];
    const result = filterMenuItems(items, { roles: ["admin"] });
    expect(result.map((i) => i.key)).toEqual(["a", "b"]);
    // 显式声明 permissions 维度后校验恢复
    const strict = filterMenuItems(items, { roles: ["admin"], permissions: [] });
    expect(strict.map((i) => i.key)).toEqual(["b"]);
  });

  test("search keeps async children and does not throw on them", () => {
    // ⚠️ 回归锚点：旧实现把函数 children 直接递归进 searchMenuItems，
    // for...of 对函数抛 TypeError —— 搜索栏一输入就崩。
    const loader = (): Promise<MenuItem[]> => Promise.resolve([{ key: "lazy", label: "懒加载" }]);
    const items: MenuItem[] = [{ key: "lazy-menu", label: "仪表", children: loader }];
    const result = searchMenuItems(items, "仪表");
    expect(result.map((i) => i.key)).toEqual(["lazy-menu"]);
    expect(result[0].children).toBe(loader);
  });
});

describe("mapMenuItems", () => {
  test("returns [] for non-array input", () => {
    expect(mapMenuItems(undefined as unknown as Record<string, unknown>[])).toEqual([]);
    expect(mapMenuItems(null as unknown as Record<string, unknown>[])).toEqual([]);
  });

  test("maps with default field mapping", () => {
    const raw = [
      { id: 1, name: "首页", icon: "Home", path: "/home", order: 2 },
      { id: 2, name: "关于", path: "/about", order: 1 },
    ];
    const result = mapMenuItems(raw);
    expect(result).toEqual([
      expect.objectContaining({ key: "2", label: "关于", path: "/about" }),
      expect.objectContaining({ key: "1", label: "首页", path: "/home", icon: "Home" }),
    ]);
    expect(result[0].raw).toBe(raw[1]);
    expect(result[0].raw!.order).toBe(1);
  });

  test("sorts by order field with non-numeric fallback to 0", () => {
    const raw = [
      { id: "a", name: "A" },
      { id: "b", name: "B", order: 10 },
      { id: "c", name: "C", order: -5 },
    ];
    const result = mapMenuItems(raw);
    expect(result.map((i) => i.key)).toEqual(["c", "a", "b"]);
  });

  test("applies custom field mapping", () => {
    const raw = [{ menuId: "m1", title: "标题", iconUrl: "/icon.svg", routePath: "/x" }];
    const result = mapMenuItems(raw, {
      id: "menuId",
      name: "title",
      icon: "iconUrl",
      path: "routePath",
    });
    expect(result[0]).toEqual(
      expect.objectContaining({ key: "m1", label: "标题", icon: "/icon.svg", path: "/x" }),
    );
  });

  test("prefers image as icon when icon is absent", () => {
    const raw = [{ id: "a", name: "A", image: "https://cdn/x.png" }];
    const result = mapMenuItems(raw);
    expect(result[0].icon).toBe("https://cdn/x.png");
  });

  test("keeps component-name icon when icon is a URL", () => {
    const raw = [{ id: "a", name: "A", icon: "/assets/a.svg", image: "https://cdn/x.png" }];
    const result = mapMenuItems(raw);
    expect(result[0].icon).toBe("/assets/a.svg");
  });

  test("applies i18n translate to label", () => {
    const raw = [{ id: "a", name: "menu.home" }];
    const result = mapMenuItems(raw, undefined, (key) => `[${key}]`);
    expect(result[0].label).toBe("[menu.home]");
  });

  test("applies filterFn and drops filtered items", () => {
    const raw = [
      { id: "keep", name: "保留" },
      { id: "drop", name: "丢弃" },
    ];
    const result = mapMenuItems(raw, undefined, undefined, (item) => item.id === "keep");
    expect(result.map((i) => i.key)).toEqual(["keep"]);
  });

  test("maps children sorted by order and undefined when empty", () => {
    const raw = [
      {
        id: "parent",
        name: "父级",
        children: [
          { id: "c1", name: "子1", order: 2 },
          { id: "c2", name: "子2", order: 1 },
        ],
      },
    ];
    const result = mapMenuItems(raw);
    expect(result[0].children!.map((c) => c.key)).toEqual(["c2", "c1"]);
  });

  test("filters out children rejected by filterFn and clears empty children", () => {
    const raw = [
      {
        id: "parent",
        name: "父级",
        children: [
          { id: "keep", name: "保留" },
          { id: "drop", name: "丢弃" },
        ],
      },
    ];
    const result = mapMenuItems(raw, undefined, undefined, (item) => item.id !== "drop");
    expect(result[0].children).toEqual([expect.objectContaining({ key: "keep" })]);
  });

  test("stringifies non-string name and key", () => {
    const raw = [{ id: 42, name: 123 }];
    const result = mapMenuItems(raw);
    expect(result[0].key).toBe("42");
    expect(result[0].label).toBe(123);
  });

  test("disabled defaults to false", () => {
    const result = mapMenuItems([{ id: "a", name: "A" }]);
    expect(result[0].disabled).toBe(false);
  });
});

describe("menuToRoutes", () => {
  test("converts flat items to routes with meta", () => {
    const items: MenuItem[] = [
      { key: "home", label: "首页", path: "/home", icon: "Home", permission: "p1", roles: ["r1"] },
    ];
    const routes = menuToRoutes(items);
    expect(routes[0]).toEqual({
      path: "/home",
      name: "home",
      meta: {
        title: "首页",
        icon: "Home",
        hidden: false,
        permission: "p1",
        roles: ["r1"],
      },
    });
  });

  test("uses /key when path is empty", () => {
    const routes = menuToRoutes([{ key: "no-path", label: "无路径" }]);
    expect(routes[0].path).toBe("/no-path");
  });

  test("joins basePath and child path", () => {
    const items: MenuItem[] = [
      {
        key: "parent",
        label: "父级",
        path: "/parent",
        children: [{ key: "child", label: "子级", path: "/child" }],
      },
    ];
    const routes = menuToRoutes(items, "/root");
    expect(routes[0].path).toBe("/root/parent");
    expect((routes[0].children as Record<string, unknown>[])[0].path).toBe("/root/parent/child");
  });

  test("normalizes double slashes and trailing slash", () => {
    const routes = menuToRoutes([{ key: "a", label: "A", path: "/a/" }], "/root/");
    expect(routes[0].path).toBe("/root/a");
  });

  test("skips hidden items", () => {
    const routes = menuToRoutes([{ key: "h", label: "隐藏", path: "/h", hidden: true }]);
    expect(routes).toEqual([]);
  });

  test("icon in meta only when it is a string", () => {
    const routes = menuToRoutes([
      { key: "obj", label: "对象图标", path: "/obj", icon: { component: "X" } },
    ]);
    expect(routes[0].meta).toEqual(expect.objectContaining({ icon: undefined }));
  });
});

describe("breadcrumb & lookup helpers", () => {
  test("getBreadcrumbPaths returns ancestor chain", () => {
    const items = makeMenu();
    expect(getBreadcrumbPaths(items, "users").map((i) => i.key)).toEqual(["system", "users"]);
  });

  test("getBreadcrumbPaths returns [] for missing key", () => {
    expect(getBreadcrumbPaths(makeMenu(), "nope")).toEqual([]);
  });

  test("findMenuItem finds nested item", () => {
    const item = findMenuItem(makeMenu(), "roles");
    expect(item?.key).toBe("roles");
    expect(item?.label).toBe("角色管理");
  });

  test("findMenuItem returns undefined when missing", () => {
    expect(findMenuItem(makeMenu(), "nope")).toBeUndefined();
  });

  test("findMenuPath returns ancestor chain", () => {
    expect(findMenuPath(makeMenu(), "users").map((i) => i.key)).toEqual(["system", "users"]);
  });
});

describe("searchMenuItems", () => {
  test("empty query returns filtered items", () => {
    const result = searchMenuItems(makeMenu(), "   ");
    expect(result.map((i) => i.key)).toEqual(["dashboard", "system"]);
  });

  test("matches label case-insensitively and keeps children", () => {
    const result = searchMenuItems(makeMenu(), "仪表");
    expect(result.map((i) => i.key)).toEqual(["dashboard"]);
  });

  test("parent matched via child search keeps only matched children", () => {
    const result = searchMenuItems(makeMenu(), "用户管理");
    expect(result.map((i) => i.key)).toEqual(["system"]);
    const system = result[0];
    expect(system.children!.map((c) => c.key)).toEqual(["users"]);
  });

  test("keeps original children when parent matches but children do not", () => {
    const result = searchMenuItems(makeMenu(), "系统");
    const system = result.find((i) => i.key === "system")!;
    expect(system.children!.length).toBe(3);
  });

  test("respects hidden and permission filters", () => {
    const items: MenuItem[] = [
      { key: "a", label: "可见", path: "/a", hidden: true },
      { key: "b", label: "受限", path: "/b", permission: "b:perm" },
      { key: "c", label: "开放", path: "/c" },
    ];
    const result = searchMenuItems(items, "见", { permissions: [] });
    expect(result.map((i) => i.key)).toEqual([]);
    const result2 = searchMenuItems(items, "开放", { permissions: [] });
    expect(result2.map((i) => i.key)).toEqual(["c"]);
  });
});

describe("flattenMenuItems", () => {
  test("flattens tree in pre-order", () => {
    const items = makeMenu();
    expect(flattenMenuItems(items).map((i) => i.key)).toEqual([
      "dashboard",
      "system",
      "users",
      "roles",
      "logs",
      "secret",
    ]);
  });

  test("handles empty input", () => {
    expect(flattenMenuItems([])).toEqual([]);
  });
});

describe("permission edge cases", () => {
  test("permission matching is case-sensitive", () => {
    const items: MenuItem[] = [{ key: "a", label: "A", permission: "System:User" }];
    const result = filterMenuItems(items, { permissions: ["system:user"] });
    expect(result).toEqual([]);
  });

  test("permissions array via Set semantics", () => {
    const perms: UserPermissions = { permissions: ["x", "y", "x"], roles: ["r", "r"] };
    const items: MenuItem[] = [
      { key: "a", label: "A", permission: ["x", "z"] },
      { key: "b", label: "B", roles: ["r"] },
    ];
    expect(filterMenuItems(items, perms).map((i) => i.key)).toEqual(["a", "b"]);
  });
});
