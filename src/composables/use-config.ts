/**
 * Composable for consuming ConfigProvider context
 */
import { inject, computed, ref, type Ref } from "vue";
import { YD_CONFIG_KEY } from "../constants/injection-keys";
import type { ComponentSize } from "../types";
import type { ThemeTokens, TableConfig } from "../components/config-provider/types";

export interface ConfigContext {
  theme: Ref<string | ThemeTokens>;
  tokens?: Ref<Partial<ThemeTokens> | undefined>;
  locale: Ref<string>;
  size: Ref<ComponentSize>;
  zIndex: Ref<number>;
  /** 表格全局默认配置（仅在 `YdTable` 对应 prop 未显式传入时生效） */
  table?: Ref<TableConfig | undefined>;
  /** Mutate global theme (single source of truth in ConfigProvider) */
  setTheme?: (theme: "light" | "dark" | "auto" | "corporate" | ThemeTokens) => void;
  getTheme?: () => string | ThemeTokens;
}

/**
 * 默认配置常量（不可变，避免跨组件状态污染）
 * 区别于之前的模块级 shared ref，每次 useConfig() 调用
 * 在无 ConfigProvider 时都会创建独立的 ref 实例
 */
const DEFAULT_THEME = "light";
const DEFAULT_LOCALE = "zh-CN";
const DEFAULT_SIZE: ComponentSize = "medium";
const DEFAULT_Z_INDEX = 1000;

export function useConfig(): ConfigContext {
  const config = inject<ConfigContext | null>(YD_CONFIG_KEY, null);
  return {
    theme: config?.theme ?? computed(() => DEFAULT_THEME),
    tokens: config?.tokens ?? computed(() => undefined),
    locale: config?.locale ?? computed(() => DEFAULT_LOCALE),
    size: config?.size ?? computed(() => DEFAULT_SIZE),
    zIndex: config?.zIndex ?? computed(() => DEFAULT_Z_INDEX),
    table: config?.table ?? computed(() => undefined),
    setTheme: config?.setTheme,
    getTheme: config?.getTheme,
  };
}

/**
 * Get localized text from i18n module
 *
 * @deprecated 此函数仅返回 path 本身，不提供实际翻译。如需 i18n 支持，请扩展 ConfigContext 并实现 formatMessage。
 */
export function useLocale(path: string): Ref<string> {
  return ref(path);
}
