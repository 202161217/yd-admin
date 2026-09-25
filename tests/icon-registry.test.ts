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

// ── K1：命名风格归一 + 补齐的内置图标 ──

describe("icon registry — 命名风格归一（K1）", () => {
  test("camel 名可查到 kebab 键（chevron-up → chevronUp）", () => {
    expect(getIcon("chevron-up")).not.toBe("");
    expect(getIcon("chevron-up")).toBe(getIcon("chevronUp"));
  });

  test("kebab 名可查到 camel 键（arrow-left → arrowLeft）", () => {
    expect(getIcon("arrow-left")).toBe(getIcon("arrowLeft"));
    expect(getIcon("arrow-left")).toContain("<path");
  });

  test("精确键优先，归一化只兜底", () => {
    // check 是精确键；不会有别的变体改写它
    expect(getIcon("check")).toContain("M20 6L9 17");
  });

  test("彻底不存在的名字仍返回空串", () => {
    expect(getIcon("definitely-not-an-icon")).toBe("");
    expect(getIcon("")).toBe("");
  });

  test("注册表新增的 5 个内置图标可命中（K1 修复项）", () => {
    for (const name of ["calendar", "download", "hash", "tool", "clock"]) {
      expect(getIcon(name)).toMatch(/<(path|rect|circle|line|polyline)/);
    }
  });
});
