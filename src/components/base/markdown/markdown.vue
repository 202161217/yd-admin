<template>
  <div :class="classes" ref="containerRef" :data-theme="effectiveTheme" @click="handleContentClick">
    <!-- Toolbar -->
    <MarkdownToolbar
      v-if="showToolbar && editable"
      :toolbars="toolbars"
      :can-undo="canUndo"
      :can-redo="canRedo"
      :theme="effectiveTheme"
      :mode="mode"
      :is-fullscreen="isFullscreen"
      @undo="handleUndo"
      @redo="handleRedo"
      @insert="handleInsert"
      @wrap="handleWrap"
      @find-replace="showFindReplace = !showFindReplace"
      @emoji="showEmojiPicker = !showEmojiPicker"
      @toc="showToc = !showToc"
      @export="handleExport"
      @print="handlePrint"
      @update:theme="(t: 'light' | 'dark' | 'auto') => config.setTheme?.(t)"
      @update:mode="(v: 'edit' | 'preview' | 'split') => (mode = v)"
      @fullscreen="toggleFullscreen"
    />

    <!-- Stats bar (bottom) -->
    <div v-if="showToolbar && editable && showStats" :class="ns.e('stats-bar')">
      <span>{{ stats.words }} {{ t("markdown.words") }}</span>
      <span>{{ stats.chars }} {{ t("markdown.characters") }}</span>
      <span>{{ stats.lines }} {{ t("markdown.lines") }}</span>
    </div>

    <!-- Error banner -->
    <div v-if="parseError" :class="ns.e('error')">
      <span>{{ parseError }}</span>
      <!-- 关闭按钮只有「×」，必须有可访问名（R21） -->
      <button
        type="button"
        :class="ns.e('error-dismiss')"
        :aria-label="t('markdown.dismissError')"
        @click="parseError = null"
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>

    <!-- Find & Replace bar -->
    <div v-if="showFindReplace" :class="ns.e('find-replace')">
      <div :class="ns.e('find-replace-row')">
        <input
          ref="findInputRef"
          v-model="findQuery"
          :placeholder="t('markdown.find')"
          :class="ns.e('find-replace-input')"
          @keydown="handleFindInputKeydown($event, 'next')"
          @keydown.esc="showFindReplace = false"
        />
        <span :class="ns.e('find-replace-count')">
          {{ findCount > 0 ? `${findIndex + 1}/${findCount}` : t("markdown.noResult") }}
        </span>
        <button
          type="button"
          :class="ns.e('btn')"
          :title="t('markdown.findPrev')"
          @click="handleFindPrev"
        >
          <YdIcon name="chevronUp" :size="14" />
        </button>
        <button
          type="button"
          :class="ns.e('btn')"
          :title="t('markdown.findNext')"
          @click="handleFindNext"
        >
          <YdIcon name="chevronDown" :size="14" />
        </button>
      </div>
      <div :class="ns.e('find-replace-row')">
        <input
          v-model="replaceQuery"
          :placeholder="t('markdown.replace')"
          :class="ns.e('find-replace-input')"
          @keydown="handleFindInputKeydown($event, 'replace')"
        />
        <button
          type="button"
          :class="ns.e('btn')"
          :title="t('markdown.replaceOne')"
          @click="handleReplaceOne"
        >
          <YdIcon name="replace" :size="14" />
        </button>
        <button
          type="button"
          :class="ns.e('btn')"
          :title="t('markdown.replaceAll')"
          @click="handleReplaceAll"
        >
          <YdIcon name="replace-all" :size="14" />
        </button>
      </div>
    </div>

    <!-- Emoji picker dropdown -->
    <div v-if="showEmojiPicker" :class="ns.e('emoji-picker')">
      <div :class="ns.e('emoji-categories')">
        <button
          v-for="(cat, idx) in emojiCategories"
          :key="idx"
          type="button"
          :class="[
            ns.e('emoji-cat-btn'),
            { [ns.em('emoji-cat-btn', 'active')]: activeEmojiCat === idx },
          ]"
          @click="activeEmojiCat = idx"
        >
          {{ cat.icon }}
        </button>
      </div>
      <div :class="ns.e('emoji-grid')">
        <button
          v-for="emoji in currentEmojis"
          :key="emoji"
          type="button"
          :class="ns.e('emoji-item')"
          @click="insertEmoji(emoji)"
        >
          {{ emoji }}
        </button>
      </div>
    </div>

    <!-- Editor mode -->
    <div v-if="editable && mode === 'edit'" :class="ns.e('editor')">
      <textarea
        ref="textareaRef"
        v-model="localValue"
        :class="[textareaClasses, { [ns.em('textarea', 'drag-over')]: isDragOver }]"
        :placeholder="placeholder"
        :style="{ height: height }"
        @input="handleInput"
        @keydown="handleKeydown"
        @dragover.prevent="isDragOver = true"
        @dragleave="isDragOver = false"
        @drop.prevent="handleDrop"
      />
    </div>

    <!-- Preview mode -->
    <div v-else-if="!editable || mode === 'preview'" :class="previewClasses">
      <!-- TOC sidebar -->
      <div v-if="showToc && tocItems.length > 0" :class="ns.e('toc')">
        <div :class="ns.e('toc-title')">{{ t("markdown.toc") }}</div>
        <div
          v-for="item in tocItems"
          :key="item.id"
          :class="[ns.e('toc-item'), ns.em('toc-item', `h${item.level}`)]"
          @click="scrollToHeading(item.id)"
        >
          {{ item.text }}
        </div>
      </div>
      <div :class="ns.e('content')" ref="previewContentRef">
        <!-- 块级渲染：只有内容变化的块重建 DOM（见 utils/markdown-blocks.ts 头注） -->
        <template v-if="blockViews">
          <div
            v-for="block in blockViews"
            :key="block.key"
            :class="ns.e('block')"
            :data-yd-block-key="block.domKey"
            v-html="block.html"
          />
        </template>
        <!-- 退回整篇单节点渲染：块数超限（maxBlocks）或解析异常 -->
        <div v-else v-html="fallbackHtml" />
      </div>
    </div>

    <!-- Split mode -->
    <div v-if="mode === 'split' && editable" :class="ns.e('split')">
      <div :class="ns.e('split-editor')">
        <textarea
          ref="splitTextareaRef"
          v-model="localValue"
          :class="[textareaClasses, { [ns.em('textarea', 'drag-over')]: isDragOver }]"
          :placeholder="placeholder"
          @input="handleInput"
          @keydown="handleKeydown"
          @scroll="handleEditorScroll"
          @dragover.prevent="isDragOver = true"
          @dragleave="isDragOver = false"
          @drop.prevent="handleDrop"
        />
      </div>
      <div ref="splitPreviewRef" :class="ns.e('split-preview')" @scroll="handlePreviewScroll">
        <div v-if="showToc && tocItems.length > 0" :class="ns.e('toc')">
          <div :class="ns.e('toc-title')">{{ t("markdown.toc") }}</div>
          <div
            v-for="item in tocItems"
            :key="item.id"
            :class="[ns.e('toc-item'), ns.em('toc-item', `h${item.level}`)]"
            @click="scrollToHeading(item.id)"
          >
            {{ item.text }}
          </div>
        </div>
        <div :class="ns.e('content')" ref="splitContentRef">
          <template v-if="blockViews">
            <div
              v-for="block in blockViews"
              :key="block.key"
              :class="ns.e('block')"
              :data-yd-block-key="block.domKey"
              v-html="block.html"
            />
          </template>
          <div v-else v-html="fallbackHtml" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./markdown.css";
import {
  ref,
  computed,
  watch,
  onMounted,
  onUnmounted,
  nextTick,
  createVNode,
  render as mountVNode,
  getCurrentInstance,
} from "vue";
import YdCodeBlock from "../code-block/code-block.vue";
import {
  MARKDOWN_DOMPURIFY_CONFIG,
  createMarkedRenderer,
  plainCodeShell,
} from "./create-marked-renderer";
import { emojiCategories } from "./emoji-data";
import { logger } from "../../../utils/logger";
import { cn, debounce } from "../../../utils/core";
import { copyText } from "../../../utils/clipboard";
import { escapeHtml } from "../../../utils/escape-html.js";
import { sanitizeHtml } from "../../../utils/sanitize-html.js";
import { renderMermaidSvgCached } from "../../../utils/mermaid-render.js";
import type { MermaidThemeMode } from "../../../utils/mermaid-render.js";
import { hydrateMathMarks } from "../../../utils/math-render.js";
import { hydrateShikiBlocks, shikiPlaceholder } from "../../../utils/shiki-render.js";
import { safeEncodeURIComponent } from "../../../utils/safe-encode-uri.js";
import { scrollBehavior } from "../../../utils/prefers-reduced-motion.js";
import { useConfig } from "../../../composables/use-config";
import { useBodyScrollLock } from "../../../composables/use-body-scroll-lock";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales";
import MarkdownToolbar from "./markdown-toolbar.vue";
import YdIcon from "../icon/icon.vue";
import { useMarkdownEditor } from "./use-markdown-editor";
import {
  buildMarkdownBlocks,
  createMarkdownBlockCache,
  extractHeadings,
  type MarkdownBlockView,
} from "../../../utils/markdown-blocks";
import type { ComponentSize } from "../../../types";

// DOMPurify 白名单单源于 create-marked-renderer；本组件附加 codeBlock 接管
// 占位的语言标记（值是 encodeURIComponent 短安全串，注入安全）
const DOMPURIFY_CONFIG = {
  ...MARKDOWN_DOMPURIFY_CONFIG,
  ALLOWED_ATTR: [...MARKDOWN_DOMPURIFY_CONFIG.ALLOWED_ATTR, "data-yd-code-lang"],
};

interface MarkdownDeps {
  markedInstance: import("marked").Marked;
}

let depsCache: MarkdownDeps | null = null;

async function ensureDeps(): Promise<MarkdownDeps> {
  if (depsCache) return depsCache;
  const markedInstance = await createMarkedRenderer({
    copyLabel: () => t("markdown.copy"),
    math: props.math,
    // code 围栏策略（本组件四分支，全部实时读 props——既有的
    // 「renderer 读 props 实时值」隐式契约由这些闭包保持）
    renderCode: ({ text, lang, langLabel, copyBtn }) => {
      // mermaid 围栏：先出代码块占位，渲染完成后由 hydrateMermaidBlocks 换成消毒 SVG。
      // 图上代码不进 data-* 属性：DOMPurify SAFE_FOR_XML 会剥掉含 `-->` 的属性值
      // （mermaid 边语法几乎必然命中），水合时直接读回退 <code> 的 textContent
      if (lang === "mermaid") {
        return `<div class="yd-md-mermaid">${plainCodeShell({ langLabel, copyBtn, codeHtml: escapeHtml(text) })}</div>`;
      }
      // codeBlock 接管模式：内层只出纯 escaped（YdCodeBlock 挂载后自行走 shiki
      // 高亮），不产 shiki 占位——避免「占位水合 + 组件接管」双重异步渲染
      if (props.codeBlock) {
        const langAttr = safeEncodeURIComponent(lang || "");
        return `<div class="yd-md-code" data-yd-code-lang="${langAttr}">${plainCodeShell({ langLabel, copyBtn, codeHtml: escapeHtml(text) })}</div>`;
      }
      // 默认高亮：escaped 保底占位，v-html 提交后由 hydrateShikiBlocks 替换为
      // 消毒产物（独立白名单，不放宽共享 DOMPURIFY_CONFIG）；
      // highlight 关闭或语言未收录时占位本身即最终形态（纯文本代码块）
      if (props.highlight) {
        return shikiPlaceholder(text, lang, copyBtn);
      }
      return plainCodeShell({ langLabel, copyBtn, codeHtml: escapeHtml(text) });
    },
  });
  depsCache = { markedInstance };
  return depsCache!;
}

defineOptions({
  name: "YdMarkdown",
});

interface Props {
  /** v-model绑定值 */
  modelValue?: string;
  /** 是否可编辑 */
  editable?: boolean;
  /** 是否显示工具栏 */
  showToolbar?: boolean;
  /** 尺寸 */
  size?: ComponentSize;
  /** 占位符 */
  placeholder?: string;
  /** 是否启用代码高亮（shiki 懒加载可选 peer，双主题 CSS 变量产物） */
  highlight?: boolean;
  /** 代码块交由 YdCodeBlock 渲染（行号 + 统一复制交互，默认关保持原 HTML 输出） */
  codeBlock?: boolean;
  /** 数学公式渲染（katex 懒加载；`$..$`/`\(..\)` 行内、`$$..$$`/`\[..\]` 块级，默认关） */
  math?: boolean;
  /** 编辑器高度 */
  height?: string;
  /** 工具栏按钮配置 */
  toolbars?: string[];
  /** 是否启用全屏 */
  fullscreen?: boolean;
  /** 是否显示统计信息 */
  showStats?: boolean;
  /** 是否显示目录 */
  showToc?: boolean;
  /** 预览主题（本地覆盖，不传则继承 ConfigProvider 的全局 theme） */
  theme?: "light" | "dark" | "auto";
  /** 图片上传回调 */
  onImageUpload?: (file: File) => Promise<string>;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  editable: false,
  showToolbar: true,
  placeholder: t("markdown.placeholder"),
  highlight: true,
  codeBlock: false,
  math: false,
  height: "300px",
  toolbars: () => [
    "undo",
    "redo",
    "h1",
    "h2",
    "h3",
    "h4",
    "bold",
    "italic",
    "strikethrough",
    "code",
    "quote",
    "ul",
    "ol",
    "task",
    "link",
    "image",
    "table",
    "codeblock",
    "hr",
    "findReplace",
    "emoji",
    "toc",
    "export",
    "print",
    "theme",
  ],
  fullscreen: false,
  showStats: true,
  showToc: false,
  theme: "auto",
  onImageUpload: undefined,
});

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
  (e: "change", value: string): void;
  (e: "update:fullscreen", value: boolean): void;
}>();

const ns = useNamespace("yd-markdown");
const config = useConfig();
const { size: configSize, theme: configTheme } = config;
const textareaRef = ref<HTMLTextAreaElement | null>(null);
const splitTextareaRef = ref<HTMLTextAreaElement | null>(null);
const containerRef = ref<HTMLDivElement | null>(null);
/**
 * 分屏右侧的**滚动容器**。
 *
 * ⚠️ 它必须是 `.yd-markdown__split-preview` 而不是 `.yd-markdown__content`：
 * CSS 里 `overflow-y: auto` 挂在 split-preview 上（`markdown.css` 的
 * `.yd-markdown__split-preview`），content 是 `overflow: visible` 的普通块。
 * 此前 `previewRef` 指向 content，于是 `previewRef.scrollTop = …` 写进一个
 * 不可滚动的元素（静默无效），同步滚动**两个方向都没接线**（真机实测：
 * 滚预览编辑器不动、滚编辑器预览不动）。同理 `scrollToHeading` 也读错了容器。
 */
const splitPreviewRef = ref<HTMLDivElement | null>(null);
/** 预览态（非分屏）的滚动容器：`overflow-y: auto` 挂在 content 上（见 markdown.css） */
const previewContentRef = ref<HTMLDivElement | null>(null);
/** 分屏模式下右侧的内容容器（水合作用域 + TOC 定位都用它） */
const splitContentRef = ref<HTMLDivElement | null>(null);
const findInputRef = ref<HTMLInputElement | null>(null);
const mode = ref<"edit" | "preview" | "split">("edit");
const isFullscreen = ref(props.fullscreen);
// 全屏编辑态锁 body 滚动（引用计数基建，同 mermaid/artifacts-panel）
useBodyScrollLock(isFullscreen);
/** Escape 层级栈：与宿主 Modal / Drawer 叠开时只有最上层响应 */
const escapeLayer = useEscapeLayer(isFullscreen);
const parseError = ref<string | null>(null);

// Feature states
const showFindReplace = ref(false);
const showEmojiPicker = ref(false);
const showToc = ref(props.showToc);
const isDragOver = ref(false);
const activeEmojiCat = ref(0);
const findQuery = ref("");
const replaceQuery = ref("");
const findIndex = ref(-1);
const findCount = ref(0);
// Cached find results for performance
const cachedFindResults = ref<{ positions: Array<{ pos: number; end: number }>; count: number }>({
  positions: [],
  count: 0,
});

// Sync scroll state
let isEditorScrolling = false;
let isPreviewScrolling = false;
let syncScrollRaf: number | null = null;

const resolvedSize = computed(() => props.size ?? configSize.value);
const localValue = ref(props.modelValue);

// Word count statistics
const stats = computed(() => {
  const text = localValue.value || "";
  const chars = text.length;
  const lines = text ? text.split("\n").length : 0;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return { chars, words, lines };
});

// Table of contents from headings
interface TocItem {
  id: string;
  text: string;
  level: number;
}

/**
 * 当前可见内容的完整 HTML（TOC 提取与打印共用）。
 *
 * 块级渲染下由各块拼接；退回整篇时就是 `fallbackHtml`。
 * 拼接是 `join` 一次，成本可忽略（40k 字文档 ≈ 0.05 ms）。
 */
const renderedHtml = computed(() => {
  const views = blockViews.value;
  if (views === null) return fallbackHtml.value;
  return views.map((v) => v.html).join("");
});

const tocItems = computed<TocItem[]>(() => {
  const views = blockViews.value;
  if (views !== null) {
    // 块级渲染：逐块提取（每块 html 已经很小），避免对整篇再跑一遍正则
    return views.flatMap((v) => extractHeadings(v.html));
  }
  return extractHeadings(fallbackHtml.value);
});

// Current emojis for active category
const currentEmojis = computed(() => emojiCategories[activeEmojiCat.value]?.emojis ?? []);

watch(
  () => props.modelValue,
  (val) => {
    localValue.value = val;
  },
);

watch(
  () => props.showToc,
  (val) => {
    showToc.value = val;
  },
);

// Focus find input when opened
watch(showFindReplace, (val) => {
  if (val) {
    void nextTick(() => {
      findInputRef.value?.focus();
    });
  }
});

// Markdown editor logic - Sync active textarea ref based on mode and template ref availability
const activeTextareaRef = computed(() =>
  mode.value === "split" ? splitTextareaRef.value : textareaRef.value,
);

const {
  insertText,
  wrapSelection,
  undo,
  redo,
  canUndo,
  canRedo,
  handleKeydown,
  replaceOne,
  replaceAll: replaceAllText,
} = useMarkdownEditor({
  value: localValue,
  onUpdate: (val: string) => {
    localValue.value = val;
    emit("update:modelValue", val);
    emit("change", val);
  },
  textareaRef: activeTextareaRef,
});

// Debounced markdown rendering
const RENDER_DEBOUNCE = 150;

/**
 * 块视图（P2 块级增量）。
 *
 * `null` = 切不动，模板走整篇 `v-html`（`fallbackHtml`）；`[]` = 文档没有可见块
 * （空串 / 纯空白 / 只有 link 定义）。两者语义不同，见 `buildMarkdownBlocks` 的 JSDoc。
 */
const blockViews = ref<MarkdownBlockView[] | null>(null);
/** 退回整篇渲染时的 HTML（块数超限 / 解析异常） */
const fallbackHtml = ref("");
/** 块级渲染的 LRU 缓存，跨渲染复用（实例级：renderer 是 props 相关的，缓存不能跨实例） */
let blockCache = createMarkdownBlockCache();

/** 渲染模式位：进缓存键。必须覆盖所有影响 renderer 输出的 props。 */
const renderMode = computed(() =>
  [
    props.highlight ? "hl" : "plain",
    props.codeBlock ? "cb" : "raw",
    props.math ? "math" : "nomath",
  ].join("|"),
);

// 事件委托处理代码块复制按钮（inline onclick 会被 DOMPurify 剥离）
// 复位定时器持有的 btn 在块重渲染/卸载后会脱离文档，写它是 GC 垃圾；
// 记录 id 以便覆盖与卸载时清除
let copyResetTimer: ReturnType<typeof setTimeout> | null = null;

function handleContentClick(event: MouseEvent) {
  const target = event.target as HTMLElement;
  const btn = target.closest<HTMLButtonElement>("[data-yd-copy]");
  if (!btn) return;
  event.preventDefault();
  const pre = btn.closest<HTMLElement>(".hljs-pre");
  const codeText = (pre?.querySelector("code")?.textContent ?? "").trim();
  if (!codeText) return;
  const settle = () => {
    if (copyResetTimer) clearTimeout(copyResetTimer);
    btn.textContent = t("markdown.copied");
    copyResetTimer = setTimeout(() => {
      btn.textContent = t("markdown.copy");
    }, 2000);
  };
  void copyText(codeText).then((ok) => {
    if (ok) settle();
  });
}

async function renderMarkdown(val: string) {
  if (!val) {
    // 清空内容：块 DOM 全部被 Vue 移除，挂载账必须同步清掉（否则泄漏实例作用域）
    unmountCodeBlocks();
    blockViews.value = [];
    fallbackHtml.value = "";
    parseError.value = null;
    return;
  }
  // SSR / 无 DOM 环境：DOMPurify 依赖浏览器 document，跳过渲染以免崩溃，
  // 客户端挂载后 debounce 触发完整渲染（初始均为空，避免 hydration 不一致）
  if (typeof window === "undefined") {
    blockViews.value = [];
    fallbackHtml.value = "";
    parseError.value = null;
    return;
  }
  try {
    const deps = await ensureDeps();
    // 块级增量：lex 整篇（地板价），只对内容变化的块 parse + sanitize。
    // 消毒占整条管线的 81%（真机 40k 字实测），所以缓存必须含 sanitize 产物。
    const views = buildMarkdownBlocks(deps.markedInstance, val, blockCache, {
      mode: renderMode.value,
      sanitizeConfig: DOMPURIFY_CONFIG,
    });
    if (views === null) {
      // 块数超限：退回整篇单节点渲染（极端文档不产生上万个 vnode）。
      // ⚠️ 必须先卸载全部块级挂载：退回路径的 v-html 会整棵替换 DOM，而退回模式下
      // hydrateCodeBlocks 以空 key（""）记账 —— 若不清账，第二次退回渲染时
      // `codeMounts.has("")` 会跳过重挂，代码块随 v-html 替换直接消失；
      // 且旧实例的响应式作用域无人卸载（泄漏）。
      unmountCodeBlocks();
      blockViews.value = null;
      fallbackHtml.value = sanitizeHtml(deps.markedInstance.parse(val) as string, DOMPURIFY_CONFIG);
    } else {
      // 只卸载「将要消失」的块里的 YdCodeBlock：块 key 未变的实例原地保留
      reconcileCodeBlocks(views);
      blockViews.value = views;
      fallbackHtml.value = "";
    }
    parseError.value = null;
  } catch (e) {
    const log = logger.create("markdown");
    log.error("Markdown parse error:", e);
    // 错误条是**用户可见**的，不能写死英文（R21）
    parseError.value = t("markdown.renderFailed");
    // 退回整篇渲染：同上，先清掉块级挂载账（DOM 即将被 v-html 整棵替换）
    unmountCodeBlocks();
    blockViews.value = null;
    fallbackHtml.value = sanitizeHtml(val, DOMPURIFY_CONFIG);
  }
  void nextTick(() => {
    const scope = hydrateScope();
    if (!scope) return;
    void hydrateMermaidBlocks(scope);
    hydrateCodeBlocks(scope);
    if (props.math) void hydrateMathMarks(scope);
    // shiki 产物是双主题变量对（--shiki-light/--shiki-dark），主题切换由组件 CSS
    // 按容器 data-theme 驱动，水合结果与主题无关，无需随主题重跑
    if (props.highlight && !props.codeBlock) {
      void hydrateShikiBlocks(scope);
    }
  });
}

// mermaid 占位水合：v-html 每次渲染都会重建占位节点，token 令旧批次作废；
// 渲染成功前占位保持代码块形态（渐进增强，无闪空），失败（未安装/语法错）保留代码块。
let mermaidToken = 0;

/** 与 YdMermaid 同一判定：mermaid 主题烘焙进 SVG，必须按当前主题态渲染。 */
function resolveMermaidTheme(): MermaidThemeMode {
  if (typeof window === "undefined" || typeof document === "undefined") return "default";
  const el = containerRef.value;
  const explicit = el?.closest("[data-theme]")?.getAttribute("data-theme");
  if (explicit === "dark") return "dark";
  if (explicit) return "default";
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "default";
}

async function hydrateMermaidBlocks(root: HTMLElement) {
  const token = ++mermaidToken;
  const theme = resolveMermaidTheme();
  const nodes = Array.from(root.querySelectorAll<HTMLElement>(".yd-md-mermaid"));
  for (const el of nodes) {
    if (el.dataset.ydMermaidDone === "1") continue;
    el.dataset.ydMermaidDone = "1";
    // 代码从回退 <code> 节点读回（HTML 解析已还原实体），不走属性通道
    const code = el.querySelector("code")?.textContent ?? "";
    if (!code.trim()) continue;
    try {
      const svg = await renderMermaidSvgCached(code, theme);
      if (token !== mermaidToken) return;
      el.innerHTML = `<div class="yd-md-mermaid__svg">${svg}</div>`;
    } catch {
      // 保留代码块回退
    }
  }
}

/**
 * 水合扫描根：**当前可见的那个内容容器**。
 *
 * 分屏模式下有两份 `__content`（预览分支与分屏分支在模板里是**两个独立节点**），
 * 而 `containerRef` 指向组件根、会同时扫到不可见的那份，对已卸载的块做无用功。
 * 这里按 mode 取当前真实挂载的那个，避免把水合打到错误（或已脱离）的节点上。
 */
function hydrateScope(): HTMLElement | null {
  if (mode.value === "split" && props.editable) return splitContentRef.value;
  if (!props.editable || mode.value === "preview") return previewContentRef.value;
  return null;
}

// codeBlock 接管水合：把 .yd-md-code 占位挂载为 YdCodeBlock（行号/统一复制）。
// 挂载实例按「所属块 key」记账：块 key 不变的实例原地保留（这是块级增量的核心收益
// —— 每次输入不再全量卸载重挂），只卸载被替换或消失的块里的实例。
const codeMounts = new Map<string, HTMLElement[]>();
const vueInstance = getCurrentInstance();

function unmountCodeBlocks() {
  for (const el of codeMounts.values()) {
    for (const node of el) mountVNode(null, node);
  }
  codeMounts.clear();
}

/**
 * 渲染前对账：新视图里不存在的块，其挂载实例先卸载（DOM 即将被替换）。
 *
 * ⚠️ 比对基准必须是 `domKey`，不是 `key`。`codeMounts` 是在 `hydrateCodeBlocks`
 * 里按 **DOM 属性 `data-yd-block-key`（即 domKey）** 记账的 —— 因为那是水合时
 * 唯一能从元素上读到的标识。这里若拿长缓存键 `key` 去比对，两边永远不等，
 * 于是每帧都把所有实例判成「已消失」→ 全部卸载重挂（实测：`keptIdentity` 0/5，
 * 5 个 YdCodeBlock 每次输入重建一次，块级增量的收益全部丢掉）。
 */
function reconcileCodeBlocks(views: MarkdownBlockView[]) {
  if (codeMounts.size === 0) return;
  const live = new Set(views.map((v) => v.domKey));
  // 先收集再删除：边遍历边 delete 会改变 Map 迭代序（快照是必需的，不是无谓拷贝）
  const stale = [...codeMounts.keys()].filter((key) => !live.has(key));
  for (const key of stale) {
    for (const el of codeMounts.get(key)!) mountVNode(null, el);
    codeMounts.delete(key);
  }
}

function hydrateCodeBlocks(root: HTMLElement) {
  if (!props.codeBlock) return;
  // 块级渲染时按块定位挂载点；退回整篇渲染时整棵 content 是一个节点，key 记 ""
  const blocks: Array<{ key: string; el: HTMLElement }> = [];
  const blockEls = root.querySelectorAll<HTMLElement>("[data-yd-block-key]");
  if (blockEls.length > 0) {
    for (const el of blockEls) blocks.push({ key: el.dataset.ydBlockKey ?? "", el });
  } else {
    blocks.push({ key: "", el: root });
  }

  for (const { key, el } of blocks) {
    // 已挂载过的块跳过：同一 key 的 DOM 未被替换，实例仍然有效
    if (codeMounts.has(key)) continue;
    const mounted: HTMLElement[] = [];
    for (const target of el.querySelectorAll<HTMLElement>(".yd-md-code")) {
      /**
       * ⚠️ 安全解码（第九十二轮，与 `shiki-render.ts` 同一判据）：
       * `decodeURIComponent` 对非法百分号序列抛 `URIError`，而这里逐块循环、
       * 抛错会让**后续所有代码块**都挂载不上（不只是出错的那一个）。
       */
      let lang = "";
      const rawLang = target.dataset.ydCodeLang;
      if (rawLang) {
        try {
          lang = decodeURIComponent(rawLang);
        } catch {
          lang = "";
        }
      }
      // 代码文本从回退 <code> 读回（属性通道会被值级消毒剥除，见 R8 教训）
      const code = target.querySelector("code")?.textContent ?? "";
      const vnode = createVNode(YdCodeBlock, {
        code,
        language: lang || undefined,
        highlight: props.highlight,
        showLineNumbers: true,
      });
      vnode.appContext = vueInstance?.appContext ?? null;
      mountVNode(vnode, target);
      mounted.push(target);
    }
    if (mounted.length > 0) codeMounts.set(key, mounted);
  }
}

/**
 * 预览区是否需要渲染（I10 / markdown 二期）。
 *
 * `mode === "edit"` 时模板走编辑器分支，预览区被 `v-else-if` 排除、**不渲染**。
 * 但此前 `watch(localValue)` 无条件触发全量 parse + sanitize + 水合，纯编辑场景
 * （`mode` 的默认值就是 `edit`）每次输入都在为不可见的 DOM 做完整渲染。
 *
 * 这里把「是否需要产出 HTML」提为门控：不需要时跳过整条管线，只留一个 dirty 标记；
 * 切回 preview / split 时补渲染一次（watch mode）。TOC 与预览同源，同样被跳过。
 */
const needsPreviewRender = computed(() => !props.editable || mode.value !== "edit");
/** 跳过渲染期间内容已变化（切回预览时必须补渲染） */
let previewDirty = false;

const debouncedRender = debounce((val: string) => {
  if (!needsPreviewRender.value) {
    // 只为后续补渲染记脏；不解析、不消毒、不水合
    previewDirty = true;
    return;
  }
  previewDirty = false;
  void renderMarkdown(val);
}, RENDER_DEBOUNCE);

watch(localValue, debouncedRender, { immediate: true });

// 切回需要预览的模式时补渲染（此前跳过期间累积的最新内容）
watch(needsPreviewRender, (needed) => {
  if (!needed) return;
  if (!previewDirty) return;
  debouncedRender.cancel();
  previewDirty = false;
  // 预览容器在 mode 切换后**刚创建**：等一次 DOM 更新再渲染，
  // 否则 containerRef 仍为 null，mermaid / shiki / katex 的水合会静默跳过
  void nextTick(() => {
    void renderMarkdown(localValue.value);
  });
});

/**
 * 影响 `renderer.code` 的 props 变更时，重渲染（并让 `depsCache` 失效）。
 *
 * ⚠️ 2026-09-27 修正：重渲染此前只由 `watch(localValue)` 触发，于是同一实例上把
 * `highlight: true` 改成 `false`（或切换 `codeBlock`）**完全不生效**
 * —— 表现为「prop 声明了、改了却没反应」的静默缺陷（与 R7c 修的
 * 「highlight prop 声明未读取」同源：那次修的是「首次渲染」这一半，这一半管「变更」）。
 *
 * 这里列出 renderer 真正读取的 props（见 `ensureDeps` 的 `renderer.code`）：
 * `highlight` / `codeBlock`。
 *
 * **为什么还要清 `depsCache`**（诚实记录）：实测「只重渲染、不清缓存」在当前实现下
 * **也能通过** —— 因为 `renderer.code` 的回调里读的是 `props.xxx` 的**实时值**
 * （响应式对象解引用），而非构造时的快照，所以复用旧 renderer 仍会产出正确 HTML。
 * 保留 `depsCache = null` 是**防御性**选择：不要让正确性依赖「回调永不缓存 props 快照」
 * 这个**没有测试保护**的隐式契约（谁在 `renderer.code` 里加一行
 * `const hl = props.highlight` 提前取值，就会静默回退）。代价仅是 props 真正变化时
 * 重建一次 renderer（多源 watch 保证不会空触发）。
 */
watch([() => props.highlight, () => props.codeBlock, () => props.math], () => {
  depsCache = null;
  if (localValue.value) debouncedRender(localValue.value);
});

// Theme resolution: prefer local preview theme, fall back to global ConfigProvider theme
const effectiveTheme = computed<"light" | "dark" | "auto">(() => {
  if (props.theme && props.theme !== "auto") return props.theme;
  const t = configTheme.value;
  // configTheme may be a ThemeTokens object or unknown string from ConfigProvider
  if (typeof t === "string" && (t === "light" || t === "dark" || t === "auto")) {
    return t;
  }
  return "auto";
});

const classes = computed(() =>
  cn(
    ns.b(),
    `yd-markdown--${resolvedSize.value}`,
    { [ns.is("fullscreen")]: isFullscreen.value },
    `yd-markdown--${effectiveTheme.value}`,
  ),
);

const textareaClasses = computed(() =>
  cn("yd-markdown__textarea", props.editable && "yd-markdown__textarea--editable"),
);

const previewClasses = computed(() =>
  cn("yd-markdown__preview-wrap", { [ns.e("toc-open")]: showToc.value }),
);

function handleInput(e: Event) {
  const value = (e.target as HTMLTextAreaElement).value;
  // v-model already updates localValue, only emit external events here
  emit("update:modelValue", value);
  emit("change", value);
}

function handleInsert(text: string) {
  insertText(text);
}

function handleWrap(before: string, after: string) {
  wrapSelection(before, after);
}

function handleUndo() {
  undo();
}

function handleRedo() {
  redo();
}

// Drag & Drop image upload
async function handleDrop(e: DragEvent) {
  isDragOver.value = false;
  const files = e.dataTransfer?.files;
  if (!files || files.length === 0) return;

  for (const file of Array.from(files)) {
    if (!file.type.startsWith("image/")) continue;
    if (props.onImageUpload) {
      try {
        const url = await props.onImageUpload(file);
        insertText(`![${file.name}](${url})`);
      } catch (err) {
        const log = logger.create("markdown");
        log.error("Image upload failed:", err);
      }
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        insertText(`![${file.name}](${reader.result})`);
      };
      reader.readAsDataURL(file);
    }
  }
}

// Find & Replace handlers
function updateFindState() {
  const query = findQuery.value;
  if (!query) {
    cachedFindResults.value = { positions: [], count: 0 };
    findCount.value = 0;
    findIndex.value = -1;
    return;
  }

  // Cache all match positions for performance
  const regex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
  const text = localValue.value;
  const positions: Array<{ pos: number; end: number }> = [];
  let match: RegExpExecArray | null;

  // eslint-disable-next-line no-cond-assign
  while ((match = regex.exec(text)) !== null) {
    positions.push({ pos: match.index, end: match.index + match[0].length });
  }

  cachedFindResults.value = { positions, count: positions.length };
  findCount.value = positions.length;
  findIndex.value = positions.length > 0 ? 0 : -1;
}

watch(findQuery, updateFindState);

/**
 * ⚠️ 查找 / 替换框是真实 `<input>`：中文/日文/韩文输入法用 Enter 确认候选词时，
 * 浏览器派发的 keydown 依然带 `key === "Enter"`。旧写法直接前进到下一个匹配 /
 * 执行替换，结果是「输入 `zhong`，按 Enter 选词 → 跳走并吞掉候选词上屏」。
 * `isComposing` 是标准判定；`keyCode === 229` 兜底个别旧版 IME / 浏览器。
 */
function handleFindInputKeydown(event: KeyboardEvent, action: "next" | "replace") {
  if (event.key !== "Enter") return;
  if (event.isComposing || event.keyCode === 229) return;
  if (action === "replace") handleReplaceOne();
  else handleFindNext();
}

function handleFindNext() {
  if (!findQuery.value) return;
  const textarea = activeTextareaRef.value;
  if (!textarea) return;

  const positions = cachedFindResults.value.positions;
  if (positions.length === 0) return;

  // Find next position after current cursor
  const startPos = findIndex.value >= 0 ? textarea.selectionEnd : 0;
  let nextIdx = positions.findIndex((p) => p.pos >= startPos);

  // Wrap around to beginning if not found
  if (nextIdx === -1) {
    nextIdx = 0;
  }

  const pos = positions[nextIdx];
  if (pos) {
    textarea.focus();
    textarea.setSelectionRange(pos.pos, pos.end);
    findIndex.value = nextIdx;
  }
}

function handleFindPrev() {
  if (!findQuery.value) return;
  const textarea = activeTextareaRef.value;
  if (!textarea) return;

  const positions = cachedFindResults.value.positions;
  if (positions.length === 0) return;

  // Find previous position before current cursor
  const startPos = findIndex.value > 0 ? (textarea.selectionStart ?? 0) : localValue.value.length;
  let prevIdx = -1;

  for (let i = positions.length - 1; i >= 0; i--) {
    const pos = positions[i];
    if (pos && pos.pos < startPos) {
      prevIdx = i;
      break;
    }
  }

  // Wrap around to end if not found
  if (prevIdx === -1) {
    prevIdx = positions.length - 1;
  }

  const pos = positions[prevIdx];
  if (pos) {
    textarea.focus();
    textarea.setSelectionRange(pos.pos, pos.end);
    findIndex.value = prevIdx;
  }
}

function handleReplaceOne() {
  if (!findQuery.value) return;
  const textarea = activeTextareaRef.value;
  if (!textarea) return;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selected = localValue.value.substring(start, end);
  const regex = new RegExp(`^${findQuery.value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
  if (regex.test(selected)) {
    const newPos = replaceOne(findQuery.value, replaceQuery.value, start, end);
    void nextTick(() => {
      textarea.setSelectionRange(newPos, newPos);
    });
    // Update cached results after replacement
    updateFindState();
  }
  handleFindNext();
}

function handleReplaceAll() {
  if (!findQuery.value) return;
  replaceAllText(findQuery.value, replaceQuery.value);
  // Clear cache and reset state after replace all
  cachedFindResults.value = { positions: [], count: 0 };
  findCount.value = 0;
  findIndex.value = -1;
}

// Emoji insert
function insertEmoji(emoji: string) {
  insertText(emoji);
  showEmojiPicker.value = false;
}

// TOC scroll
function scrollToHeading(id: string) {
  // 分屏：滚动容器是 split-preview；预览态：content 自己可滚（见 markdown.css）
  const scrollRoot = mode.value === "split" ? splitPreviewRef.value : previewContentRef.value;
  const heading = scrollRoot?.querySelector(`#${CSS.escape(id)}`);
  if (!heading || !scrollRoot) return;
  // 用容器内相对位移滚动：scrollIntoView 会连带滚动外层页面（分屏里很扰民）
  const top =
    heading.getBoundingClientRect().top -
    scrollRoot.getBoundingClientRect().top +
    scrollRoot.scrollTop;
  scrollRoot.scrollTo({ top, behavior: scrollBehavior() });
}

// Export Markdown
function handleExport() {
  // 与 chat-export / use-table-export / artifacts-panel 同一规范：
  // SSR 无 `document` / `URL.createObjectURL` 时直接返回；点击抛错要回收 URL。
  if (typeof document === "undefined" || typeof URL === "undefined") return;
  if (typeof URL.createObjectURL !== "function") return;

  const content = localValue.value || "";
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  try {
    link.href = url;
    link.download = "document.md";
    link.rel = "noopener";
    link.style.display = "none";
    // 必须挂进文档再 click：Firefox 对游离节点不触发下载
    document.body.appendChild(link);
    link.click();
  } catch {
    URL.revokeObjectURL(url);
    return;
  } finally {
    link.remove();
  }
  // Delay revocation to ensure download starts in all browsers
  setTimeout(() => URL.revokeObjectURL(url), 100);
}

// Print Preview
function handlePrint() {
  const html = renderedHtml.value;
  const printWindow = window.open("", "_blank");
  if (!printWindow) return;
  printWindow.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Print Preview</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; max-width: 800px; margin: 0 auto; padding: 2rem; color: #1a1a1a; line-height: 1.6; }
    h1, h2 { border-bottom: 1px solid #e5e5e5; padding-bottom: 0.3em; }
    code { background: #f5f5f5; padding: 0.2em 0.4em; border-radius: 3px; font-size: 85%; }
    pre { background: #f5f5f5; padding: 16px; border-radius: 6px; overflow-x: auto; }
    pre code { background: none; padding: 0; font-size: 100%; }
    blockquote { border-inline-start: 4px solid #dfe2e5; margin: 0; padding: 0 1em; color: #6a737d; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #dfe2e5; padding: 6px 13px; }
    th { background: #f6f8fa; }
    img { max-width: 100%; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>${html}</body>
</html>`);
  printWindow.document.close();
  void printWindow.print();
}

// Sync scroll
// 两侧真正的滚动容器：编辑器是 textarea，预览是 `.yd-markdown__split-preview`
// （overflow-y:auto 挂在它身上；`.yd-markdown__content` 是 overflow:visible 的内容块）
function syncScroll(source: "editor" | "preview") {
  if (syncScrollRaf !== null) return;
  syncScrollRaf = requestAnimationFrame(() => {
    if (source === "editor" && !isPreviewScrolling) {
      isEditorScrolling = true;
      const editor = mode.value === "split" ? splitTextareaRef.value : textareaRef.value;
      const preview = splitPreviewRef.value;
      if (editor && preview) {
        const ratio = editor.scrollTop / (editor.scrollHeight - editor.clientHeight || 1);
        preview.scrollTop = ratio * (preview.scrollHeight - preview.clientHeight);
      }
    } else if (source === "preview" && !isEditorScrolling) {
      isPreviewScrolling = true;
      const preview = splitPreviewRef.value;
      const editor = splitTextareaRef.value;
      if (preview && editor) {
        const ratio = preview.scrollTop / (preview.scrollHeight - preview.clientHeight || 1);
        editor.scrollTop = ratio * (editor.scrollHeight - editor.clientHeight);
      }
    }
    setTimeout(() => {
      isEditorScrolling = false;
      isPreviewScrolling = false;
    }, 50);
    syncScrollRaf = null;
  });
}

function handleEditorScroll() {
  syncScroll("editor");
}

function handlePreviewScroll() {
  syncScroll("preview");
}

// Fullscreen
/** 把内部状态同步到「是否挂着 Esc 监听」，进入/退出全屏的唯一落实点 */
function syncFullscreenListener(on: boolean) {
  if (typeof document === "undefined") return;
  if (on) document.addEventListener("keydown", handleEscapeKey);
  else document.removeEventListener("keydown", handleEscapeKey);
}

function setFullscreen(next: boolean) {
  if (isFullscreen.value === next) return;
  isFullscreen.value = next;
  emit("update:fullscreen", next);
  syncFullscreenListener(next);
}

function toggleFullscreen() {
  setFullscreen(!isFullscreen.value);
}

/**
 * ⚠️ 必须先经 `claim()`：本监听挂在 `document` 上，与宿主 Modal / Drawer 的
 * 焦点陷阱是同一级 —— 互不知情时一次 Escape 会同时退出全屏并关闭宿主弹窗。
 * 层级栈保证只有最上面那层响应，认领过的事件也会挡住后续监听。
 */
function handleEscapeKey(e: KeyboardEvent) {
  if (e.key !== "Escape" || !isFullscreen.value) return;
  if (!escapeLayer.claim(e)) return;
  setFullscreen(false);
}

// `fullscreen` 是双向绑定 prop（文档同时列了 `update:fullscreen`），
// 必须响应父组件的后续变更 —— 只在 onMounted 读一次会让「父组件改 prop」
// 既不进入全屏、也挂不上 Esc 监听。
watch(
  () => props.fullscreen,
  (val) => setFullscreen(val),
);

onMounted(() => {
  if (props.editable && textareaRef.value) {
    textareaRef.value.focus();
  }
  if (isFullscreen.value) syncFullscreenListener(true);
});

onUnmounted(() => {
  if (typeof document !== "undefined") document.removeEventListener("keydown", handleEscapeKey);
  debouncedRender.cancel();
  if (copyResetTimer) clearTimeout(copyResetTimer);
  if (syncScrollRaf !== null) cancelAnimationFrame(syncScrollRaf);
  unmountCodeBlocks();
});

// Expose methods
defineExpose({
  insertText: handleInsert,
  wrapSelection: handleWrap,
  undo: handleUndo,
  redo: handleRedo,
  toggleFullscreen,
  getValue: () => localValue.value,
  setValue: (val: string) => {
    localValue.value = val;
    emit("update:modelValue", val);
  },
  exportMd: handleExport,
  printPreview: handlePrint,
  getStats: () => stats.value,
});
</script>
