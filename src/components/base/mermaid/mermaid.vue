<template>
  <div ref="rootRef" :class="classes">
    <div v-if="showSourceToggle || zoomable" :class="ns.e('bar')">
      <button
        v-if="zoomable && !showSource"
        type="button"
        :class="ns.e('src-btn')"
        :aria-label="zoomed ? t('mermaid.exitZoom') : t('mermaid.zoom')"
        :aria-pressed="zoomed"
        @click="toggleZoom"
      >
        {{ zoomed ? t("mermaid.exitZoom") : t("mermaid.zoom") }}
      </button>
      <button v-if="showSourceToggle" type="button" :class="ns.e('src-btn')" @click="toggleSource">
        {{ showSource ? t("mermaid.render") : t("mermaid.viewSource") }}
      </button>
    </div>

    <div v-if="showSource" :class="ns.e('src')">
      <YdCodeBlock language="mermaid" :code="code" copyable />
    </div>

    <template v-else>
      <div
        v-if="loading"
        :class="ns.e('skeleton')"
        role="status"
        :aria-label="t('mermaid.loading')"
      />
      <div v-else-if="error && fallback" :class="ns.e('error')">
        <YdCodeBlock language="mermaid" :code="code" copyable />
      </div>
      <div v-else-if="error" :class="ns.e('error-msg')">{{ error }}</div>

      <!-- 图表本体：全屏时 Teleport 到 body，脱离消息流的宽度约束（窄图/高图的解药）。 -->
      <Teleport to="body" :disabled="!zoomed">
        <div :class="[ns.e('svg'), zoomed && ns.em('svg', 'fullscreen')]">
          <div v-if="zoomed" :class="ns.e('fs-bar')">
            <button
              type="button"
              :class="ns.e('src-btn')"
              :aria-label="t('mermaid.exitZoom')"
              @click="toggleZoom"
            >
              {{ t("mermaid.exitZoom") }}
            </button>
          </div>
          <div :class="ns.e('svg-body')" v-html="svg" />
        </div>
      </Teleport>
    </template>
  </div>
</template>

<script setup lang="ts">
import "./mermaid.css";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import { renderMermaidSvg } from "../../../utils/mermaid-render.js";
import type { MermaidThemeMode } from "../../../utils/mermaid-render.js";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n";
import { useBodyScrollLock } from "../../../composables/use-body-scroll-lock";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
import YdCodeBlock from "../code-block/code-block.vue";
import type { MermaidProps } from "./types";

defineOptions({
  name: "YdMermaid",
});

const props = withDefaults(defineProps<MermaidProps>(), {
  fallback: true,
  showSourceToggle: true,
  zoomable: true,
});

const ns = useNamespace("yd-mermaid");
const { t } = useI18nSafe();

const svg = ref("");
const loading = ref(true);
const error = ref<string | null>(null);
const showSource = ref(false);
const zoomed = ref(false);
const rootRef = ref<HTMLElement | null>(null);

const classes = computed(() => cn("yd-mermaid"));

// 全屏层锁背景滚动：共用全库唯一计数锁，与弹窗叠加时不会互相提前解锁
useBodyScrollLock(zoomed);

// 竞态保护：旧一次渲染的结果不得覆盖新一次（render 内含动态 import 等待）
let renderSeq = 0;

/**
 * 解析当前主题态 → mermaid 内置主题。
 *
 * 三种态（与库内其它主题感知逻辑一致）：
 *   ① 最近祖先显式 `data-theme="dark"` → dark
 *   ② 无祖先 data-theme 但**系统**偏好暗色 → dark（OS 暗色路径）
 *   ③ 其余 → default（浅色）
 *
 * ⚠️ mermaid 的主题是烘焙进 SVG 的硬编码颜色，CSS 覆盖不到，
 * 所以必须在这里读出来传下去，否则暗色页面会出现一块浅色图。
 */
function resolveMermaidTheme(): MermaidThemeMode {
  if (typeof window === "undefined" || typeof document === "undefined") return "default";
  const el = rootRef.value;
  const explicit = el?.closest("[data-theme]")?.getAttribute("data-theme");
  if (explicit === "dark") return "dark";
  if (explicit) return "default";
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "default";
}

async function render() {
  loading.value = true;
  error.value = null;
  const ticket = ++renderSeq;
  const theme = resolveMermaidTheme();
  try {
    const next = await renderMermaidSvg(props.code, theme);
    // 写回必须在 ticket 守卫内：慢渲染 #1 在 #2 启动后才 resolve 时，
    // 会把旧代码/旧主题的 SVG 覆盖到最新结果上（主题切换/流式改图可触发）
    if (ticket === renderSeq) {
      svg.value = next;
    }
  } catch (e) {
    // 未安装 mermaid 或渲染失败：回退为代码块（由 template 处理）
    if (ticket === renderSeq) {
      error.value = e instanceof Error ? e.message : String(e);
    }
  } finally {
    if (ticket === renderSeq) {
      loading.value = false;
    }
  }
}

onMounted(render);

// 300ms 防抖：代码连续变更（如流式回填）期间不逐次触发渲染
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  () => props.code,
  () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void render();
    }, 300);
  },
);

/**
 * ESC 退出全屏；仅在全屏态挂监听。
 *
 * ⚠️ 必须经 `useEscapeLayer` 认领：本监听挂在 `window` 上，宿主 Modal / Drawer
 * 的焦点陷阱挂在 `document` 上，两者互不知情 —— 一次 Escape 会同时退出全屏
 * 并关闭宿主弹窗。与 `code-block.vue` 同一模式（层级栈 + `consumedEvents`）。
 */
const escapeLayer = useEscapeLayer(zoomed);
function onEscKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape" || !zoomed.value) return;
  if (!escapeLayer.claim(event)) return;
  zoomed.value = false;
}

watch(zoomed, (on) => {
  if (typeof window === "undefined") return;
  if (on) window.addEventListener("keydown", onEscKeydown);
  else window.removeEventListener("keydown", onEscKeydown);
});

function toggleZoom() {
  zoomed.value = !zoomed.value;
}

// 切到源码视图时若还停在全屏层，先退出（否则图消失但遮罩仍在）
function toggleSource() {
  if (zoomed.value) zoomed.value = false;
  showSource.value = !showSource.value;
}

/**
 * 主题变化重渲染。
 *
 * mermaid 把主题颜色烘焙进 SVG，CSS 覆盖不到 —— 不重渲染的话，
 * 用户在页面里切换明暗主题后，已渲染的图表会**保持旧主题配色**
 * （浅色页里挂着深色图，或反之），看起来就是「图表显示有问题」。
 * 故监听最近的 `[data-theme]` 祖先的属性变化 + 系统暗色偏好变化，
 * 重渲染成当前主题的图。
 */
let themeObserver: MutationObserver | null = null;
let mediaQuery: MediaQueryList | null = null;
let lastTheme: MermaidThemeMode | null = null;

function onThemeMaybeChanged() {
  const next = resolveMermaidTheme();
  if (next === lastTheme) return;
  lastTheme = next;
  void render();
}

onMounted(() => {
  lastTheme = resolveMermaidTheme();
  const scope = rootRef.value?.closest("[data-theme]") ?? document.documentElement;
  if (typeof MutationObserver !== "undefined") {
    themeObserver = new MutationObserver(onThemeMaybeChanged);
    themeObserver.observe(scope, { attributes: true, attributeFilter: ["data-theme"] });
  }
  if (typeof window !== "undefined" && window.matchMedia) {
    mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    mediaQuery.addEventListener?.("change", onThemeMaybeChanged);
  }
});

onUnmounted(() => {
  if (debounceTimer) clearTimeout(debounceTimer);
  themeObserver?.disconnect();
  themeObserver = null;
  mediaQuery?.removeEventListener?.("change", onThemeMaybeChanged);
  mediaQuery = null;
  if (typeof window !== "undefined") window.removeEventListener("keydown", onEscKeydown);
});
</script>
