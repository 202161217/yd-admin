/**
 * 国际化配置
 *
 * vue-i18n is an optional peer dependency. This module dynamically imports
 * it at load time so that the library works correctly even when vue-i18n
 * is not installed (falling back to raw translation keys).
 */

import type { App } from "vue";
import { ref, watch } from "vue";
import { logger } from "../utils/logger.js";

export type Locale = string;

// ── Locale messages：仅默认语言急切装载（T2.5）─────────────────────────
// 入场成本探查（scripts/_probe-locale.mjs）：全量三语言占根入口入场成本 60%
// （87.1KB / 146.2KB）。zh-CN（默认/兜底语言）保持 eager 以同步可用；
// 其余语言走动态 import，在 ensureLocalePack 里按需装载并 merge 进实例。
const DEFAULT_LOCALE = "zh-CN";
const eagerLangModules = import.meta.glob("./langs/zh-CN.json", { eager: true });
const lazyLangModules = import.meta.glob("./langs/*.json");

function resolveMessages(
  modules: Record<string, unknown>,
): Record<string, Record<string, unknown>> {
  const result: Record<string, Record<string, unknown>> = {};
  for (const [path, mod] of Object.entries(modules)) {
    const match = path.match(/\.\/langs\/(\w+-\w+)\.json$/);
    if (match) {
      result[match[1]!] = (mod as { default: Record<string, unknown> }).default;
    }
  }
  return result;
}

export const eagerMessages = resolveMessages(eagerLangModules);

/**
 * fallback 翻译的重渲染信号：懒装载的语言包落地后递增。
 * `fallbackT` / `tArray` 读取它以建立渲染依赖——直接使用 fallback 的组件
 *（无 vue-i18n 场景）在语言包异步就绪后自动重渲染。
 */
export const localeVersion = ref(0);

const loadedLocales = new Set<Locale>(Object.keys(eagerMessages));
const pendingLocaleLoads = new Map<Locale, Promise<boolean>>();

/** 该语言包是否已装载（默认语言恒为 true） */
export function isLocaleLoaded(locale: Locale): boolean {
  return loadedLocales.has(locale);
}

/**
 * 确保目标语言包已装载（幂等、并发去重）。
 * 装载完成后：写入 eagerMessages + merge 进当前实例（宿主优先）+ 递增版本信号。
 */
async function ensureLocalePack(locale: Locale): Promise<boolean> {
  if (loadedLocales.has(locale)) return true;
  let pending = pendingLocaleLoads.get(locale);
  if (!pending) {
    pending = (async () => {
      const loader = lazyLangModules[`./langs/${locale}.json`] as
        | (() => Promise<{ default: Record<string, unknown> }>)
        | undefined;
      if (!loader) return false;
      const mod = await loader();
      if (loadedLocales.has(locale)) return true;
      eagerMessages[locale] = mod.default;
      loadedLocales.add(locale);
      const inst = hostInstance ?? i18nInstance;
      if (inst) inst.global.mergeLocaleMessage(locale, mod.default);
      localeVersion.value++;
      return true;
    })();
    pendingLocaleLoads.set(locale, pending);
  }
  return pending;
}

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
  localeVersion.value; // 建立渲染依赖：懒装载落地后触发使用方重渲染
  const locale = getCurrentLocale();
  const messages = eagerMessages[locale] ?? eagerMessages[DEFAULT_LOCALE];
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
 * ⚠️ **新语言包落进 `langs/` 目录即被 `import.meta.glob` 自动纳入**（默认语言 eager、
 * 其余经 `lazyLangModules` 按需装载，见 T2.5），这里只需补一条 `label` / `value`；
 * `scripts/check-locales.js` 也会自动把它纳入 key 一致性校验（**不再硬编码语言列表**
 * —— 硬编码过就会漏掉新包）。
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
 * 设置语言：先确保目标语言包已装载再切换（避免切换后短暂显示兜底语言文案）。
 * 返回 Promise 供需要等待切换完成的调用方使用；既有同步调用方不受影响。
 */
function setLocale(locale: Locale): Promise<void> {
  const inst = ensureI18nInstance();
  if (!inst) return Promise.resolve();
  return ensureLocalePack(locale).then(() => {
    inst.global.locale.value = locale;
    // SSR / 无 DOM 环境：document 未声明，直接访问会抛 ReferenceError
    if (typeof document !== "undefined") {
      document.querySelector("html")?.setAttribute("lang", locale);
    }
  });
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

/** Intl 构造器对同一 locale 反复校验的成本不低，结果缓存（值本身极轻） */
const intlLocaleCache = new Map<string, string>();

/**
 * 把消费者传入的 `locale` 归一成 `Intl` 能接受的 BCP-47 标签。
 *
 * ⚠️ `Intl.DateTimeFormat(locale)` 对非法标签**抛 `RangeError`**，而不是回落默认值：
 * `"en_US"`（下划线而非连字符）、`"not a locale"`、`""`、`"zh-CN-x"` 全部抛。
 * 抛点在组件 setup 的 `weekdays` computed 里 —— 也就是**渲染期**，
 * `<YdCalendar locale="en_US" />` 会让整个日历白屏，且控制台只有一条与 locale
 * 无关的 RangeError。`locale` 是文档公开的 `string` prop，下划线写法是这个 prop
 * 最常见的误用（Java/ICU 习惯）。
 *
 * 降级顺序：消费者值 → 当前 i18n 语言 → `DEFAULT_LOCALE`。
 * 非法值时**不静默采用消费者串**，因为无法知道用户的意图语言。
 */
export function safeIntlLocale(locale?: string): string {
  const candidate = locale || getCurrentLocale();
  const cached = intlLocaleCache.get(candidate);
  if (cached !== undefined) return cached;

  let resolved = DEFAULT_LOCALE;
  try {
    // 用 `new Intl.Locale()` 而非构造 formatter：它只做标签解析，不分配格式化器
    resolved = new Intl.Locale(candidate).toString();
  } catch {
    // 非法标签：退回当前 i18n 语言本身也可能非法（宿主可设任意串），再兜一层
    try {
      resolved = new Intl.Locale(getCurrentLocale()).toString();
    } catch {
      resolved = DEFAULT_LOCALE;
    }
  }
  intlLocaleCache.set(candidate, resolved);
  return resolved;
}

/**
 * 把本库语言包 merge 进实例。
 *
 * ⚠️ 必须用 `mergeLocaleMessage` 而不是 `setLocaleMessage`：后者是**替换**语义，
 * 对宿主实例会把宿主同语言的既有文案整体清掉。
 * ⚠️ 只 merge 本库**确实有**的包：查不到就什么都不做，让 `t()` 走 `fallbackT`，
 * 而不是写一个空对象进去（写空对象等于「这个语言有文案，只是全空」）。
 * ⚠️ T2.5 起 eagerMessages 只预装默认语言，其余语言在 ensureLocalePack 装载后
 * 才进入这里——所以本函数 merge 的是「默认 + 已装载」的并集；
 * 未装载语言的按时装载由 setupI18n 里的 locale watch 兜底。
 */
function mergePacksFor(inst: I18nLike, locale: Locale): void {
  const available = Object.keys(eagerMessages);
  for (const target of [locale, ...available.filter((name) => name !== locale)]) {
    const pack = eagerMessages[target];
    if (pack) inst.global.mergeLocaleMessage(target, pack);
  }
}

/**
 * 监听当前语言变化（含宿主实例的 locale ref 被业务方直接改动的情况），
 * 按需装载新语言包。T2.5 前全量包已预 merge，无需此监听；懒装载后必须有。
 */
function watchLocaleLoads(): void {
  watch(
    () => getCurrentLocale(),
    (loc) => {
      void ensureLocalePack(loc);
    },
  );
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
    if (defaultLocale !== undefined) await setLocale(target);
    mergePacksFor(adapted, getCurrentLocale());
    // 宿主当前语言若非默认（如 zh-Hant / en-US），其包此刻尚未装载——补装并 merge
    //（ensureLocalePack 内部已 merge 进宿主实例）；此后宿主侧语言切换由 watch 兜底。
    await ensureLocalePack(getCurrentLocale());
    watchLocaleLoads();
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
  await setLocale(target);
  watchLocaleLoads();

  // 设置缺失 key 警告（仅开发环境）
  inst.global.setMissingHandler((locale: string, key: string) => {
    if (import.meta.env?.DEV) {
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

  // Check lazy locales first（registerLazyLocale 的手工注册通道，优先于内置懒包）
  const lazyLoader = lazyLocales.get(locale);
  if (lazyLoader) {
    const messages = await lazyLoader();
    inst.global.setLocaleMessage(locale, messages);
    loadedLocales.add(locale);
    await setLocale(locale);
    return;
  }

  const loaded = await ensureLocalePack(locale);
  const pack = eagerMessages[locale];
  if (!loaded || !pack) {
    logger.locale.warn(`Locale '${locale}' not found`);
    return;
  }

  inst.global.setLocaleMessage(locale, pack);
  await setLocale(locale);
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
  localeVersion.value; // 建立渲染依赖（同 fallbackT）
  const messages = eagerMessages[getCurrentLocale()] ?? eagerMessages[DEFAULT_LOCALE];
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

/**
 * 构造 Intl 格式化器，吞掉 options 引发的异常。
 *
 * ⚠️ `Intl` 有**三个**独立的抛错段，此前只堵了前两个（第九十二轮补第三个）：
 * ① locale 标签非法 → `RangeError`（`safeIntlLocale` 处理）；
 * ② 被格式化的 **value** 非法 → `RangeError: Invalid time value`（`dt` 里守）；
 * ③ **options 非法** → `RangeError: Invalid time zone specified: …` /
 *    `RangeError: Value nonsense out of range for Intl.DateTimeFormat options property` /
 *    `TypeError: Invalid option : option`（`dateStyle` 与 `year` 之类混用）。
 * `dt` / `nf` 都是公开导出 API，`options` 直接来自消费者：一条拼错的 `timeZone`
 * 会让**渲染期**整块白屏，且由于构造失败不会写入缓存，每次渲染都会重抛一次。
 * 返回 `null` 表示「无法格式化」，调用方按「没有值」处理（与非法日期返回 `""` 同口径）。
 *
 * 注意 `nf` 的 `format(NaN/Infinity)` 返回 `"NaN"` / `"∞"` 是**规范行为**、不需要守卫；
 * 需要守的只有构造阶段。
 */
function createFormatter<T>(factory: () => T): T | null {
  try {
    return factory();
  } catch {
    return null;
  }
}

// Intl 实例按 (locale + 序列化后的 options) 缓存，避免循环格式化时反复构造（构造成本高）
const dateTimeFormatCache = new Map<string, Intl.DateTimeFormat>();
const numberFormatCache = new Map<string, Intl.NumberFormat>();

/**
 * 获取日期时间格式化
 *
 * `locale` 会经 `safeIntlLocale` 归一 —— 直接传给 `Intl` 的非法标签会抛 `RangeError`。
 *
 * ⚠️ `value` 也要守：`formatter.format(new Date("坏字符串"))` 抛
 * `RangeError: Invalid time value` —— 与 locale 是**两个独立的抛点**，上一轮只堵了后者。
 * `value` 的类型声明是 `string`，后端返回的占位串（`""` / `"not-a-date"` / `"2026-13-45"`）
 * 全部落到这里；抛点在调用方的 computed 里就是渲染期白屏。
 * 非法日期返回 `""`（不是 `"Invalid Date"`），与 `chat-bubble.vue` 的 `formattedTime` 同口径：
 * 让「没有时间」表现为不显示，而不是把英文报错文案当数据上屏。
 */
export function dt(
  value: Date | number | string,
  options?: Intl.DateTimeFormatOptions,
  locale?: Locale,
): string {
  const currentLocale = safeIntlLocale(locale);
  const key = `${currentLocale}:${JSON.stringify(options || null)}`;
  let formatter = dateTimeFormatCache.get(key);
  if (!formatter) {
    const created = createFormatter(() => new Intl.DateTimeFormat(currentLocale, options));
    if (!created) return "";
    formatter = created;
    dateTimeFormatCache.set(key, formatter);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return formatter.format(date);
}

/**
 * 获取数字格式化
 * `locale` 会经 `safeIntlLocale` 归一 —— 直接传给 `Intl` 的非法标签会抛 `RangeError`。
 */
export function nf(value: number, options?: Intl.NumberFormatOptions, locale?: Locale): string {
  const currentLocale = safeIntlLocale(locale);
  const key = `${currentLocale}:${JSON.stringify(options || null)}`;
  let formatter = numberFormatCache.get(key);
  if (!formatter) {
    // 同 `dt`：非法 `options`（如拼错的 `unit`）在构造期抛 `RangeError`，不能让渲染期崩
    const created = createFormatter(() => new Intl.NumberFormat(currentLocale, options));
    if (!created) return String(value);
    formatter = created;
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
