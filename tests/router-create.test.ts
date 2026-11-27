/**
 * create-router tests — router factory, default routes and guard installation.
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { createAppRouter, getDefaultRoutes, getNotFoundRoute } from "../src/router/create-router";
import { logger } from "../src/utils/logger";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const DummyCmp = { name: "DummyCmp", render: () => null };

describe("createAppRouter", () => {
  test("creates a router with memory history and routes", async () => {
    const router = createAppRouter({
      history: "memory",
      routes: [{ path: "/", component: DummyCmp, name: "Home" }],
    });
    expect(router).toBeDefined();
    await router.push("/");
    expect(router.currentRoute.value.name).toBe("Home");
  });

  test("html5 and hash history modes are supported", () => {
    expect(createAppRouter({ history: "html5" })).toBeDefined();
    expect(createAppRouter({ history: "hash" })).toBeDefined();
  });

  test("strict and sensitive options pass through", () => {
    expect(createAppRouter({ history: "memory", strict: true, sensitive: true })).toBeDefined();
  });
});

describe("default routes", () => {
  test("getDefaultRoutes returns the redirect route", () => {
    expect(getDefaultRoutes()).toEqual([
      { path: "/", redirect: "/dashboard", meta: { ignoreAuth: true } },
    ]);
  });

  test("getNotFoundRoute builds the catch-all", () => {
    expect(getNotFoundRoute()).toMatchObject({ path: "/:pathMatch(.*)*", redirect: "/404" });
    expect(getNotFoundRoute("/custom")).toMatchObject({ redirect: "/custom" });
  });
});

describe("guards", () => {
  test("beforeEach guard that calls next allows navigation", async () => {
    const nextSpy = vi.fn();
    const router = createAppRouter({
      history: "memory",
      routes: [{ path: "/", component: DummyCmp }],
      guards: {
        beforeEach: async (_to, _from, next) => {
          next();
        },
      },
    });
    router.beforeEach((_to, _from, next) => {
      nextSpy();
      next();
    });
    await router.push("/");
    expect(router.currentRoute.value.path).toBe("/");
  });

  test("guard chain stops once a guard decides", async () => {
    const calls: string[] = [];
    const router = createAppRouter({
      history: "memory",
      routes: [{ path: "/", component: DummyCmp }],
      guards: {
        beforeEach: [
          async (_to, _from, next) => {
            calls.push("first");
            next();
          },
          async (_to, _from, next) => {
            calls.push("second");
            next();
          },
        ],
      },
    });
    await router.push("/");
    expect(calls).toEqual(["first"]);
  });

  test("all guards run when none decide", async () => {
    const calls: string[] = [];
    const router = createAppRouter({
      history: "memory",
      routes: [{ path: "/", component: DummyCmp }],
      guards: {
        beforeEach: [
          async (_to, _from, _next) => {
            calls.push("first");
          },
          async (_to, _from, _next) => {
            calls.push("second");
          },
        ],
      },
    });
    await router.push("/");
    expect(calls).toEqual(["first", "second"]);
    expect(router.currentRoute.value.path).toBe("/");
  });

  test("afterEach guards run after navigation", async () => {
    const after = vi.fn();
    const router = createAppRouter({
      history: "memory",
      routes: [{ path: "/", component: DummyCmp }],
      guards: {
        afterEach: () => {
          after();
        },
      },
    });
    await router.push("/");
    expect(after).toHaveBeenCalled();
  });

  test("beforeResolve guards run during navigation", async () => {
    const resolve = vi.fn();
    const router = createAppRouter({
      history: "memory",
      routes: [{ path: "/", component: DummyCmp }],
      guards: {
        beforeResolve: async (_to, _from, next) => {
          resolve();
          next();
        },
      },
    });
    await router.push("/");
    expect(resolve).toHaveBeenCalled();
  });

  test("throwing guards log the error and abort navigation", async () => {
    const errorSpy = vi.spyOn(logger.router, "error").mockImplementation(() => {});
    const router = createAppRouter({
      history: "memory",
      routes: [{ path: "/", component: DummyCmp }],
      guards: {
        beforeEach: async () => {
          throw new Error("boom");
        },
      },
    });
    const failure = await router
      .push("/")
      .then(() => false)
      .catch(() => true);
    expect(failure).toBe(true);
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("Guard error"),
      expect.any(Error),
    );
  });

  test("stalled guards fall back to a redirect after 10s", async () => {
    const errorSpy = vi.spyOn(logger.router, "error").mockImplementation(() => {});
    vi.useFakeTimers();
    let calls = 0;
    const router = createAppRouter({
      history: "memory",
      routes: [
        { path: "/", component: DummyCmp },
        { path: "/target", component: DummyCmp },
      ],
      guards: {
        beforeEach: async (_to, _from, next) => {
          calls++;
          if (calls === 1) {
            await new Promise((resolve) => setTimeout(resolve, 20000));
          }
          next();
        },
      },
    });
    const pending = router.push("/target");
    await vi.advanceTimersByTimeAsync(10000);
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining("Guard timeout"));
    await vi.advanceTimersByTimeAsync(20000);
    await pending.catch(() => {});
    expect(router.currentRoute.value.path).toBe("/");
    expect(calls).toBe(2);
  });

  test("guards configured as single functions are applied", async () => {
    const single = vi.fn((_to, _from, next) => next());
    const router = createAppRouter({
      history: "memory",
      routes: [{ path: "/", component: DummyCmp }],
      guards: { beforeEach: single as never },
    });
    await router.push("/");
    expect(single).toHaveBeenCalled();
  });
});
