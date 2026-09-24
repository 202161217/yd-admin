/**
 * Theme definitions
 * 主题变体：light/dark 等
 */

export const themes = {
  light: {
    colors: {
      background: "#ffffff",
      foreground: "#111827",
      muted: "#f3f4f6",
      "muted-foreground": "#6b7280",
      border: "#e5e7eb",
      input: "#e5e7eb",
      ring: "#3b82f6",
    },
  },
  dark: {
    colors: {
      background: "#111827",
      foreground: "#f9fafb",
      muted: "#1f2937",
      "muted-foreground": "#9ca3af",
      border: "#374151",
      input: "#374151",
      ring: "#60a5fa",
    },
  },
  corporate: {
    colors: {
      background: "#ffffff", // 内容区域背景与light主题一致
      foreground: "#111827", // 内容区域文字与light主题一致
      muted: "#f3f4f6", // 内容区域背景与light主题一致
      "muted-foreground": "#6b7280", // 内容区域次要文字与light主题一致
      border: "#e5e7eb", // 内容区域边框与light主题一致
      input: "#e5e7eb", // 内容区域输入框与light主题一致
      ring: "#3b82f6", // 内容区域焦点色与light主题一致
    },
  },
} as const;

export type ThemeName = "light" | "dark" | "corporate";
export type Theme = (typeof themes)[ThemeName];
