/**
 * CSS Types / 样式类型
 */

/** CSS 属性值对 */
export interface CssProperty {
  /** 属性 */
  property: string;
  /** 值 */
  value: string | number;
}

/**
 * 主题令牌 / Theme token configuration.
 * 权威定义位于 components/config-provider/types.ts，此处 re-export 以统一来源。
 */
export type { ThemeTokens } from "../components/config-provider/types";
