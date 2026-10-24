/**
 * Font Size - 全局字体大小调整
 *
 * 提供全局字体大小调整 API，支持：
 * - 命令式调用: setGlobalFontSize("large")
 * - 响应式组合: useFontSize()
 *
 * 通过覆盖 :root 上的 --yd-font-size-* CSS 变量来实现
 */

import { ref, type Ref } from "vue";
import type { ComponentSize } from "../types";

/** 字体大小预设（与 ComponentSize 同形，别名化消除重复联合） */
export type FontSize = ComponentSize;

/** 字体大小 → px 映射（基准值 = medium） */
export const FONT_SIZE_MAP: Record<FontSize, string> = {
  mini: "11px",
  small: "12px",
  medium: "14px",
  large: "16px",
};

/** --yd-font-size-* 各层级的基准 px 值 */
const FONT_SIZE_LEVELS: Record<string, number> = {
  xs: 11,
  sm: 12,
  base: 14,
  lg: 16,
  xl: 18,
  "2xl": 20,
  "3xl": 28,
  "4xl": 40,
};

/** 模块级全局状态 */
const globalFontSize = ref<FontSize>("medium");

/**
 * 将字体大小应用到 document.documentElement（:root）
 * 所有 --yd-font-size-* 变量按比例缩放
 */
function applyFontSize(size: FontSize): void {
  if (typeof document === "undefined") return; // SSR 安全

  const basePx = parseInt(FONT_SIZE_MAP[size]) || 14;
  const scale = basePx / 14;
  const root = document.documentElement;

  for (const [level, px] of Object.entries(FONT_SIZE_LEVELS)) {
    root.style.setProperty(`--yd-font-size-${level}`, `${px * scale}px`);
  }
}

/**
 * 命令式全局设置字体大小
 * @example setGlobalFontSize("large")
 */
export function setGlobalFontSize(size: FontSize): void {
  globalFontSize.value = size;
  applyFontSize(size);
}

/**
 * 响应式组合式函数 - 获取/设置字体大小
 * @example const { fontSize, setFontSize } = useFontSize()
 */
export function useFontSize(): {
  fontSize: Ref<FontSize>;
  setFontSize: (size: FontSize) => void;
  fontSizeMap: Record<FontSize, string>;
} {
  return {
    fontSize: globalFontSize,
    setFontSize: setGlobalFontSize,
    fontSizeMap: FONT_SIZE_MAP,
  };
}
