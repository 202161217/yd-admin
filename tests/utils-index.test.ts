/**
 * utils/index.ts 工具函数测试：cn / generateId / debounce / throttle / deepClone / isEmptyObject。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import {
  THROTTLE_DEFAULTS,
  DEBOUNCE_DEFAULTS,
  cn,
  generateId,
  debounce,
  throttle,
  deepClone,
  isEmptyObject,
} from "../src/utils/index";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("节流/防抖默认值", () => {
  test("THROTTLE_DEFAULTS exposes the standard timings", () => {
    expect(THROTTLE_DEFAULTS).toEqual({
      default: 300,
      tooltip: 50,
      scroll: 100,
      resize: 200,
      input: 150,
    });
  });

  test("DEBOUNCE_DEFAULTS exposes the standard timings", () => {
    expect(DEBOUNCE_DEFAULTS).toEqual({
      default: 300,
      search: 400,
      resize: 300,
      form: 500,
    });
  });
});

describe("cn 类名合并", () => {
  test("joins strings and numbers", () => {
    expect(cn("a", "b", 3)).toBe("a b 3");
  });

  test("skips falsy values", () => {
    expect(cn("a", undefined, null, false, 0, "")).toBe("a");
  });

  test("flattens nested arrays recursively", () => {
    expect(cn(["a", ["b", ["c"]]], "d")).toBe("a b c d");
  });

  test("includes object keys with truthy values only", () => {
    expect(cn({ on: true, off: false }, "x")).toBe("on x");
  });

  test("returns an empty string for no inputs", () => {
    expect(cn()).toBe("");
  });
});

describe("generateId 唯一 ID", () => {
  test("uses the given prefix", () => {
    expect(generateId("node")).toMatch(/^node-[0-9a-z]+$/);
    expect(generateId()).toMatch(/^yd-[0-9a-z]+$/);
  });

  test("generates distinct ids", () => {
    const a = generateId();
    const b = generateId();
    expect(a).not.toBe(b);
  });

  test("pads small random bytes to two characters", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: () => new Uint8Array([0, 1, 255, 36]),
    });
    expect(generateId("p")).toBe("p-00017310");
  });
});

describe("debounce 防抖", () => {
  test("only runs once after the delay window", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const debounced = debounce(fn, 100);
    debounced(1);
    debounced(2);
    debounced(3);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(99);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(3);
  });

  test("cancel drops the pending call", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const debounced = debounce(fn, 100);
    debounced(1);
    debounced.cancel();
    vi.advanceTimersByTime(200);
    expect(fn).not.toHaveBeenCalled();
  });

  test("flush runs the pending call immediately", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const debounced = debounce(fn, 100);
    debounced(1);
    debounced.flush();
    expect(fn).toHaveBeenCalledWith(1);
    vi.advanceTimersByTime(200);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  test("flush without a pending call does nothing", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    debounce(fn, 100).flush();
    expect(fn).not.toHaveBeenCalled();
  });

  test("uses the default delay and preserves this", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const debounced = debounce(fn);
    const target = { x: 42 };
    debounced.call(target, "a");
    vi.advanceTimersByTime(DEBOUNCE_DEFAULTS.default);
    expect(fn).toHaveBeenCalledWith("a");
    expect(fn.mock.instances[0]).toBe(target);
  });
});

describe("throttle 节流", () => {
  test("runs immediately, blocks within the window, flushes the last call on trailing edge", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const throttled = throttle(fn, 100);
    throttled(1);
    throttled(2);
    throttled(3);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(1);
    // 窗口结束：窗口期内最后一次调用（3）被 trailing 补发，不丢终态
    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenCalledWith(3);
    throttled(4);
    expect(fn).toHaveBeenCalledTimes(3);
    expect(fn).toHaveBeenCalledWith(4);
  });

  test("uses the default limit", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const throttled = throttle(fn);
    throttled();
    vi.advanceTimersByTime(THROTTLE_DEFAULTS.default - 1);
    throttled();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  test("preserves this when invoked as a method", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const throttled = throttle(fn, 10);
    const target = { id: 7 };
    throttled.call(target);
    expect(fn.mock.instances[0]).toBe(target);
  });
});

describe("deepClone 深拷贝", () => {
  test("returns primitives and null unchanged", () => {
    expect(deepClone(42)).toBe(42);
    expect(deepClone("x")).toBe("x");
    expect(deepClone(null)).toBe(null);
    expect(deepClone(undefined)).toBe(undefined);
  });

  test("clones via structuredClone when available", () => {
    const src = { a: 1, b: { c: [1, 2] } };
    const out = deepClone(src);
    expect(out).toEqual(src);
    expect(out).not.toBe(src);
    expect(out.b).not.toBe(src.b);
  });

  test("falls back to a manual clone when structuredClone throws", () => {
    vi.stubGlobal("structuredClone", () => {
      throw new Error("DataCloneError");
    });
    const fn = () => 1;
    const src = { a: 1, fn };
    const out = deepClone(src) as { a: number; fn: () => number };
    expect(out).toEqual(src);
    expect(out).not.toBe(src);
    expect(out.fn).toBe(fn);
  });

  test("manual fallback clones Date, RegExp, Map, Set and arrays", () => {
    vi.stubGlobal("structuredClone", () => {
      throw new Error("DataCloneError");
    });
    const src = {
      date: new Date(2025, 0, 15),
      re: /ab+c/gi,
      arr: [1, [2, 3]],
      map: new Map([["k", { v: 1 }]]),
      set: new Set([1, 2]),
    };
    const out = deepClone(src) as typeof src;
    expect(out.date).toEqual(new Date(2025, 0, 15));
    expect(out.date).not.toBe(src.date);
    expect(out.re.source).toBe("ab+c");
    expect(out.re.flags).toBe("gi");
    expect(out.arr).toEqual([1, [2, 3]]);
    expect(out.arr[1]).not.toBe(src.arr[1]);
    expect(out.map.get("k")).toEqual({ v: 1 });
    expect(out.map.get("k")).not.toBe(src.map.get("k"));
    expect([...out.set]).toEqual([1, 2]);
  });

  test("manual fallback copies symbol keys", () => {
    vi.stubGlobal("structuredClone", () => {
      throw new Error("DataCloneError");
    });
    const sym = Symbol("s");
    const src = { [sym]: 1, a: 2 };
    const out = deepClone(src) as Record<symbol | string, number>;
    expect(out[sym]).toBe(1);
    expect(out.a).toBe(2);
  });

  test("manual fallback throws on circular references", () => {
    vi.stubGlobal("structuredClone", () => {
      throw new Error("DataCloneError");
    });
    const fn = () => 1;
    const src: Record<string, unknown> = { fn };
    src.self = src;
    expect(() => deepClone(src)).toThrow("Circular reference detected");
  });
});

describe("isEmptyObject", () => {
  test("returns true for empty objects", () => {
    expect(isEmptyObject({})).toBe(true);
  });

  test("returns false for objects with keys", () => {
    expect(isEmptyObject({ a: 1 })).toBe(false);
  });
});
