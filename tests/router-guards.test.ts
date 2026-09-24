/**
 * router guards 测试 — 认证、权限与角色守卫。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import {
  createAuthGuard,
  defaultAuthGuardOptions,
  createPermissionGuard,
  createRoleGuard,
} from "../src/router/guards";
import { logger } from "../src/utils/logger";

afterEach(() => {
  vi.restoreAllMocks();
});

function makeRoute(meta: Record<string, unknown> = {}) {
  return { meta, fullPath: "/secret", path: "/secret" };
}

describe("createAuthGuard", () => {
  test("passes when ignore returns true", async () => {
    const next = vi.fn();
    const guard = createAuthGuard({ checker: () => false, ignore: () => true });
    await guard(makeRoute() as never, {} as never, next);
    expect(next).toHaveBeenCalledWith();
  });

  test("passes when requiresAuth is false", async () => {
    const next = vi.fn();
    const guard = createAuthGuard({ checker: () => false });
    await guard(makeRoute({ requiresAuth: false }) as never, {} as never, next);
    expect(next).toHaveBeenCalledWith();
  });

  test("passes when ignoreAuth is set", async () => {
    const next = vi.fn();
    const guard = createAuthGuard({ checker: () => false });
    await guard(makeRoute({ ignoreAuth: true }) as never, {} as never, next);
    expect(next).toHaveBeenCalledWith();
  });

  test("passes when authenticated", async () => {
    const next = vi.fn();
    const guard = createAuthGuard({ checker: () => true });
    await guard(makeRoute() as never, {} as never, next);
    expect(next).toHaveBeenCalledWith();
  });

  test("redirects to the login page when not authenticated", async () => {
    const next = vi.fn();
    const guard = createAuthGuard({ checker: () => false, loginName: "Login" });
    await guard(makeRoute() as never, {} as never, next);
    expect(next).toHaveBeenCalledWith({ name: "Login", query: { redirect: "/secret" } });
  });

  test("supports async checkers", async () => {
    const next = vi.fn();
    const guard = createAuthGuard({ checker: async () => false });
    await guard(makeRoute() as never, {} as never, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ name: "Login" }));
  });

  test("default options use Login name", () => {
    expect(defaultAuthGuardOptions.loginName).toBe("Login");
    expect(defaultAuthGuardOptions.ignore?.(makeRoute({ ignoreAuth: true }) as never)).toBe(true);
  });
});

describe("createPermissionGuard", () => {
  test("passes without permission meta", async () => {
    const next = vi.fn();
    const guard = createPermissionGuard({ checker: () => true });
    await guard(makeRoute() as never, {} as never, next);
    expect(next).toHaveBeenCalledWith();
  });

  test("passes with an empty permission array", async () => {
    const next = vi.fn();
    const guard = createPermissionGuard({ checker: () => true });
    await guard(makeRoute({ permission: [] }) as never, {} as never, next);
    expect(next).toHaveBeenCalledWith();
  });

  test("allows access when checker passes", async () => {
    const next = vi.fn();
    const guard = createPermissionGuard({
      checker: (required, perms) => perms?.permissions?.includes(required as string) ?? false,
      getUserPermissions: () => ({ permissions: ["a:view"] }),
    });
    await guard(makeRoute({ permission: "a:view" }) as never, {} as never, next);
    expect(next).toHaveBeenCalledWith();
  });

  test("redirects to 403 when denied without user permissions configured", async () => {
    const warnSpy = vi.spyOn(logger.router, "warn").mockImplementation(() => {});
    const next = vi.fn();
    const guard = createPermissionGuard({ checker: () => false });
    await guard(makeRoute({ permission: "a:view" }) as never, {} as never, next);
    expect(warnSpy).toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith({ path: "/403" });
  });

  test("uses forbiddenName when provided", async () => {
    const next = vi.fn();
    const guard = createPermissionGuard({
      checker: () => false,
      forbiddenName: "Forbidden",
      getUserPermissions: () => Promise.resolve({ permissions: [] }),
    });
    await guard(makeRoute({ permission: "a" }) as never, {} as never, next);
    expect(next).toHaveBeenCalledWith({ name: "Forbidden" });
  });
});

describe("createRoleGuard", () => {
  test("passes when roles match", async () => {
    const next = vi.fn();
    const guard = createRoleGuard({
      checker: (required, perms) => required.some((r) => perms?.roles?.includes(r) ?? false),
      getUserPermissions: () => ({ roles: ["admin"] }),
    });
    await guard(makeRoute({ roles: ["admin"] }) as never, {} as never, next);
    expect(next).toHaveBeenCalledWith();
  });

  test("redirects when roles do not match", async () => {
    const next = vi.fn();
    const guard = createRoleGuard({
      checker: () => false,
      getUserPermissions: () => ({ roles: ["user"] }),
    });
    await guard(makeRoute({ roles: ["admin"] }) as never, {} as never, next);
    expect(next).toHaveBeenCalledWith({ path: "/403" });
  });

  test("passes without roles meta", async () => {
    const next = vi.fn();
    const guard = createRoleGuard({ checker: () => false });
    await guard(makeRoute() as never, {} as never, next);
    expect(next).toHaveBeenCalledWith();
  });
});
