/**
 * locales/index.ts 测试 — 真实 vue-i18n 路径（本项目已安装 vue-i18n）：
 * t/tc 插值、changeLocale/setLocale/setupI18n/registerLazyLocale、dt/nf 格式化。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import type { App } from "vue";
import {
  supportedLocales,
  eagerMessages,
  getI18nInstance,
  isI18nAvailable,
  getCurrentLocale,
  t,
  tc,
  dt,
  nf,
  changeLocale,
  setLocale,
  setupI18n,
  registerLazyLocale,
} from "../src/locales";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("supportedLocales / eagerMessages", () => {
  test("supportedLocales lists zh-CN and en-US", () => {
    expect(supportedLocales).toEqual([
      { label: "简体中文", value: "zh-CN" },
      { label: "English", value: "en-US" },
    ]);
  });

  test("eagerMessages loads both locale files with nested keys", () => {
    expect(eagerMessages["zh-CN"]).toBeDefined();
    expect(eagerMessages["en-US"]).toBeDefined();
    const zh = eagerMessages["zh-CN"] as Record<string, Record<string, string>>;
    expect((zh["modal"] as Record<string, string>)["confirm"]).toBe("确定");
  });
});

describe("i18n 实例", () => {
  test("vue-i18n is available in this environment", () => {
    expect(isI18nAvailable()).toBe(true);
  });

  test("getI18nInstance returns a created instance", () => {
    const inst = getI18nInstance();
    expect(inst).not.toBeNull();
    expect(inst!.global).toBeDefined();
  });

  test("default export is the i18n instance getter", async () => {
    const mod = await import("../src/locales");
    expect(typeof mod.default).toBe("function");
    expect(mod.default()).toBe(getI18nInstance());
  });
});

describe("getCurrentLocale / setLocale", () => {
  test("defaults to zh-CN", () => {
    expect(getCurrentLocale()).toBe("zh-CN");
  });

  test("setLocale switches the current locale and html lang", async () => {
    setLocale("en-US");
    expect(getCurrentLocale()).toBe("en-US");
    expect(document.documentElement.getAttribute("lang")).toBe("en-US");
    await changeLocale("zh-CN");
  });
});

describe("t 翻译", () => {
  test("resolves eager messages", () => {
    expect(t("modal.confirm")).toBe("确定");
  });

  test("interpolates params", () => {
    expect(t("schemaForm.required", { label: "姓名" })).toBe("姓名为必填项");
  });

  test("returns the raw key for unknown keys", () => {
    expect(t("no.such.key")).toBe("no.such.key");
  });

  test("interpolates placeholders in a raw key", () => {
    expect(t("missing.{name}", { name: "X" })).toBe("missing.X");
  });
});

describe("tc 复数翻译", () => {
  test("uses the .other selector for choice !== 1", () => {
    expect(tc("modelSelector", 2)).toBe("其他");
  });

  test("uses the .one selector and falls back to raw key", () => {
    expect(tc("modelSelector", 1)).toBe("modelSelector.one");
  });

  test("falls back to raw key for unknown plural bases", () => {
    expect(tc("no.such", 0)).toBe("no.such.other");
  });
});

describe("dt / nf 格式化", () => {
  test("dt formats with the current locale", () => {
    expect(dt(new Date(2025, 0, 15))).toBe("2025/1/15");
  });

  test("dt honors an explicit locale", () => {
    expect(dt(new Date(2025, 0, 15), undefined, "en-US")).toBe("1/15/2025");
  });

  test("dt honors DateTimeFormat options", () => {
    expect(dt(new Date(2025, 0, 15), { year: "numeric", month: "long" }, "en-US")).toBe(
      "January 2025",
    );
  });

  test("nf formats numbers with grouping", () => {
    expect(nf(1234567.89, undefined, "en-US")).toBe("1,234,567.89");
  });

  test("nf honors NumberFormat options", () => {
    expect(nf(0.256, { style: "percent" }, "en-US")).toBe("26%");
  });
});

describe("changeLocale 切换语言", () => {
  test("switches to an eager locale and updates html lang", async () => {
    await changeLocale("en-US");
    expect(getCurrentLocale()).toBe("en-US");
    expect(t("modal.confirm")).toBe("Confirm");
    expect(document.documentElement.getAttribute("lang")).toBe("en-US");
    await changeLocale("zh-CN");
  });

  test("switching to the same locale is a no-op", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    await changeLocale("en-US");
    await changeLocale("en-US");
    expect(getCurrentLocale()).toBe("en-US");
    expect(warnSpy).not.toHaveBeenCalled();
    await changeLocale("zh-CN");
  });

  test("unknown locale logs a warning and keeps the current locale", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    await changeLocale("xx-XX");
    expect(getCurrentLocale()).toBe("zh-CN");
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("[yd-admin:locale]"),
      "Locale 'xx-XX' not found",
    );
  });

  test("uses a registered lazy locale loader", async () => {
    const loader = vi.fn().mockResolvedValue({ greet: "bonjour" });
    registerLazyLocale("fr-FR", loader);
    await changeLocale("fr-FR");
    expect(loader).toHaveBeenCalledTimes(1);
    expect(getCurrentLocale()).toBe("fr-FR");
    expect(t("greet")).toBe("bonjour");
    expect(document.documentElement.getAttribute("lang")).toBe("fr-FR");
    await changeLocale("zh-CN");
  });
});

describe("setupI18n 初始化", () => {
  test("registers messages, installs the plugin and sets the locale", () => {
    const useSpy = vi.fn();
    const app = { use: useSpy } as unknown as App;
    void setupI18n(app, { defaultLocale: "zh-CN" });
    expect(useSpy).toHaveBeenCalledTimes(1);
    expect(getCurrentLocale()).toBe("zh-CN");
    expect(t("modal.confirm")).toBe("确定");
  });

  test("honors a non-default defaultLocale", () => {
    const useSpy = vi.fn();
    const app = { use: useSpy } as unknown as App;
    void setupI18n(app, { defaultLocale: "en-US" });
    expect(getCurrentLocale()).toBe("en-US");
    expect(t("modal.confirm")).toBe("Confirm");
    void changeLocale("zh-CN");
  });

  test("installs a missing-key warning handler in dev", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const useSpy = vi.fn();
    const app = { use: useSpy } as unknown as App;
    void setupI18n(app);
    t("zzz.missing");
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("[yd-admin:locale]"),
      expect.stringContaining("Missing locale key: 'zzz.missing'"),
    );
  });
});
