<template>
  <div
    :class="classes"
    ref="containerRef"
    :data-theme="resolvedTheme"
    :role="liveRegion ? 'log' : undefined"
    :aria-live="liveRegion ? live : undefined"
    :aria-busy="liveRegion ? (isStreaming ? 'true' : 'false') : undefined"
    @click="handleContainerClick"
  >
    <div :class="ns.e('content')">
      <template v-for="block in blocks" :key="block.key">
        <!-- 已闭合的 mermaid 围栏块 → YdMermaid（渲染失败时组件内部回退代码块） -->
        <div v-if="block.mermaidCode !== undefined" :class="ns.e('block')">
          <YdMermaid :code="block.mermaidCode" />
        </div>
        <div v-else :class="ns.e('block')" v-html="block.html" />
      </template>
    </div>
    <!-- 光标是纯装饰：不隐藏会被读屏念成「黑色方块」，且每次块重渲染都念一遍 -->
    <span
      v-if="!final && streaming && showCursor"
      :class="ns.e('cursor')"
      :style="cursorStyle"
      aria-hidden="true"
      >{{ cursor }}</span
    >
  </div>
</template>

<script setup lang="ts">
import "./streaming-markdown.css";
import { ref, computed, watch, onUnmounted, nextTick } from "vue";
import { cn, normalizeDelay } from "../../../utils/core";
import { copyText } from "../../../utils/clipboard";
import { escapeHtml } from "../../../utils/escape-html.js";
import { sanitizeHtml } from "../../../utils/sanitize-html.js";
import { useConfig } from "../../../composables/use-config";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { useNamespace } from "../../../composables/use-namespace";
import type { Props } from "./types";
import {
  MARKDOWN_DOMPURIFY_CONFIG,
  createMarkedRenderer,
  plainCodeShell,
} from "../markdown/create-marked-renderer";

// 独立 URI 白名单校验（safe-href）：拦截 javascript:/vbscript:/data: 等可编程载体
import { fixBrokenMarkdown } from "../../../utils/streaming-markdown.js";
import { createStreamingBlockSplitter } from "../../../utils/streaming-block-split.js";
import { recordStreamingParseCall } from "../../../utils/streaming-render-stats.js";
import { extractMermaidFence } from "../../../utils/mermaid-render.js";
import { hydrateMathMarks } from "../../../utils/math-render.js";
import { hydrateShikiBlocks, shikiPlaceholder } from "../../../utils/shiki-render.js";
import YdMermaid from "../mermaid/mermaid.vue";

// DOMPurify 白名单单源于 create-marked-renderer（I3/W4-1 收敛，此前与 markdown.vue 各一份）
const DOMPURIFY_CONFIG = MARKDOWN_DOMPURIFY_CONFIG;

interface MarkdownDeps {
  markedInstance: import("marked").Marked;
}
let depsCache: MarkdownDeps | null = null;

// 流式期间关闭语法高亮，代码块按纯文本渲染，避免每 token 块整段重高亮导致闪烁；
// 仅在内容完成后（final / 非 streaming）开启高亮，即主流「second-pass」模式。
let highlightCode = true;

async function ensureDeps(t: (key: string) => string): Promise<MarkdownDeps> {
  if (depsCache) return depsCache;
  const markedInstance = await createMarkedRenderer({
    copyLabel: () => t("streamingMarkdown.copy"),
    math: props.math,
    // second-pass 高亮闸门：仅完成态出 shiki 占位（流式期保持纯文本），
    // v-html 提交后由 hydrateShikiBlocks 换成消毒产物（独立白名单，不放宽主配置）
    renderCode: ({ text, lang, langLabel, copyBtn }) => {
      if (highlightCode) {
        return shikiPlaceholder(text, lang, copyBtn);
      }
      // 流式中：text 未经高亮器转义，需手动转义后再插入
      return plainCodeShell({ langLabel, copyBtn, codeHtml: escapeHtml(text) });
    },
  });
  depsCache = { markedInstance };
  return depsCache!;
}

defineOptions({
  name: "YdStreamingMarkdown",
});

const props = withDefaults(defineProps<Props>(), {
  content: "",
  streaming: true,
  cursor: "▋",
  cursorColor: "",
  showCursor: true,
  debounceInterval: 50,
  final: false,
  autoScroll: true,
  math: false,
  live: "polite",
});

const emit = defineEmits<{
  (e: "done"): void;
}>();

const ns = useNamespace("yd-streaming-markdown");
const { size: configSize, theme: configTheme } = useConfig();
const { t } = useI18nSafe();
const containerRef = ref<HTMLDivElement | null>(null);

interface BlockView {
  /** 稳定 key：块起始偏移，增量提交后只增不移，DOM 跨 tick 复用 */
  key: number;
  html: string;
  /** 已闭合的 mermaid 围栏内容；存在时该块改渲 YdMermaid（html 仍保留作复制/回退） */
  mermaidCode?: string;
}
const blocks = ref<BlockView[]>([]);

const resolvedSize = computed(() => props.size ?? configSize.value);

const resolvedTheme = computed<"light" | "dark">(() =>
  configTheme.value === "dark" ? "dark" : "light",
);

/** 「还在流」的唯一定义：`final` 一旦为真，即使 `streaming` 还没复位也算结束 */
const isStreaming = computed(() => props.streaming && !props.final);

/** live region 开关（`live="off"` 时整个不挂 role/aria-live） */
const liveRegion = computed(() => props.live !== "off");

const classes = computed(() =>
  cn(
    ns.b(),
    `yd-streaming-markdown--${resolvedSize.value}`,
    `yd-streaming-markdown--${resolvedTheme.value}`,
    { [ns.is("streaming")]: isStreaming.value },
    { [ns.is("final")]: props.final },
  ),
);

const cursorStyle = computed(() => {
  const style: Record<string, string> = {};
  if (props.cursorColor) {
    style["--yd-streaming-cursor-color"] = props.cursorColor;
  }
  return style;
});

// 块级增量渲染（R6）：增量切分器把累积原文分成顶层块，稳定块按
// 「高亮模式 + 块原文」缓存 parse+sanitize 结果，尾块每 tick 补全重解析。
// 新一轮内容（组件复用）时整体重置。
let splitBlocks = createStreamingBlockSplitter();
let blockCache = new Map<string, string>();
const BLOCK_CACHE_LIMIT = 500;

function resetStreamState() {
  splitBlocks = createStreamingBlockSplitter();
  blockCache = new Map();
}

function parseBlockHtml(deps: MarkdownDeps, source: string, cacheKey: string | null): string {
  if (cacheKey !== null) {
    const hit = blockCache.get(cacheKey);
    if (hit !== undefined) {
      // LRU 命中续期：移到队尾，满员时逐出的是真正最久未用的块
      blockCache.delete(cacheKey);
      blockCache.set(cacheKey, hit);
      return hit;
    }
  }
  recordStreamingParseCall(source.length);
  const html = sanitizeHtml(deps.markedInstance.parse(source) as string, DOMPURIFY_CONFIG);
  if (cacheKey !== null) {
    if (blockCache.size >= BLOCK_CACHE_LIMIT) {
      const oldest = blockCache.keys().next().value;
      if (oldest !== undefined) blockCache.delete(oldest);
    }
    blockCache.set(cacheKey, html);
  }
  return html;
}

// Render markdown content
async function renderMarkdown(content: string, isFinal = false) {
  if (!content) {
    blocks.value = [];
    return;
  }
  // SSR / 无 DOM 环境：DOMPurify 依赖浏览器 document，跳过渲染以免崩溃，
  // 客户端挂载后 debounce 触发完整渲染（初始均为空，避免 hydration 不一致）
  if (typeof window === "undefined") {
    blocks.value = [];
    return;
  }
  try {
    const deps = await ensureDeps(t);
    // 仅完成态启用语法高亮（second-pass）；缓存 key 含模式位，两遍互不污染
    highlightCode = isFinal || !props.streaming;
    const mode = highlightCode ? "h" : "p";
    // 完成态消息末尾常无换行（闭合围栏停在 EOF）：补一个虚拟换行让末行提交；
    // 流式期不补，维持「半行不提交起点」的不接管语义
    const src = highlightCode && !content.endsWith("\n") ? content + "\n" : content;
    const { starts, tailClosed } = splitBlocks(src);
    const views: BlockView[] = [];
    if (starts.length === 0) {
      // 全文尚无完整行（无 \n）：整体作为临时尾块渲染，首行收尾后并入 key 0 正式块
      views.push({ key: 0, html: parseBlockHtml(deps, fixBrokenMarkdown(content), null) });
    }
    const lastIdx = starts.length - 1;
    for (const [i, start] of starts.entries()) {
      const text = src.slice(start, starts[i + 1] ?? src.length);
      const isTail = i === lastIdx;
      // 稳定块（非尾块，或尾块已闭合）才进缓存；尾块一律先补全断裂标记
      const stable = !isTail || tailClosed;
      const source = isTail ? fixBrokenMarkdown(text) : text;
      const html = parseBlockHtml(deps, source, stable ? `${mode}\u0000${text}` : null);
      // mermaid 接管仅在围栏闭合（块稳定）后进行，流式期照常显示代码
      const mermaidCode = stable ? extractMermaidFence(text) : null;
      views.push(mermaidCode !== null ? { key: start, html, mermaidCode } : { key: start, html });
    }
    blocks.value = views;
    await nextTick();
    scrollToBottomIfNeeded();
    if (props.math && containerRef.value) void hydrateMathMarks(containerRef.value);
    // renderer 仅在完成态出 shiki 占位，流式期无占位节点即自然 no-op
    if (containerRef.value) void hydrateShikiBlocks(containerRef.value);
  } catch {
    blocks.value = [{ key: 0, html: sanitizeHtml(content, DOMPURIFY_CONFIG) }];
  }
}

// 事件委托处理代码块复制按钮（内联 onclick 已被移除，避免 CSP/inline 限制）
function handleContainerClick(event: MouseEvent) {
  const target = event.target as HTMLElement;
  const btn = target.closest<HTMLButtonElement>("[data-yd-copy]");
  if (!btn || !containerRef.value) return;
  event.preventDefault();
  // 正常走 .hljs-pre 作用域；happy-dom 的 DOMPurify 会把孤立的顶层 div 拆包
  // （见 markdown-security.test.ts 说明），此时退回块包装层定位同一代码块
  const scope =
    btn.closest<HTMLElement>(".hljs-pre") ?? btn.closest<HTMLElement>(`.${ns.b()}__block`);
  const code = (scope?.querySelector("code")?.textContent ?? "").trim();
  if (!code) return;
  const settle = () => {
    if (copyResetTimer) clearTimeout(copyResetTimer);
    btn.textContent = t("streamingMarkdown.copied");
    copyResetTimer = setTimeout(() => {
      btn.textContent = t("streamingMarkdown.copy");
    }, 2000);
  };
  void copyText(code).then((ok) => {
    if (ok) settle();
  });
}

// 仅在用户位于底部附近时自动滚动，避免打断阅读
function scrollToBottomIfNeeded() {
  if (!props.autoScroll || !containerRef.value) return;
  const el = containerRef.value;
  const threshold = 80;
  if (el.scrollHeight - el.scrollTop - el.clientHeight <= threshold) {
    el.scrollTop = el.scrollHeight;
  }
}

// Debounced render
let renderTimer: ReturnType<typeof setTimeout> | null = null;
// 复制按钮复位定时器：btn 在块重渲染/卸载后脱离文档，卸载时需清除
let copyResetTimer: ReturnType<typeof setTimeout> | null = null;

function debouncedRender(content: string) {
  if (renderTimer) clearTimeout(renderTimer);
  // `NaN` / 负数会被 setTimeout 钳到 ≈0ms ⇒ 每个分片都立即渲染，防抖整条失效；
  // `Infinity` 则触发 TimeoutOverflowWarning 并同样钳到 1ms。`0` 合法（不防抖）。
  renderTimer = setTimeout(
    () => {
      void renderMarkdown(content, props.final);
      renderTimer = null;
    },
    normalizeDelay(props.debounceInterval, 50),
  );
}

watch(() => props.content, debouncedRender, { immediate: true });

// finalize 防重入：final 与 streaming 两个来源可能在同一 tick 触发，
// 且需清除 pending 的 debounce timer 避免 final 后再来一次旧内容渲染。
let finalized = false;

function finalizeRender() {
  if (finalized) return;
  finalized = true;
  if (renderTimer) {
    clearTimeout(renderTimer);
    renderTimer = null;
  }
  void renderMarkdown(props.content, true);
  emit("done");
}

watch(
  () => props.final,
  (isFinal, wasFinal) => {
    if (isFinal && !wasFinal) {
      finalizeRender();
    } else if (!isFinal && wasFinal) {
      // 新一轮内容，允许再次 finalize
      finalized = false;
      resetStreamState();
    }
  },
);

watch(
  () => props.streaming,
  (isStreaming, wasStreaming) => {
    if (wasStreaming && !isStreaming) {
      finalizeRender();
    } else if (isStreaming && !wasStreaming) {
      // 新一轮流式开始，允许再次 finalize
      finalized = false;
      resetStreamState();
    }
  },
);

onUnmounted(() => {
  if (renderTimer) clearTimeout(renderTimer);
  if (copyResetTimer) clearTimeout(copyResetTimer);
});

defineExpose({
  scrollToBottom: () => {
    if (containerRef.value) containerRef.value.scrollTop = containerRef.value.scrollHeight;
  },
  getRenderedHtml: () => blocks.value.map((b) => b.html).join(""),
});
</script>
