/**
 * use-dynamic-route 测试 — 路由实例注册与动态增删。
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import {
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
} from "../src/router/composables/use-dynamic-route";
import { logger } from "../src/utils/logger";

function makeRouter(overrides: Record<string, unknown> = {}) {
  return {
    addRoute: vi.fn(),
    removeRoute: vi.fn(),
    getRoutes: vi.fn(() => []),
    currentRoute: { name: "Home", fullPath: "/home" },
    push: vi.fn(),
    replace: vi.fn(),
    ...overrides,
  };
}

describe("use-dynamic-route", () => {
  beforeEach(() => {
    setRouter(makeRouter() as never);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("setRouter and getRouterInstance round-trip", () => {
    const router = makeRouter() as never;
    setRouter(router);
    const instance = getRouterInstance();
    expect(instance).toBeTruthy();
    // ref 会包装 reactive proxy，因此比较具体属性
    expect((instance as never as { push: unknown }).push).toBe(
      (router as never as { push: unknown }).push,
    );
  });

  test("addRoute warns and returns false without a router", () => {
    const warnSpy = vi.spyOn(logger.router, "warn").mockImplementation(() => {});
    setRouter(null as never);
    expect(addRoute({ path: "/a", name: "A" })).toBe(false);
    expect(warnSpy).toHaveBeenCalledWith("Router not initialized");
  });

  test("addRoute adds a top-level route", () => {
    const router = makeRouter();
    setRouter(router as never);
    expect(addRoute({ path: "/a", name: "A" })).toBe(true);
    expect(router.addRoute).toHaveBeenCalledWith(expect.objectContaining({ name: "A" }));
  });

  test("addRoute adds under a parent name", () => {
    const router = makeRouter();
    setRouter(router as never);
    expect(addRoute({ path: "child", name: "C" }, { parentName: "Parent" })).toBe(true);
    expect(router.addRoute).toHaveBeenCalledWith("Parent", expect.objectContaining({ name: "C" }));
  });

  test("addRoute overwrite=true always adds", () => {
    const router = makeRouter({ getRoutes: vi.fn(() => [{ name: "A" }]) });
    setRouter(router as never);
    expect(addRoute({ path: "/a", name: "A" }, { overwrite: true })).toBe(true);
    expect(router.addRoute).toHaveBeenCalledTimes(1);
  });

  test("addRoute skips existing names without overwrite", () => {
    const router = makeRouter({ getRoutes: vi.fn(() => [{ name: "A" }]) });
    setRouter(router as never);
    expect(addRoute({ path: "/a", name: "A" })).toBe(true);
    expect(router.addRoute).not.toHaveBeenCalled();
  });

  test("addRoute catches errors", () => {
    const errorSpy = vi.spyOn(logger.router, "error").mockImplementation(() => {});
    const router = makeRouter({
      addRoute: vi.fn(() => {
        throw new Error("boom");
      }),
    });
    setRouter(router as never);
    expect(addRoute({ path: "/a", name: "A" })).toBe(false);
    expect(errorSpy).toHaveBeenCalled();
  });

  test("addRoutes counts successes", () => {
    const router = makeRouter();
    setRouter(router as never);
    expect(
      addRoutes([
        { path: "/a", name: "A" },
        { path: "/b", name: "B" },
      ]),
    ).toBe(2);
    expect(router.addRoute).toHaveBeenCalledTimes(2);
  });

  test("removeRoute removes and handles errors", () => {
    const router = makeRouter();
    setRouter(router as never);
    expect(removeRoute("A")).toBe(true);
    expect(router.removeRoute).toHaveBeenCalledWith("A");

    const failing = makeRouter({
      removeRoute: vi.fn(() => {
        throw new Error("x");
      }),
    });
    setRouter(failing as never);
    expect(removeRoute("A")).toBe(false);

    setRouter(null as never);
    expect(removeRoute("A")).toBe(false);
  });

  test("getRoutes returns the router list or []", () => {
    const router = makeRouter({ getRoutes: vi.fn(() => [{ name: "A" }]) });
    setRouter(router as never);
    expect(getRoutes()).toEqual([{ name: "A" }]);

    setRouter(null as never);
    expect(getRoutes()).toEqual([]);
  });

  test("current route accessors", () => {
    const router = makeRouter();
    setRouter(router as never);
    expect(getCurrentRoute()).toEqual(router.currentRoute);
    expect(getCurrentPath()).toBe("/home");
    expect(getCurrentName()).toBe("Home");

    setRouter({ ...makeRouter(), currentRoute: { name: Symbol("sym"), fullPath: "/s" } } as never);
    expect(getCurrentName()).toBeUndefined();
  });

  test("push and replace navigate or no-op", () => {
    const router = makeRouter();
    setRouter(router as never);
    void push("/go", { q: "1" });
    expect(router.push).toHaveBeenCalledWith({ path: "/go", query: { q: "1" } });
    void replace("/go");
    expect(router.replace).toHaveBeenCalledWith({ path: "/go" });

    setRouter(null as never);
    expect(push("/go")).toBeUndefined();
    expect(replace("/go")).toBeUndefined();
  });
});
