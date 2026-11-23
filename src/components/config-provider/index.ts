export { default as YdConfigProvider } from "./config-provider.vue";
// config-provider.md 的 props 表以 TableConfig 为类型标注（ThemeTokens 已由 types barrel 转发）—— 不转发则 import type 不可达
export type { ThemeTokens, TableConfig } from "./types";
