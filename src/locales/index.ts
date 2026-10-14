/**
 * 国际化配置
 *
 * vue-i18n is an optional peer dependency. This module dynamically imports
 * it at load time so that the library works correctly even when vue-i18n
 * is not installed (falling back to raw translation keys).
 */

import type { App } from "vue";
import { logger } from "../utils/logger.js";

export type Locale = string;

// ── Eagerly load all locale messages at module init ──────────────────
const langModules = import.meta.glob("./langs/*.json", { eager: true });

function resolveMessages(): Record<string, Record<string, unknown>> {
  const result: Record<string, Record<string, unknown>> = {};
  for (const [path, mod] of Object.entries(langModules)) {
    const match = path.match(/\.\/langs\/(\w+-\w+)\.json$/);
    if (match) {
      result[match[1]!] = (mod as { default: Record<string, unknown> }).default;
    }
  }
  return result;
}

export const eagerMessages = resolveMessages();

// ── Lazy-loaded vue-i18n module ──────────────────────────────────────
type VueI18nModule = {
  createI18n: (options: Record<string, unknown>) => {
    global: {
      locale: { value: string };
      setLocaleMessage: (locale: string, messages: Record<string, unknown>) => void;
      mergeLocaleMessage: (locale: string, messages: Record<string, unknown>) => void;
      setMissingHandler: (handler: (locale: string, key: string) => void) => void;
      t: (key: string, params?: Record<string, unknown>) => string;
    };
    install: (app: unknown) => void;
  };
  useI18n: () => { t: (key: string, params?: Record<string, unknown>) => string };
};

/**
 * 宿主 i18n 实例的**最小能力面**（即 `YdAdminPluginOptions.i18n` 的形状）。
 *
 * 只声明本库**真正会调用**的三项。刻意**不含** `setLocaleMessage`：
 * 它是**替换**语义，用它注入本库语言包会把宿主同语言的既有文案整体清掉 ——
 * 正确的注入方式是 vue-i18n 的 `mergeLocaleMessage`。
 *
 * `locale` 声明为 `{ value: string }`（而非 `string`）：真实 vue-i18n（`legacy: false`）
 * 的 `global.locale` 就是可写 ref，且本库要能**读写**它才能与宿主保持同一份语言状态。
 * 传裸字符串时本库既读不到也写不了 —— 那种形状此前就不生效，这里不再假装支持。
 */
export interface HostI18n {
  global: {
    locale: { value: string };
    t: (key: string, params?: Record<string, unknown>) => string;
    mergeLocaleMessage: (locale: string, messages: Record<string, unknown>) => void;
  };
}

/** 本模块用到的 i18n 能力面 —— 自建实例与宿主适配器都满足 */
interface I18nLike {
  global: {
    locale: { value: string };
    t: (key: string, params?: Record<string, unknown>) => string;
    setLocaleMessage: (locale: string, messages: Record<string, unknown>) => void;
    mergeLocaleMessage: (locale: string, messages: Record<string, unknown>) => void;
    setMissingHandler: (handler: (locale: string, key: string) => void) => void;
  };
  install: (app: unknown) => void;
}

let vueI18nModule: VueI18nModule | null = null;
let moduleLoadAttempted = false;

async function loadVueI18nModule(): Promise<void> {
  if (moduleLoadAttempted) return;
  moduleLoadAttempted = true;
  try {
    vueI18nModule = (await import("vue-i18n")) as VueI18nModule;
  } catch {
    // vue-i18n not installed — leave as null
    vueI18nModule = null;
  }
}

void loadVueI18nModule();

// ── Fallback translator ──────────────────────────────────────────────
// Resolves translation from eagerMessages when vue-i18n is unavailable,
// so that consuming apps see human-readable text instead of raw keys.
export function resolveNestedKey(obj: Record<string, unknown>, key: string): unknown {
  return key.split(".").reduce<unknown>((cur, seg) => {
    if (cur && typeof cur === "object" && seg in (cur as Record<string, unknown>)) {
      return (cur as Record<string, unknown>)[seg];
    }
    return undefined;
  }, obj);
}

const fallbackT = (key: string, params?: Record<string, unknown>): string => {
  const locale = getCurrentLocale();
  const messages = eagerMessages[locale] ?? eagerMessages["zh-CN"];
  if (messages) {
    const val = resolveNestedKey(messages, key);
    if (typeof val === "string") {
      if (!params) return val;
      return val.replace(/\{(\w+)\}/g, (_, name) =>
        name in params ? String(params[name]) : `{${name}}`,
      );
    }
  }
  // Final fallback — return raw key
  if (!params) return key;
  return key.replace(/\{(\w+)\}/g, (_, name) =>
    name in params ? String(params[name]) : `{${name}}`,
  );
};

// ── i18n instance (created lazily when vue-i18n is available) ───────
let i18nInstance: I18nLike | null = null;
/** 宿主实例（经 {@link adaptHost} 归一化）。设置后**优先于**自建实例。 */
let hostInstance: I18nLike | null = null;

/**
 * 把宿主实例归一化成 {@link I18nLike}。
 *
 * 两处刻意的差异（都在下面写明原因）：
 * - `setLocaleMessage` → 转发到 `mergeLocaleMessage`：本库一律**合并**，绝不替换宿主文案；
 * - `setMissingHandler` → no-op：缺失 key 的告警策略归宿主，本库不接管；
 * - `install` → no-op：宿主实例已由业务方 `app.use()`，本库**不得重复安装**。
 */
function adaptHost(host: HostI18n): I18nLike {
  const { global } = host;
  return {
    global: {
      locale: global.locale,
      t: (key, params) => global.t(key, params),
      setLocaleMessage: (locale, messages) => global.mergeLocaleMessage(locale, messages),
      mergeLocaleMessage: (locale, messages) => global.mergeLocaleMessage(locale, messages),
      setMissingHandler: () => {},
    },
    install: () => {},
  };
}

function ensureI18nInstance(): I18nLike | null {
  // 宿主实例优先：本库与宿主共用同一份语言状态与翻译源
  if (hostInstance) return hostInstance;
  if (i18nInstance) return i18nInstance;
  if (!vueI18nModule) return null;

  i18nInstance = vueI18nModule.createI18n({
    globalInjection: true,
    legacy: false,
    locale: "zh-CN",
    messages: eagerMessages,
  });
  return i18nInstance;
}

/**
 * 支持的语言
 *
 * ⚠️ **新语言包落进 `langs/` 目录即被 `import.meta.glob` 自动加载**（见 `resolveMessages`），
 * 这里只需补一条 `label` / `value`；`scripts/check-locales.js` 也会自动把它纳入
 * key 一致性校验（**不再硬编码语言列表** —— 硬编码过就会漏掉新包）。
 *
 * `zh-Hant` 用**文字**子标签而不是地区子标签（`zh-TW` / `zh-HK`）：语言包由
 * 简体包按**字符级**转换（OpenCC `s2t`）生成，不含地区特定用词 —— 用文字标签
 * 才是对内容的准确描述。若将来针对某地区做人工校订，再另开一个地区包。
 */
export const supportedLocales = [
  { label: "简体中文", value: "zh-CN" },
  { label: "繁體中文", value: "zh-Hant" },
  { label: "English", value: "en-US" },
] as const;

export type SupportedLocale = (typeof supportedLocales)[number]["value"];

// Lazy loading map for runtime locale switching
const lazyLocales: Map<Locale, () => Promise<Record<string, unknown>>> = new Map();

/**
 * 注册懒加载的 locale 文件
 */
export function registerLazyLocale(locale: Locale, loader: () => Promise<Record<string, unknown>>) {
  lazyLocales.set(locale, loader);
}

/**
 * 设置语言
 */
function setLocale(locale: Locale) {
  const inst = ensureI18nInstance();
  if (!inst) return;
  inst.global.locale.value = locale;
  // SSR / 无 DOM 环境：document 未声明，直接访问会抛 ReferenceError
  if (typeof document !== "undefined") {
    document.querySelector("html")?.setAttribute("lang", locale);
  }
}

/**
 * 获取当前语言
 */
export function getCurrentLocale(): Locale {
  const inst = ensureI18nInstance();
  if (!inst) return "zh-CN";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- vue-i18n locale is WritableComputedRef<string>
  return inst.global.locale.value;
}

/**
 * 把本库语言包 merge 进实例。
 *
 * ⚠️ 必须用 `mergeLocaleMessage` 而不是 `setLocaleMessage`：后者是**替换**语义，
 * 对宿主实例会把宿主同语言的既有文案整体清掉。
 * ⚠️ 只 merge 本库**确实有**的包：查不到就什么都不做，让 `t()` 走 `fallbackT`，
 * 而不是写一个空对象进去（写空对象等于「这个语言有文案，只是全空」）。
 * ⚠️ **合并全部语言包，不再写死「当前语言 + 兜底语言」两个**（2026-10-13）：包都是
 * eager 加载的，逐包写进各自的 locale store 是幂等的、互不覆盖；写死列表的代价是
 * **新增第三种语言时它的包根本不会进宿主实例** —— 宿主切到该语言后文案全变 key 原文，
 * 而本库这边毫无信号。目标语言排在最前，只是让「合并了哪些语言」在测试里可复现。
 */
function mergePacksFor(inst: I18nLike, locale: Locale): void {
  const available = Object.keys(eagerMessages);
  for (const target of [locale, ...available.filter((name) => name !== locale)]) {
    const pack = eagerMessages[target];
    if (pack) inst.global.mergeLocaleMessage(target, pack);
  }
}

/**
 * 初始化 i18n
 *
 * 两条路径：
 * - **传了 `host`**（`YdAdminPluginOptions.i18n`）：复用宿主实例 —— 本库语言包
 *   **merge** 进去，语言状态与宿主共用同一份，且**不** `app.use`、**不**接管缺失 key 告警。
 * - **没传**：自建实例并 `app.use`（历史行为，不变）。
 */
async function setupI18n(
  app: App,
  options: { defaultLocale?: Locale; lazy?: boolean; host?: HostI18n } = {},
) {
  const { defaultLocale, host } = options;
  const target = defaultLocale ?? "zh-CN";

  // ── 宿主实例路径 ──────────────────────────────────────────────────
  if (host) {
    const adapted = adaptHost(host);
    hostInstance = adapted;
    // ⚠️ 宿主已有自己的语言 ⇒ 只有业务**显式**传了 `locale` 才覆盖它。
    //    不加这个判据的话，「宿主用 fr-FR + 本库没传 locale」会被悄悄改回 zh-CN。
    if (defaultLocale !== undefined) setLocale(target);
    mergePacksFor(adapted, getCurrentLocale());
    // ⚠️ 不 `app.use`（宿主实例已由业务方安装）；也**不**接管缺失 key 告警（策略归宿主）
    return;
  }

  // ── 自建实例路径（历史行为）────────────────────────────────────────
  const inst = ensureI18nInstance();
  if (!inst) {
    // vue-i18n not available — skip setup, fallback translations will be used
    return;
  }

  mergePacksFor(inst, target);
  app.use(inst as unknown as { install: (app: unknown) => void });
  setLocale(target);

  // 设置缺失 key 警告（仅开发环境）
  inst.global.setMissingHandler((locale: string, key: string) => {
    if (import.meta.env.DEV) {
      logger.locale.warn(`Missing locale key: '${key}' in '${locale}'`);
    }
  });
}

/**
 * 切换语言
 */
async function changeLocale(locale: Locale) {
  const inst = ensureI18nInstance();
  if (!inst) return;

  const currentLocale = inst.global.locale.value;
  if (currentLocale === locale) return;

  // Check lazy locales first
  const lazyLoader = lazyLocales.get(locale);
  if (lazyLoader) {
    const messages = await lazyLoader();
    inst.global.setLocaleMessage(locale, messages);
    setLocale(locale);
    return;
  }

  if (!eagerMessages[locale]) {
    logger.locale.warn(`Locale '${locale}' not found`);
    return;
  }

  inst.global.setLocaleMessage(locale, eagerMessages[locale]);
  setLocale(locale);
}

/**
 * 获取翻译文本
 */
export function t(key: string, params?: Record<string, unknown>): string {
  const inst = ensureI18nInstance();
  if (!inst) return fallbackT(key, params);
  const msg = inst.global.t(key, params);
  // If vue-i18n returns the raw key, try eagerMessages fallback
  if (typeof msg === "string" && msg === key) return fallbackT(key, params);
  return typeof msg === "string" ? msg : key;
}

/**
 * 获取「数组型」翻译项（如 `datePicker.rangePlaceholder`、`chatWelcome.suggestions`）。
 *
 * ⚠️ 数组型语言项**不能**走 `t()`：`t()` 的返回类型是 `string`，实现里
 * `typeof msg === "string" ? msg : key` 对数组**一律**回落到 key 原文
 * —— 与是否安装 vue-i18n 无关（vue-i18n 返回的也是数组，同样命中该回落）。
 * 调用点若再下标取值（`t("datePicker.rangePlaceholder")[1]`），拿到的是
 * **key 字符串的第 2 个字符**（实测渲染出字母 `a`）。需要数组请用本函数。
 */
export function tArray(key: string): string[] {
  const messages = eagerMessages[getCurrentLocale()] ?? eagerMessages["zh-CN"];
  const val = messages ? resolveNestedKey(messages, key) : undefined;
  return Array.isArray(val) ? (val as string[]) : [];
}

/**
 * 获取翻译文本（复数形式）- 使用 'one' 和 'other' 选择器
 */
export function tc(key: string, choice?: number, params?: Record<string, unknown>): string {
  const inst = ensureI18nInstance();
  const pluralKey = `${key}.${choice === 1 ? "one" : "other"}`;
  if (!inst) return fallbackT(pluralKey, params);
  const msg = inst.global.t(pluralKey, params);
  // If vue-i18n returns the raw key, try eagerMessages fallback
  if (typeof msg === "string" && msg === pluralKey) return fallbackT(pluralKey, params);
  return typeof msg === "string" ? msg : key;
}

// Intl 实例按 (locale + 序列化后的 options) 缓存，避免循环格式化时反复构造（构造成本高）
const dateTimeFormatCache = new Map<string, Intl.DateTimeFormat>();
const numberFormatCache = new Map<string, Intl.NumberFormat>();

/**
 * 获取日期时间格式化
 */
export function dt(
  value: Date | number | string,
  options?: Intl.DateTimeFormatOptions,
  locale?: Locale,
): string {
  const currentLocale = locale || getCurrentLocale();
  const key = `${currentLocale}:${JSON.stringify(options || null)}`;
  let formatter = dateTimeFormatCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(currentLocale, options);
    dateTimeFormatCache.set(key, formatter);
  }
  return formatter.format(new Date(value));
}

/**
 * 获取数字格式化
 */
export function nf(value: number, options?: Intl.NumberFormatOptions, locale?: Locale): string {
  const currentLocale = locale || getCurrentLocale();
  const key = `${currentLocale}:${JSON.stringify(options || null)}`;
  let formatter = numberFormatCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(currentLocale, options);
    numberFormatCache.set(key, formatter);
  }
  return formatter.format(value);
}

/**
 * 获取 i18n 实例（可能为 null）
 */
export function getI18nInstance() {
  return ensureI18nInstance();
}

/**
 * 检查 vue-i18n 是否可用
 */
export function isI18nAvailable(): boolean {
  return vueI18nModule !== null;
}

export { changeLocale, setLocale, setupI18n };
export default ensureI18nInstance;
