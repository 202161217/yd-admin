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
      setMissingHandler: (handler: (locale: string, key: string) => void) => void;
      t: (key: string, params?: Record<string, unknown>) => string;
    };
  };
  useI18n: () => { t: (key: string, params?: Record<string, unknown>) => string };
};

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
let i18nInstance: ReturnType<VueI18nModule["createI18n"]> | null = null;

function ensureI18nInstance(): ReturnType<VueI18nModule["createI18n"]> | null {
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
 */
export const supportedLocales = [
  { label: "简体中文", value: "zh-CN" },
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
 * 初始化 i18n
 */
async function setupI18n(app: App, options: { defaultLocale?: Locale; lazy?: boolean } = {}) {
  const { defaultLocale = "zh-CN" } = options;
  const inst = ensureI18nInstance();
  if (!inst) {
    // vue-i18n not available — skip setup, fallback translations will be used
    return;
  }

  inst.global.setLocaleMessage(defaultLocale, eagerMessages[defaultLocale] || {});

  const fallbackLocale = defaultLocale === "zh-CN" ? "en-US" : "zh-CN";
  inst.global.setLocaleMessage(fallbackLocale, eagerMessages[fallbackLocale] || {});

  app.use(inst as unknown as { install: (app: unknown) => void });
  setLocale(defaultLocale);

  // 设置缺失 key 警告（仅开发环境）
  (
    inst.global as unknown as {
      setMissingHandler: (handler: (locale: string, key: string) => void) => void;
    }
  ).setMissingHandler((locale: string, key: string) => {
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
