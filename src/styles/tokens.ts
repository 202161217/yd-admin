/**
 * Design Tokens
 * 设计令牌：颜色、间距、圆角、字体等基础变量
 */

export const tokens = {
  // 颜色系统
  colors: {
    primary: {
      50: "#eff6ff",
      100: "#dbeafe",
      200: "#bfdbfe",
      300: "#93c5fd",
      400: "#60a5fa",
      500: "#3b82f6",
      600: "#2563eb",
      700: "#1d4ed8",
      800: "#1e40af",
      900: "#1e3a8a",
    },
    neutral: {
      50: "#f9fafb",
      100: "#f3f4f6",
      200: "#e5e7eb",
      300: "#d1d5db",
      400: "#9ca3af",
      500: "#6b7280",
      600: "#4b5563",
      700: "#374151",
      800: "#1f2937",
      900: "#111827",
    },
    success: {
      50: "#f0fdf4",
      500: "#22c55e",
      600: "#16a34a",
    },
    warning: {
      50: "#fffbeb",
      500: "#f59e0b",
      600: "#d97706",
    },
    error: {
      50: "#fef2f2",
      500: "#ef4444",
      600: "#dc2626",
    },
  },

  // 间距
  spacing: {
    xs: "2px",
    sm: "4px",
    md: "8px",
    base: "12px",
    lg: "16px",
    xl: "20px",
    "2xl": "24px",
    "3xl": "32px",
    "4xl": "40px",
  },

  // 圆角
  radius: {
    none: "0px",
    xs: "2px",
    sm: "4px",
    base: "4px",
    md: "6px",
    lg: "8px",
    xl: "12px",
    full: "9999px",
  },

  // 阴影
  shadows: {
    sm: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
    base: "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)",
    md: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
    lg: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
  },

  // 字体
  fonts: {
    sans: "DM Sans, system-ui, -apple-system, sans-serif",
    display: "Fraunces, system-ui, -apple-system, sans-serif",
    mono: "JetBrains Mono, Fira Code, monospace",
  },

  // 字号
  fontSizes: {
    xs: "11px",
    sm: "12px",
    base: "14px",
    lg: "16px",
    xl: "18px",
    "2xl": "20px",
    "3xl": "28px",
    "4xl": "40px",
  },

  // 字重
  fontWeights: {
    normal: "400",
    medium: "500",
    semibold: "600",
    bold: "700",
  },

  // 过渡
  transitions: {
    fast: "150ms ease",
    base: "200ms ease",
    slow: "300ms ease",
  },

  // z-index
  zIndex: {
    dropdown: 1000,
    affix: 1000,
    sticky: 1020,
    fixed: 1030,
    modalBackdrop: 1040,
    modal: 1050,
    popover: 1060,
    tooltip: 1070,
    overlay: 2000,
    topLayer: 3000,
    maximum: 9999,
  },
} as const;

/** z-index层级常量 (从 tokens.zIndex 派生，避免重复定义) */
export const Z_INDEX = {
  DROPDOWN: tokens.zIndex.dropdown,
  AFFIX: tokens.zIndex.affix,
  STICKY: tokens.zIndex.sticky,
  FIXED: tokens.zIndex.fixed,
  MODAL_BACKDROP: tokens.zIndex.modalBackdrop,
  MODAL: tokens.zIndex.modal,
  POPOVER: tokens.zIndex.popover,
  TOOLTIP: tokens.zIndex.tooltip,
  OVERLAY: tokens.zIndex.overlay,
  TOP_LAYER: tokens.zIndex.topLayer,
  MAXIMUM: tokens.zIndex.maximum,
} as const;

/**
 * CSS Variable References
 * CSS 变量引用映射 — 与 tokens 结构相同，但值为 CSS var() 表达式。
 * 组件 `v-bind()` 和 `<style>` 块中可直接使用，避免 JS/CSS 值重复。
 *
 * @example
 * ```vue
 * <style scoped>
 * .btn { color: v-bind("cssVar.colors.primary[500]"); }
 * </style>
 * ```
 */
export const cssVar = {
  colors: {
    primary: {
      50: "var(--yd-color-primary-50)",
      100: "var(--yd-color-primary-100)",
      200: "var(--yd-color-primary-200)",
      300: "var(--yd-color-primary-300)",
      400: "var(--yd-color-primary-400)",
      500: "var(--yd-color-primary-500)",
      600: "var(--yd-color-primary-600)",
      700: "var(--yd-color-primary-700)",
      800: "var(--yd-color-primary-800)",
      900: "var(--yd-color-primary-900)",
    },
    neutral: {
      50: "var(--yd-color-neutral-50)",
      100: "var(--yd-color-neutral-100)",
      200: "var(--yd-color-neutral-200)",
      300: "var(--yd-color-neutral-300)",
      400: "var(--yd-color-neutral-400)",
      500: "var(--yd-color-neutral-500)",
      600: "var(--yd-color-neutral-600)",
      700: "var(--yd-color-neutral-700)",
      800: "var(--yd-color-neutral-800)",
      900: "var(--yd-color-neutral-900)",
    },
    success: {
      50: "var(--yd-color-success-50)",
      500: "var(--yd-color-success-500)",
      600: "var(--yd-color-success-600)",
    },
    warning: {
      50: "var(--yd-color-warning-50)",
      500: "var(--yd-color-warning-500)",
      600: "var(--yd-color-warning-600)",
    },
    error: {
      50: "var(--yd-color-error-50)",
      500: "var(--yd-color-error-500)",
      600: "var(--yd-color-error-600)",
    },
  },
  spacing: {
    xs: "var(--yd-spacing-xs)",
    sm: "var(--yd-spacing-sm)",
    md: "var(--yd-spacing-md)",
    base: "var(--yd-spacing-base)",
    lg: "var(--yd-spacing-lg)",
    xl: "var(--yd-spacing-xl)",
    "2xl": "var(--yd-spacing-2xl)",
    "3xl": "var(--yd-spacing-3xl)",
    "4xl": "var(--yd-spacing-4xl)",
  },
  radius: {
    none: "var(--yd-radius-none)",
    xs: "var(--yd-radius-xs)",
    sm: "var(--yd-radius-sm)",
    base: "var(--yd-radius-base)",
    md: "var(--yd-radius-md)",
    lg: "var(--yd-radius-lg)",
    xl: "var(--yd-radius-xl)",
    full: "var(--yd-radius-full)",
  },
  fonts: {
    sans: "var(--yd-font-sans)",
    display: "var(--yd-font-display)",
    mono: "var(--yd-font-mono)",
  },
  fontSizes: {
    xs: "var(--yd-font-size-xs)",
    sm: "var(--yd-font-size-sm)",
    base: "var(--yd-font-size-base)",
    lg: "var(--yd-font-size-lg)",
    xl: "var(--yd-font-size-xl)",
    "2xl": "var(--yd-font-size-2xl)",
    "3xl": "var(--yd-font-size-3xl)",
    "4xl": "var(--yd-font-size-4xl)",
  },
  fontWeights: {
    normal: "var(--yd-font-weight-normal)",
    medium: "var(--yd-font-weight-medium)",
    semibold: "var(--yd-font-weight-semibold)",
    bold: "var(--yd-font-weight-bold)",
  },
  shadows: {
    sm: "var(--yd-shadow-sm)",
    base: "var(--yd-shadow-base)",
    md: "var(--yd-shadow-md)",
    lg: "var(--yd-shadow-lg)",
  },
  transitions: {
    fast: "var(--yd-transition-fast)",
    base: "var(--yd-transition-base)",
    slow: "var(--yd-transition-slow)",
  },
  zIndex: {
    dropdown: "var(--yd-z-index-dropdown)",
    affix: "var(--yd-z-index-affix)",
    sticky: "var(--yd-z-index-sticky)",
    fixed: "var(--yd-z-index-fixed)",
    modalBackdrop: "var(--yd-z-index-modal-backdrop)",
    modal: "var(--yd-z-index-modal)",
    popover: "var(--yd-z-index-popover)",
    tooltip: "var(--yd-z-index-tooltip)",
    overlay: "var(--yd-z-index-overlay)",
    topLayer: "var(--yd-z-index-top-layer)",
    maximum: "var(--yd-z-index-maximum)",
  },
} as const;

export type DesignTokens = typeof tokens;
