/**
 * locales/index.ts 测试 — 真实 vue-i18n 路径（本项目已安装 vue-i18n）：
 * t/tc 插值、changeLocale/setLocale/setupI18n/registerLazyLocale、dt/nf 格式化。
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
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
  resolveNestedKey,
} from "../src/locales";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("supportedLocales / eagerMessages", () => {
  test("supportedLocales lists zh-CN / zh-Hant / en-US", () => {
    expect(supportedLocales).toEqual([
      { label: "简体中文", value: "zh-CN" },
      { label: "繁體中文", value: "zh-Hant" },
      { label: "English", value: "en-US" },
    ]);
  });

  test("eagerMessages 仅预装默认语言 zh-CN（T2.5：其余语言按需懒装载）", () => {
    expect(Object.keys(eagerMessages)).toEqual(["zh-CN"]);
    const zh = eagerMessages["zh-CN"] as Record<string, Record<string, string>>;
    expect((zh["modal"] as Record<string, string>)["confirm"]).toBe("确定");
  });
});

describe("D8 语言包（源文件层校验——T2.5 后 eagerMessages 不再含全量语言）", () => {
  /** 扁平化成 dot-path key 集合（与 `scripts/check-locales.js` 同一口径） */
  function flatKeys(obj: Record<string, unknown>, prefix = ""): Set<string> {
    const keys = new Set<string>();
    for (const [k, v] of Object.entries(obj)) {
      const path = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === "object" && !Array.isArray(v)) {
        for (const sub of flatKeys(v as Record<string, unknown>, path)) keys.add(sub);
      } else {
        keys.add(path);
      }
    }
    return keys;
  }

  // 直接读语言包**源文件**：key 三向对齐是文件层不变量（check-locales 守卫同口径），
  // 不再经由 eagerMessages（T2.5 后它只含已装载语言）。
  // vitest 以仓库根为 cwd（import.meta.url 经 vite 转换后非 file 协议，不可用于 fs）
  const langsDir = join(process.cwd(), "src", "locales", "langs");
  const loadLangFile = (name: string): Record<string, unknown> =>
    JSON.parse(readFileSync(join(langsDir, name), "utf8"));
  const langFiles = readdirSync(langsDir)
    .filter((f) => f.endsWith(".json"))
    .sort();

  const base = flatKeys(loadLangFile("zh-CN.json"));

  test("发现的语言包不止两个（守卫不再靠硬编码列表）", () => {
    expect(langFiles).toEqual(["en-US.json", "zh-CN.json", "zh-Hant.json"]);
  });

  test.each(langFiles)("%s 的 key 集合与 zh-CN 完全一致", (file) => {
    const keys = flatKeys(loadLangFile(file));
    expect([...base].filter((k) => !keys.has(k))).toEqual([]); // 缺
    expect([...keys].filter((k) => !base.has(k))).toEqual([]); // 多
  });

  test("zh-Hant 是繁体且**不照抄** zh-CN（抽查若干条）", () => {
    const hant = loadLangFile("zh-Hant.json") as Record<string, Record<string, string>>;
    expect(hant["common"]!["delete"]).toBe("刪除");
    expect(hant["common"]!["confirm"]).toBe("確認");
    expect(hant["common"]!["noData"]).toBe("暫無數據");
    // 插值占位符必须原样保留（机器转换最容易在这里出事）
    expect(hant["form"]!["input"]).toBe("請輸入{label}");
  });

  test("changeLocale('zh-Hant') 后 t() 解析出繁体（不是 key 原文、也不是简体）", async () => {
    try {
      await changeLocale("zh-Hant");
      expect(getCurrentLocale()).toBe("zh-Hant");
      expect(t("common.delete")).toBe("刪除");
      expect(t("form.input", { label: "名稱" })).toBe("請輸入名稱");
    } finally {
      // ⚠️ 语言状态是模块级共享的，必须还原 —— 否则后面的用例会读到 zh-Hant
      await changeLocale("zh-CN");
    }
    expect(getCurrentLocale()).toBe("zh-CN");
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
    await setLocale("en-US"); // T2.5：懒语言先装载再切换，需 await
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

  /**
   * 第九十二轮：`Intl` 的**第三个**抛错段 —— 非法 `options`。
   * 前两段（locale 标签、被格式化的 value）早已守住，但 `options` 直接来自消费者：
   * - `timeZone: "Mars/Phobos"` → `RangeError: Invalid time zone specified`
   * - `dateStyle: "nonsense"` → `RangeError: Value … out of range`
   * - `dateStyle` 与 `year` 混用 → `TypeError: Invalid option : option`
   * 构造失败不会被缓存，所以每次渲染都会重抛一次 —— 一个拼错的 `timeZone`
   * 足以让整块 UI 持续白屏。
   */
  test("dt 对非法 options 返回空串而不是抛 RangeError", () => {
    expect(() => dt(new Date(2025, 0, 15), { timeZone: "Mars/Phobos" }, "en-US")).not.toThrow();
    expect(dt(new Date(2025, 0, 15), { timeZone: "Mars/Phobos" }, "en-US")).toBe("");

    expect(() => dt(new Date(2025, 0, 15), { dateStyle: "nonsense" }, "en-US")).not.toThrow();
    expect(dt(new Date(2025, 0, 15), { dateStyle: "nonsense" }, "en-US")).toBe("");
  });

  test("nf 对非法 options 回退为原始数值字符串而不是抛错", () => {
    // `unit: "bogus"` 在构造期由 RangeError 拒绝
    expect(() =>
      nf(1.5, { style: "unit", unit: "bogus" } as Intl.NumberFormatOptions),
    ).not.toThrow();
    expect(nf(1.5, { style: "unit", unit: "bogus" } as Intl.NumberFormatOptions)).toBe("1.5");
  });

  test("正向对照：合法 options 仍然生效，且不受前一条失败影响", () => {
    expect(dt(new Date(2025, 0, 15), { month: "long" }, "en-US")).toBe("January");
    expect(nf(0.5, { style: "percent" }, "en-US")).toBe("50%");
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

  test("honors a non-default defaultLocale", async () => {
    const useSpy = vi.fn();
    const app = { use: useSpy } as unknown as App;
    // T2.5：非默认语言需先装载再切换，setupI18n 内部 await setLocale —— 测试须等它完成
    await setupI18n(app, { defaultLocale: "en-US" });
    expect(getCurrentLocale()).toBe("en-US");
    expect(t("modal.confirm")).toBe("Confirm");
    await changeLocale("zh-CN");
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

// ---------------------------------------------------------------------------
// 宿主 i18n 复用（`YdAdminPluginOptions.i18n`）
//
// 这个选项此前**声明了但实现里被丢弃**（`i18n: _i18n`）⇒ 传了静默无效，且
// `config-consumers` 守卫抓不到（它把 `i18n: _i18n` 这个解构当成「有读取点」）。
// 下面把这四条契约钉住：复用实例 / 只 merge 不替换 / 不重复安装 / 不擅自改宿主语言。
//
// ⚠️ 每个用例都 `vi.resetModules()` + 动态 import：`hostInstance` 是**模块级**单例，
//    复用同一实例会让上一个用例注册的宿主污染下一个（假绿）。
// ---------------------------------------------------------------------------
describe("setupI18n — 宿主 i18n 复用", () => {
  /** 最小宿主实例：`locale` 可读写、`t` 可辨识（返回 `host:` 前缀）、`merge` 记账 */
  function makeHost(locale = "zh-CN") {
    const merged = new Map<string, Record<string, unknown>>();
    const setCalls: string[] = [];
    const host = {
      global: {
        locale: { value: locale },
        t: (key: string) => `host:${key}`,
        mergeLocaleMessage: (l: string, messages: Record<string, unknown>) => {
          setCalls.push(`merge:${l}`);
          merged.set(l, { ...(merged.get(l) ?? {}), ...messages });
        },
        // 诱饵：本库**不得**用它（替换语义会清掉宿主同语言的既有文案）
        setLocaleMessage: (l: string) => {
          setCalls.push(`replace:${l}`);
        },
      },
    };
    return { host, merged, setCalls };
  }

  const fresh = async () => {
    vi.resetModules();
    const mod = await import("../src/locales");
    // ⚠️ 模块顶部的 `void loadVueI18nModule()` 是**异步**的：`vi.resetModules()` 后
    //    立刻取 `ensureI18nInstance()` 会拿到 null（vue-i18n 还没 import 完），
    //    于是「自建实例」那条用例会假红。等它可用再往下走。
    await vi.waitFor(() => expect(mod.isI18nAvailable()).toBe(true));
    return mod;
  };

  test("复用宿主实例：t() 走宿主的翻译（不是本库 fallbackT）", async () => {
    const locales = await fresh();
    const { host } = makeHost();
    await locales.setupI18n({ use: vi.fn() } as unknown as App, { host });

    const inst = locales.getI18nInstance();
    expect(inst).not.toBeNull();
    // 宿主的 t 返回 `host:` 前缀 ⇒ 证明确实走宿主，而不是本库的 fallbackT
    expect(inst!.global.t("modal.confirm")).toBe("host:modal.confirm");
    expect(locales.t("modal.confirm")).toBe("host:modal.confirm");
  });

  test("语言包用 merge 注入（绝不替换宿主的同语言文案），且**不**重复 app.use", async () => {
    const locales = await fresh();
    const { host, merged, setCalls } = makeHost();
    const useSpy = vi.fn();
    await locales.setupI18n({ use: useSpy } as unknown as App, { host });

    // ① 只 merge、不 replace —— 用 setLocaleMessage 会把宿主 zh-CN 的文案整体清掉
    expect(setCalls.some((c) => c.startsWith("replace:"))).toBe(false);
    // ② 默认语言包真的进去了；T2.5 起其余语言不再预 merge，切换时经 ensureLocalePack 注入
    expect(locales.resolveNestedKey(merged.get("zh-CN")!, "modal.confirm")).toBe("确定");
    expect(merged.has("en-US")).toBe(false);
    // ③ 宿主已 `app.use` 过自己的实例 ⇒ 本库不得再装一次（否则两套 i18n 抢同一个 app）
    expect(useSpy).not.toHaveBeenCalled();
  });

  test("未显式传 locale ⇒ 沿用宿主语言；显式传 ⇒ 才覆盖", async () => {
    const locales = await fresh();
    const { host } = makeHost("fr-FR");
    // 不传 locale：宿主是 fr-FR 就必须保持 fr-FR
    await locales.setupI18n({ use: vi.fn() } as unknown as App, { host });
    expect(host.global.locale.value).toBe("fr-FR");
    expect(locales.getCurrentLocale()).toBe("fr-FR");
  });

  test("显式传 locale ⇒ 覆盖宿主语言（并同步 document.lang）", async () => {
    const locales = await fresh();
    const { host } = makeHost("fr-FR");
    await locales.setupI18n({ use: vi.fn() } as unknown as App, {
      host,
      defaultLocale: "en-US",
    });
    expect(host.global.locale.value).toBe("en-US");
    expect(locales.getCurrentLocale()).toBe("en-US");
    expect(document.documentElement.getAttribute("lang")).toBe("en-US");
  });

  test("changeLocale 也走宿主实例（语言状态与宿主共用一份）", async () => {
    const locales = await fresh();
    const { host, merged } = makeHost("zh-CN");
    await locales.setupI18n({ use: vi.fn() } as unknown as App, { host });

    await locales.changeLocale("en-US");
    expect(host.global.locale.value).toBe("en-US");
    expect(locales.resolveNestedKey(merged.get("en-US")!, "modal.confirm")).toBe("Confirm");
  });

  // ⚠️ 这条钉的是「宿主当前语言（哪怕非默认）必须真的被装载合并」：T2.5 前靠全量预 merge，
  //    现在靠 setupI18n 宿主路径里的 `await ensureLocalePack(当前语言)`。
  test("宿主语言是 zh-Hant ⇒ zh-Hant 的包也真的合并进去了（不是只认 zh-CN）", async () => {
    const locales = await fresh();
    const { host, merged } = makeHost("zh-Hant");
    await locales.setupI18n({ use: vi.fn() } as unknown as App, { host });

    expect(locales.resolveNestedKey(merged.get("zh-Hant")!, "common.delete")).toBe("刪除");
    // 默认语言包同样注入（宿主切回 zh-CN 随时可读）；en-US 在切换时才装载（见上一用例）
    expect(locales.resolveNestedKey(merged.get("zh-CN")!, "common.delete")).toBe("删除");
  });

  test("对照：不传 i18n ⇒ 仍是自建实例 + app.use（历史行为不变）", async () => {
    const locales = await fresh();
    const useSpy = vi.fn();
    await locales.setupI18n({ use: useSpy } as unknown as App);
    expect(useSpy).toHaveBeenCalledTimes(1);
    // 自建实例没有 `host:` 前缀 —— 与上面第一条形成对照
    expect(locales.t("modal.confirm")).toBe("确定");
  });
});
