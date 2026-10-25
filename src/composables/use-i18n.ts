/**
 * Safe i18n composable — wraps vue-i18n with graceful fallback.
 *
 * vue-i18n is an optional peer dependency. This composable uses a lazy
 * dynamic import so that components render correctly even when vue-i18n
 * is not installed (falling back to eagerly-loaded locale messages).
 */

import {
  eagerMessages,
  getCurrentLocale,
  localeVersion,
  resolveNestedKey,
} from "../locales/index.js";

// ── Types ────────────────────────────────────────────────────────────
export type TranslationT = (key: string, params?: Record<string, unknown>) => string;

// ── Fallback translator ──────────────────────────────────────────────
const fallbackT: TranslationT = (key, params) => {
  localeVersion.value; // 建立渲染依赖：懒装载的语言包落地后触发重渲染（T2.5）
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

// ── Lazy-loaded vue-i18n module ──────────────────────────────────────
// We store the *module* (not the `t` function) so that `useI18n()`
// is always called inside a component's setup() — which is required
// by vue-i18n to find the active Vue app instance.
let vueI18nModule: { useI18n: () => { t: TranslationT } } | null = null;
let moduleLoadAttempted = false;

async function loadVueI18nModule(): Promise<void> {
  if (moduleLoadAttempted) return;
  moduleLoadAttempted = true;
  try {
    vueI18nModule = (await import("vue-i18n")) as typeof vueI18nModule;
  } catch {
    // vue-i18n not installed — leave vueI18nModule as null
    vueI18nModule = null;
  }
}

// Kick off the import immediately at module load time.
// By the time any component calls useI18nSafe(), the import should
// have resolved (the network / disk fetch is very fast for a
// dependency that is already bundled).
void loadVueI18nModule();

// ── Public composable ────────────────────────────────────────────────
/**
 * Safe i18n composable.
 *
 * ```ts
 * const { t } = useI18nSafe();
 * // works with or without vue-i18n installed
 * ```
 */
export function useI18nSafe(): { t: TranslationT } {
  if (vueI18nModule) {
    try {
      const { t } = vueI18nModule.useI18n();
      return { t };
    } catch {
      // useI18n() failed (e.g. called outside setup) — fall through
    }
  }
  return { t: fallbackT };
}
