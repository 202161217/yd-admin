import { expect, test, describe, vi } from "vite-plus/test";
import { cn, generateId, debounce, throttle, deepClone, isEmptyObject } from "../src/utils";
import { isUrl, resolveGlobalComponent } from "../src/utils/icons";

describe("cn", () => {
  test("merges multiple class names", () => {
    expect(cn("foo", "bar", "baz")).toBe("foo bar baz");
  });

  test("filters out falsy values", () => {
    expect(cn("foo", undefined, null, false, "", "bar")).toBe("foo bar");
  });

  test("handles conditional classes", () => {
    const isActive = true;
    const isDisabled = false;
    expect(cn("base", isActive && "active", isDisabled && "disabled")).toBe("base active");
  });

  test("returns empty string for no classes", () => {
    expect(cn(undefined, null, false)).toBe("");
  });

  test("handles single class", () => {
    expect(cn("single")).toBe("single");
  });
});

describe("generateId", () => {
  test("creates unique ids", () => {
    const id1 = generateId();
    const id2 = generateId();
    expect(id1).not.toBe(id2);
  });

  test("uses default prefix", () => {
    const id = generateId();
    expect(id).toMatch(/^yd-/);
  });

  test("uses custom prefix", () => {
    const id = generateId("custom");
    expect(id).toMatch(/^custom-/);
  });

  test("generates random suffix", () => {
    const id1 = generateId("test");
    const id2 = generateId("test");
    const suffix1 = id1.split("-")[1];
    const suffix2 = id2.split("-")[1];
    expect(suffix1).not.toBe(suffix2);
  });
});

describe("debounce", () => {
  test("delays function execution", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const debounced = debounce(fn, 100);

    debounced();
    expect(fn).not.toHaveBeenCalled();

    vi.advanceTimersByTime(50);
    expect(fn).not.toHaveBeenCalled();

    vi.advanceTimersByTime(50);
    expect(fn).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  test("cancels previous call on rapid invocations", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const debounced = debounce(fn, 100);

    debounced();
    debounced();
    debounced();

    vi.advanceTimersByTime(150);
    expect(fn).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  test("passes arguments to the function", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const debounced = debounce(fn, 50);

    debounced("test", 123);
    vi.advanceTimersByTime(50);
    expect(fn).toHaveBeenCalledWith("test", 123);
    vi.useRealTimers();
  });

  test("uses default delay of 300ms", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const debounced = debounce(fn);

    debounced();
    vi.advanceTimersByTime(299);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});

describe("throttle", () => {
  test("executes immediately on first call", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const throttled = throttle(fn, 100);

    throttled();
    expect(fn).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  test("ignores calls within the limit", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const throttled = throttle(fn, 100);

    throttled();
    throttled();
    throttled();

    expect(fn).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  test("allows call after limit expires", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const throttled = throttle(fn, 100);

    throttled();
    vi.advanceTimersByTime(100);
    throttled();

    expect(fn).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  test("uses default limit of 300ms", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const throttled = throttle(fn);

    throttled();
    vi.advanceTimersByTime(299);
    throttled();
    expect(fn).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});

describe("deepClone", () => {
  test("clones primitive values", () => {
    expect(deepClone(42)).toBe(42);
    expect(deepClone("hello")).toBe("hello");
    expect(deepClone(true)).toBe(true);
    expect(deepClone(null)).toBe(null);
    expect(deepClone(undefined)).toBe(undefined);
  });

  test("clones arrays", () => {
    const arr = [1, 2, [3, 4]];
    const cloned = deepClone(arr);
    expect(cloned).toEqual(arr);
    expect(cloned).not.toBe(arr);
    expect(cloned[2]).not.toBe(arr[2]);
  });

  test("clones objects", () => {
    const obj = { a: 1, b: { c: 2 } };
    const cloned = deepClone(obj);
    expect(cloned).toEqual(obj);
    expect(cloned).not.toBe(obj);
    expect(cloned.b).not.toBe(obj.b);
  });

  test("clones Date objects", () => {
    const date = new Date("2024-01-01");
    const cloned = deepClone(date);
    expect(cloned).toEqual(date);
    expect(cloned).not.toBe(date);
    expect(cloned).toBeInstanceOf(Date);
  });

  test("clones Map objects", () => {
    const map = new Map([
      ["a", 1],
      ["b", 2],
    ]);
    const cloned = deepClone(map);
    expect(cloned).toEqual(map);
    expect(cloned).not.toBe(map);
    expect(cloned).toBeInstanceOf(Map);
  });

  test("clones Set objects", () => {
    const set = new Set([1, 2, 3]);
    const cloned = deepClone(set);
    expect(cloned).toEqual(set);
    expect(cloned).not.toBe(set);
    expect(cloned).toBeInstanceOf(Set);
  });
});

describe("isEmptyObject", () => {
  test("returns true for empty object", () => {
    expect(isEmptyObject({})).toBe(true);
  });

  test("returns false for non-empty object", () => {
    expect(isEmptyObject({ a: 1 })).toBe(false);
    expect(isEmptyObject({ key: "value" })).toBe(false);
  });
});

describe("isUrl", () => {
  test("detects https URLs", () => {
    expect(isUrl("https://example.com/icon.png")).toBe(true);
  });

  test("detects http URLs", () => {
    expect(isUrl("http://example.com/icon.png")).toBe(true);
  });

  test("detects /assets/ paths", () => {
    expect(isUrl("/assets/icon-abc123.png")).toBe(true);
  });

  test("detects /src/ paths", () => {
    expect(isUrl("/src/assets/icon.png")).toBe(true);
  });

  test("detects /images/ paths", () => {
    expect(isUrl("/images/logo.png")).toBe(true);
  });

  test("detects data:image URIs", () => {
    expect(isUrl("data:image/png;base64,iVBORw0KGgo=")).toBe(true);
  });

  test("returns false for component names", () => {
    expect(isUrl("YdIconHome")).toBe(false);
    expect(isUrl("home")).toBe(false);
    expect(isUrl("el-icon-user")).toBe(false);
  });

  test("returns false for empty string", () => {
    expect(isUrl("")).toBe(false);
  });

  test("returns false for relative paths not in allowed list", () => {
    expect(isUrl("./icon.png")).toBe(false);
    expect(isUrl("../icon.png")).toBe(false);
    expect(isUrl("icon.png")).toBe(false);
  });
});

describe("resolveGlobalComponent", () => {
  test("returns null for null appContext", () => {
    expect(resolveGlobalComponent(null, "TestIcon")).toBeNull();
  });

  test("looks up component in globalProperties.$ namespace", () => {
    const mockComp = { name: "TestIcon" };
    const appContext = {
      config: {
        globalProperties: {
          $: { TestIcon: mockComp },
        },
      },
    };
    expect(resolveGlobalComponent(appContext, "TestIcon")).toBe(mockComp);
  });

  test("looks up component in globalProperties directly (Vue 3.3+)", () => {
    const mockComp = { name: "TestIcon" };
    const appContext = {
      config: {
        globalProperties: {
          TestIcon: mockComp,
        },
      },
    };
    expect(resolveGlobalComponent(appContext, "TestIcon")).toBe(mockComp);
  });

  test("handles missing $ namespace gracefully", () => {
    const appContext = {
      config: {
        globalProperties: {} as Record<string, any>,
      },
    };
    expect(resolveGlobalComponent(appContext, "NonExistent")).toBeNull();
  });

  test("returns null for non-existent component", () => {
    const mockComp = { name: "RealIcon" };
    const appContext = {
      config: {
        globalProperties: {
          $: { RealIcon: mockComp },
        },
      },
    };
    expect(resolveGlobalComponent(appContext, "NonExistent")).toBeNull();
  });

  test("prefers $ namespace over direct properties", () => {
    const dollarComp = { name: "FromDollar" };
    const directComp = { name: "FromDirect" };
    const appContext = {
      config: {
        globalProperties: {
          $: { TestIcon: dollarComp },
          TestIcon: directComp,
        },
      },
    };
    // $ namespace takes precedence
    expect(resolveGlobalComponent(appContext, "TestIcon")).toBe(dollarComp);
  });
});
