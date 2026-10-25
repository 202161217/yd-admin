/**
 * locales/index.ts 测试 — vue-i18n 不可用（SSR / 未安装）回退路径：
 * fallbackT 纯内存翻译、无实例时 changeLocale/setLocale/setupI18n 安全降级。
 */
import { describe, test, expect, vi, beforeAll } from "vite-plus/test";
import type { App } from "vue";

vi.doMock("vue-i18n", () => {
  throw new Error("vue-i18n not installed");
});

type LocalesModule = typeof import("../src/locales");
let locales: LocalesModule;

beforeAll(async () => {
  vi.resetModules();
  locales = await import("../src/locales");
});

describe("locales — vue-i18n 不可用回退", () => {
  test("reports i18n as unavailable", () => {
    expect(locales.isI18nAvailable()).toBe(false);
    expect(locales.getI18nInstance()).toBeNull();
    expect(locales.getCurrentLocale()).toBe("zh-CN");
  });

  test("t falls back to eager messages", () => {
    expect(locales.t("modal.confirm")).toBe("确定");
  });

  test("t interpolates params in the fallback path", () => {
    expect(locales.t("schemaForm.required", { label: "姓名" })).toBe("姓名为必填项");
  });

  test("t returns the raw key for unknown keys", () => {
    expect(locales.t("no.such.key")).toBe("no.such.key");
  });

  test("t interpolates placeholders in a raw key", () => {
    expect(locales.t("missing.{name}", { name: "X" })).toBe("missing.X");
    expect(locales.t("missing.{name}")).toBe("missing.{name}");
  });

  test("tc resolves the .other plural key", () => {
    expect(locales.tc("modelSelector", 2)).toBe("其他");
  });

  test("tc falls back to the raw plural key", () => {
    expect(locales.tc("modelSelector", 1)).toBe("modelSelector.one");
  });

  test("changeLocale is a safe no-op without an instance", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    await locales.changeLocale("en-US");
    expect(locales.getCurrentLocale()).toBe("zh-CN");
    expect(warnSpy).not.toHaveBeenCalled();
  });

  test("setLocale is a safe no-op without an instance", async () => {
    await locales.setLocale("en-US");
    expect(locales.getCurrentLocale()).toBe("zh-CN");
  });

  test("setupI18n returns early without installing the plugin", () => {
    const useSpy = vi.fn();
    const app = { use: useSpy } as unknown as App;
    void locales.setupI18n(app);
    expect(useSpy).not.toHaveBeenCalled();
  });

  test("registerLazyLocale stores a loader that is never used without an instance", async () => {
    const loader = vi.fn().mockResolvedValue({ greet: "bonjour" });
    locales.registerLazyLocale("fr-FR", loader);
    await locales.changeLocale("fr-FR");
    expect(loader).not.toHaveBeenCalled();
  });

  test("dt and nf still format without an instance", () => {
    expect(locales.dt(new Date(2025, 0, 15))).toBe("2025/1/15");
    expect(locales.nf(1234.5, undefined, "en-US")).toBe("1,234.5");
  });
});
