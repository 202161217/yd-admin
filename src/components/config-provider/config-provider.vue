<template>
  <div
    :class="cn('yd-config-provider')"
    :style="providerStyle"
    :data-theme="resolvedTheme"
    :dir="props.textDirection"
  >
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
  /**
   * 书写方向（RTL 支持）。
   *
   * 渲染为根元素的 `dir` 属性，CSS 逻辑属性据此自动镜像。
   *
   * ⚠️ **Teleport 到 `body` 的浮层拿不到这个祖先**（`dir` 是祖先选择器，
   * 而 Teleport 出去的节点在 DOM 上不再是本组件的后代）。这类浮层由组件内部
   * 用 `useDirection()` 读 `provide` 出来的值并显式渲染 `dir` ——
   * `provide`/`inject` 走的是组件树，不受 Teleport 影响。
   */
  textDirection?: import("../../types").TextDirection;
}
</script>

<script setup lang="ts">
import "./config-provider.css";
import { computed, provide, ref, watch, onMounted, onUnmounted } from "vue";
import { cn } from "../../utils/core";
import { getSafeStorage } from "../../utils/safe-storage";
import { YD_CONFIG_KEY } from "../../constants/injection-keys";
import { logger } from "../../utils/logger";
import { Z_INDEX } from "../../styles/tokens";
import { useHtmlDirection } from "../../composables/use-html-direction";

defineOptions({ name: "YdConfigProvider" });

const props = withDefaults(defineProps<Props>(), {
  theme: "light",
  locale: "zh-CN",
  size: "medium",
  zIndex: Z_INDEX.DROPDOWN,
  persist: false,
  storageKey: "yd-admin-theme",
  textDirection: "ltr",
});

const STORAGE_KEY = props.storageKey;

/** Internal writable state — props are initial values, setters override at runtime */
type PersistedState = { theme: string };

/** 合法主题字符串 —— "custom" 只是对象主题的渲染产物，不是可恢复的输入值 */
const THEME_NAMES = ["light", "dark", "auto", "corporate"] as const;
type ThemeName = (typeof THEME_NAMES)[number];

function toThemeName(value: unknown): ThemeName | null {
  return typeof value === "string" && (THEME_NAMES as readonly string[]).includes(value)
    ? (value as ThemeName)
    : null;
}

/**
 * 读取持久化主题。
 *
 * 载荷来自 localStorage —— 与 props 一样属于「外部输入」，而泛型转换挡不住
 * 写坏的记录（第二百五十二轮）。`{"theme": 42}` 这类载荷会原样进入 `themeRef`，
 * 使 `data-theme="42"` 匹配不到任何主题、`getTheme()` 违反 `string | ThemeTokens`
 * 契约；旧版本写出的哨兵 `"custom"` 则会覆盖消费者重新传入的对象 prop，
 * 让自定义 token 全部丢失。这里按白名单校验，不合法的记录等同于「没存过」。
 */
function readPersisted(): ThemeName | null {
  if (!props.persist) return null;
  try {
    // ⚠️ 不能写 `typeof localStorage === "undefined"` 守卫：`localStorage` 是 window
    // 上的 getter，`typeof` 会触发读取，在 sandbox iframe / 屏蔽第三方 Cookie 的
    // 上下文里抛 `SecurityError`（第九十三轮）。`getSafeStorage` 内部 try 住读取。
    const raw = getSafeStorage("local")?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return toThemeName((parsed as Partial<PersistedState>).theme);
  } catch {
    return null;
  }
}

const persistedTheme = readPersisted();
const themeRef = ref<string | ThemeTokens>(persistedTheme ?? props.theme);

/** Persist current theme (no-op when persist is disabled) */
function persistState() {
  if (!props.persist) return;
  try {
    const storage = getSafeStorage("local");
    if (!storage) return;
    // 对象主题无法序列化（token 不是可还原的字符串）：旧实现写哨兵 "custom"，
    // 刷新后会压过消费者重新传入的对象 prop。记录必须一并清掉，让 reload
    // 回落到 props.theme，与「从未持久化」呈现一致。
    if (typeof themeRef.value === "object") {
      storage.removeItem(STORAGE_KEY);
      return;
    }
    const name = toThemeName(themeRef.value);
    if (!name) return; // 类型外字符串（JS 调用方）不写入，避免污染下一次启动
    const state: PersistedState = { theme: name };
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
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
  // 数值型 token 用 != null 判空：0 是合法值（无圆角 / 无滚动条 / 基础字号归零），
  // 按真值判断会静默回落到默认 token，与下方自定义 --* 通道（value !== undefined）口径分叉。
  if (tokens.fontSize != null)
    style["--yd-font-size-base"] =
      typeof tokens.fontSize === "number" ? `${tokens.fontSize}px` : tokens.fontSize;
  if (tokens.lineHeight != null) style["--yd-line-height-base"] = String(tokens.lineHeight);
  if (tokens.borderRadius != null)
    style["--yd-radius-base"] =
      typeof tokens.borderRadius === "number" ? `${tokens.borderRadius}px` : tokens.borderRadius;
  if (tokens.scrollbarThumb) style["--yd-scrollbar-thumb"] = tokens.scrollbarThumb;
  if (tokens.scrollbarThumbHover) style["--yd-scrollbar-thumb-hover"] = tokens.scrollbarThumbHover;
  if (tokens.scrollbarTrack) style["--yd-scrollbar-track"] = tokens.scrollbarTrack;
  if (tokens.scrollbarWidth != null)
    style["--yd-scrollbar-width"] =
      typeof tokens.scrollbarWidth === "number"
        ? `${tokens.scrollbarWidth}px`
        : tokens.scrollbarWidth;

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

/**
 * 探测系统配色偏好。
 *
 * ⚠️ 调用点在 `watch(..., { immediate: true })` 里 —— **SSR 期间会执行**。
 * 没有 `typeof window` 守卫时，`theme="auto"` 的服务端渲染直接抛
 * `ReferenceError: window is not defined`，整页 500（第九十四轮）。
 * `layout.vue` 的同名逻辑早已有守卫，这里是同族遗漏。
 * 服务端无系统偏好可探测，保持默认 `"light"`，由客户端 onMounted 纠正。
 */
function detectSystemTheme() {
  if (typeof window === "undefined" || !window.matchMedia) return;
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  systemTheme.value = prefersDark ? "dark" : "light";
}

let mediaQueryCleanup: (() => void) | null = null;

function startMediaQueryTracking() {
  if (mediaQueryCleanup) return;
  // 同 detectSystemTheme：immediate watch 会在服务端走到这里
  if (typeof window === "undefined" || !window.matchMedia) return;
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
  if (import.meta.env?.DEV) {
    const validTokenPrefixes = [
      "color",
      "sidebar",
      "header",
      "font",
      "line",
      "border",
      "radius",
      "scrollbar",
    ];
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

// ===== 书写方向（RTL）=====
//
// 为什么要同步到 `<html dir>`，而不只是渲染在 Provider 根元素上：
//
//   **Teleport 到 `body` 的浮层在 DOM 上不是 Provider 的后代**，`[dir]` 这种
//   祖先选择器对它们完全失效（实测：tooltip 弹层的 `closest('[data-theme="dark"]')`
//   返回 null，暗色覆盖早就丢了 —— 这是同一个坑，RTL 会原样重演）。
//
//   把 `dir` 同步到 `<html>` 后，所有 Teleport 出去的节点仍然是 `<html>` 的后代，
//   逻辑属性与 `[dir="rtl"]` 选择器都自动生效，无需逐个改 30 处 Teleport 根元素。
//
//   这与库内既有做法一致：`changeLocale()` 也是同步 `<html lang>` 而非只改容器
//   （见 `src/locales/index.ts`）。`provide` 出去的 `textDirection` 仍然保留，
//   供 JS 侧做方位名映射（`useDirection`）。
//
// 多实例的栈语义由 `useHtmlDirection` 的模块级状态保证（不能写在本文件的
// `<script setup>` 里：栈数组会随实例各持一份，基线却是模块级，栈根本不成立）。
useHtmlDirection(() => props.textDirection);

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
  textDirection: computed(() => props.textDirection),
  table: computed(() => props.table),
});
</script>
