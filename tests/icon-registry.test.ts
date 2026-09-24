import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { registerIcon, getIcon, getIconRegistry } from "../src/components/base/icon/registry";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("icon registry — 读取", () => {
  test("getIcon returns built-in icons", () => {
    expect(getIcon("check")).toContain("<path");
    expect(getIcon("close")).toContain("<path");
  });

  test("getIcon returns empty string for unknown names", () => {
    expect(getIcon("does-not-exist")).toBe("");
  });
});

describe("icon registry — 注册", () => {
  test("registerIcon adds and retrieves a new icon", () => {
    registerIcon("custom-star", '<path d="M0 0"/>');
    expect(getIcon("custom-star")).toBe('<path d="M0 0"/>');
  });

  test("registerIcon ignores empty or non-string names", () => {
    expect(() => registerIcon("", "<path/>")).not.toThrow();
    expect(() => registerIcon(42 as unknown as string, "<path/>")).not.toThrow();
    expect(getIcon("")).toBe("");
  });

  test("registerIcon ignores non-string svg payloads", () => {
    registerIcon("bad", 42 as unknown as string);
    expect(getIcon("bad")).toBe("");
  });

  test("registerIcon rejects duplicate names with a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    registerIcon("check", '<path d="M0 0"/>');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("already exists"));
    expect(getIcon("check")).toContain("M20 6L9 17");
  });

  test("registerIcon rejects unsafe svg payloads", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    registerIcon("xss-script", "<script>alert(1)</script>");
    registerIcon("xss-href", '<a href="javascript:alert(1)">x</a>');
    registerIcon("xss-event", '<path onload="evil()"/>');
    expect(warn).toHaveBeenCalledTimes(3);
    expect(getIcon("xss-script")).toBe("");
    expect(getIcon("xss-href")).toBe("");
    expect(getIcon("xss-event")).toBe("");
  });

  test("registerIcon rejects registrations past the capacity limit", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const safe = '<path d="M0 0"/>';
    for (let i = 0; i < 500; i++) {
      registerIcon(`bulk-${i}`, safe);
    }
    const count = Object.keys(getIconRegistry()).length;
    registerIcon("one-more", safe);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("capacity limit"));
    expect(Object.keys(getIconRegistry()).length).toBe(count);
  });
});

describe("icon registry — 导出", () => {
  test("getIconRegistry returns a frozen copy", () => {
    const reg = getIconRegistry();
    expect(Object.isFrozen(reg)).toBe(true);
    expect(reg).not.toBe(getIconRegistry());
    expect(Object.keys(reg).length).toBeGreaterThan(50);
  });
});
