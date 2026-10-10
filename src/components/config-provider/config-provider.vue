<template>
  <div :class="cn('yd-config-provider')" :style="providerStyle" :data-theme="resolvedTheme">
    <slot />
  </div>
</template>

<script lang="ts">
// 普通脚本块：re-export 公开类型（定义在 ./types 单一来源）。
// 注意：script setup 内禁止顶层 export，故在此 re-export 供外部消费。
import type { ThemeTokens, TableConfig } from "./types";

export type { ThemeTokens, TableConfig } from "./types";

/** YdConfigProvider props（公开类型，供外部消费 d.ts） */
export interface Props {
  theme?: "light" | "dark" | "auto" | "corporate" | ThemeTokens;
  locale?: string;
  size?: import("../../types").ComponentSize;
  zIndex?: number;
  /** Persist theme to localStorage and restore on init */
  persist?: boolean;
  /** Storage key for persistence (only used when `persist` is true) */
  storageKey?: string;
  /**
   * 表格全局默认配置。
   *
   * 仅在 `YdTable` 的对应 prop **未被显式传入**时生效
   * （显式传入的值一律优先，包括显式传 `false`）。
   */
  table?: TableConfig;
}
</script>

<script setup lang="ts">
import "./config-provider.css";
import { computed, provide, ref, watch, onMounted, onUnmounted } from "vue";
import { cn } from "../../utils";
import { YD_CONFIG_KEY } from "../../constants/injection-keys";
import { logger } from "../../utils/logger";
import { Z_INDEX } from "../../styles/tokens";

defineOptions({ name: "YdConfigProvider" });

const props = withDefaults(defineProps<Props>(), {
  theme: "light",
  locale: "zh-CN",
  size: "medium",
  zIndex: Z_INDEX.DROPDOWN,
  persist: false,
  storageKey: "yd-admin-theme",
});

const STORAGE_KEY = props.storageKey;

/** Internal writable state — props are initial values, setters override at runtime */
type PersistedState = { theme: string };

function readPersisted(): Partial<PersistedState> | null {
  if (!props.persist || typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<PersistedState>) : null;
  } catch {
    return null;
  }
}

const persisted = readPersisted();
const themeRef = ref<string | ThemeTokens>(persisted?.theme ?? props.theme);

/** Persist current theme (no-op when persist is disabled) */
function persistState() {
  if (!props.persist || typeof localStorage === "undefined") return;
  const state: PersistedState = {
    theme: typeof themeRef.value === "object" ? "custom" : (themeRef.value as string),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore quota / serialization errors */
  }
}

/** Public setter — single source of truth for global theme */
function setTheme(theme: "light" | "dark" | "auto" | "corporate" | ThemeTokens) {
  themeRef.value = theme;
  persistState();
}
function getTheme() {
  return themeRef.value;
}

// External prop changes sync into internal state (single source of truth is themeRef)
watch(
  () => props.theme,
  (val) => {
    themeRef.value = val;
  },
);

/** Resolve the effective theme string for data-theme attribute */
const resolvedTheme = computed(() => {
  if (typeof themeRef.value === "object") {
    return "custom";
  }
  return themeRef.value;
});

/** Merge a Partial<ThemeTokens> into the CSS variable style map */
function applyTokens(style: Record<string, string>, tokens: Partial<ThemeTokens> | undefined) {
  if (!tokens) return;
  if (tokens.colorPrimary) style["--yd-color-primary"] = tokens.colorPrimary;
  if (tokens.colorSuccess) style["--yd-color-success"] = tokens.colorSuccess;
  if (tokens.colorWarning) style["--yd-color-warning"] = tokens.colorWarning;
  if (tokens.colorError) style["--yd-color-error"] = tokens.colorError;
  if (tokens.colorInfo) style["--yd-color-info"] = tokens.colorInfo;
  if (tokens.colorBg) style["--yd-color-bg"] = tokens.colorBg;
  if (tokens.colorBorder) style["--yd-color-border"] = tokens.colorBorder;
  if (tokens.colorFg) style["--yd-color-fg"] = tokens.colorFg;
  if (tokens.sidebarBg) style["--yd-layout-sidebar-bg"] = tokens.sidebarBg;
  if (tokens.sidebarFg) style["--yd-layout-sidebar-fg"] = tokens.sidebarFg;
  if (tokens.sidebarHoverBg) style["--yd-layout-sidebar-hover-bg"] = tokens.sidebarHoverBg;
  if (tokens.sidebarActiveBg) style["--yd-layout-sidebar-active-bg"] = tokens.sidebarActiveBg;
  if (tokens.sidebarActiveFg) style["--yd-layout-sidebar-active-fg"] = tokens.sidebarActiveFg;
  if (tokens.sidebarActiveBorder)
    style["--yd-layout-sidebar-active-border"] = tokens.sidebarActiveBorder;
  if (tokens.sidebarFgMuted) style["--yd-layout-sidebar-fg-muted"] = tokens.sidebarFgMuted;
  if (tokens.headerBg) style["--yd-layout-header-bg"] = tokens.headerBg;
  if (tokens.headerBorder) style["--yd-layout-header-border"] = tokens.headerBorder;
  if (tokens.fontSize)
    style["--yd-font-size-base"] =
      typeof tokens.fontSize === "number" ? `${tokens.fontSize}px` : tokens.fontSize;
  if (tokens.lineHeight) style["--yd-line-height-base"] = String(tokens.lineHeight);
  if (tokens.borderRadius)
    style["--yd-radius-base"] =
      typeof tokens.borderRadius === "number" ? `${tokens.borderRadius}px` : tokens.borderRadius;

  // Pass through any additional custom CSS variables (keys starting with --)
  for (const [key, value] of Object.entries(tokens)) {
    if (key.startsWith("--") && value !== undefined) {
      style[key] = typeof value === "number" ? `${value}px` : value;
    }
  }
}

/** Build CSS custom properties from theme tokens */
const providerStyle = computed(() => {
  const style: Record<string, string> = {
    "--yd-z-index": String(props.zIndex),
  };

  // theme object tokens (inline custom theming)
  if (typeof themeRef.value === "object") {
    applyTokens(style, themeRef.value);
  }

  return style;
});

// Auto-detect system preference for "auto" theme
const systemTheme = ref<"light" | "dark">("light");

function detectSystemTheme() {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  systemTheme.value = prefersDark ? "dark" : "light";
}

let mediaQueryCleanup: (() => void) | null = null;

function startMediaQueryTracking() {
  if (mediaQueryCleanup) return;
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const handler = () => detectSystemTheme();
  mq.addEventListener("change", handler);
  mediaQueryCleanup = () => mq.removeEventListener("change", handler);
}

function stopMediaQueryTracking() {
  if (mediaQueryCleanup) {
    mediaQueryCleanup();
    mediaQueryCleanup = null;
  }
}

watch(
  () => themeRef.value,
  (val) => {
    if (val === "auto") {
      detectSystemTheme();
      startMediaQueryTracking();
    } else {
      stopMediaQueryTracking();
    }
  },
  { immediate: true },
);

onMounted(() => {
  if (themeRef.value === "auto") {
    detectSystemTheme();
    startMediaQueryTracking();
  }

  // DEV 模式下校验 theme token 命名规范
  if (import.meta.env.DEV) {
    const validTokenPrefixes = ["color", "sidebar", "header", "font", "line", "border", "radius"];
    const devLogger = logger.create("config-provider");
    const checkTokens = (tokens: Record<string, unknown> | undefined, label: string) => {
      if (!tokens) return;
      for (const key of Object.keys(tokens)) {
        if (key.startsWith("--")) continue; // 自定义 CSS 变量跳过
        const hasValidPrefix = validTokenPrefixes.some((p) => key.startsWith(p));
        if (!hasValidPrefix) {
          devLogger.warn(
            `[YdConfigProvider] 未知${label} token: "${key}"，请使用 color- / sidebar- / header- 等前缀`,
          );
        }
      }
    };
    if (typeof themeRef.value === "object") checkTokens(themeRef.value, "主题");
  }
});

onUnmounted(() => {
  stopMediaQueryTracking();
});

/** Merge theme object tokens for downstream consumers */
const mergedTokens = computed<Partial<ThemeTokens> | undefined>(() => {
  const base: Record<string, string | number> = {};
  if (typeof themeRef.value === "object") Object.assign(base, themeRef.value);
  return Object.keys(base).length ? base : undefined;
});

provide(YD_CONFIG_KEY, {
  theme: computed(() => {
    if (themeRef.value === "auto") return systemTheme.value;
    if (typeof themeRef.value === "object") return "custom";
    return themeRef.value;
  }),
  tokens: mergedTokens,
  setTheme,
  getTheme,
  locale: computed(() => props.locale),
  size: computed(() => props.size),
  zIndex: computed(() => props.zIndex),
  table: computed(() => props.table),
});
</script>
