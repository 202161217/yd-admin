/**
 * Application constants
 * 常量定义
 */

/** 组件库前缀 */
export const COMPONENT_PREFIX = "Yd" as const;

/** CSS 类名前缀 */
export const CSS_PREFIX = "yd" as const;

/** 默认动画时长 (ms) */
export const ANIMATION_DURATION = 200 as const;

// Note: z-index层级定义在 styles/tokens.ts 中
export { Z_INDEX } from "../styles/tokens";

// 响应式断点
export type { Breakpoint } from "./breakpoints";
export { BREAKPOINT_VALUES } from "./breakpoints";
