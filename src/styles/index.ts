/**
 * Styles entry point
 * 样式入口：聚合所有样式文件
 */

// CSS文件通过 package.json 的 "./style.css" 入口单独导出
// 不在 TypeScript 入口中导入，避免 @tsdown/css 插件处理原生 CSS

export { tokens, cssVar, Z_INDEX } from "./tokens.js";
export type { DesignTokens } from "./tokens.js";
export { themes } from "./themes/index.js";
export type { ThemeName, Theme } from "./themes/index.js";
