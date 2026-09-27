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
          @keydown.enter="handleFindNext"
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
          @keydown.enter="handleReplaceOne"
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
      <div :class="ns.e('content')" v-html="renderedHtml" />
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
      <div :class="ns.e('split-preview')">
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
        <div
          ref="previewRef"
          :class="ns.e('content')"
          v-html="renderedHtml"
          @scroll="handlePreviewScroll"
        />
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
import { getImportedModules } from "./markdown-deps";
import { logger } from "../../../utils/logger";
import { cn, copyText } from "../../../utils";
import { escapeHtml } from "../../../utils/escape-html.js";
import { sanitizeHtml } from "../../../utils/sanitize-html.js";
import { safeHref } from "../../../utils/safe-href.js";
import { renderMermaidSvgCached } from "../../../utils/mermaid-render.js";
import type { MermaidThemeMode } from "../../../utils/mermaid-render.js";
import { createMathMarkedExtensions, hydrateMathMarks } from "../../../utils/math-render.js";
import { hydrateShikiBlocks, shikiPlaceholder } from "../../../utils/shiki-render.js";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales";
import MarkdownToolbar from "./markdown-toolbar.vue";
import YdIcon from "../icon/icon.vue";
import { useMarkdownEditor } from "./use-markdown-editor";
import type { ComponentSize } from "../../../types";

const DOMPURIFY_CONFIG = {
  ALLOWED_TAGS: [
    "p",
    "br",
    "strong",
    "em",
    "a",
    "code",
    "pre",
    "ul",
    "ol",
    "li",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "blockquote",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "hr",
    "img",
    "dl",
    "dt",
    "dd",
    "sup",
    "sub",
    "input",
    // renderer 自有输出（代码块壳/复制按钮/mermaid 占位）与 mermaid foreignObject：
    // 真浏览器 DOMPurify 严格按白名单剥标签，缺失会导致 code chrome 全部丢失
    // （streaming-markdown 同款缺陷系 R6 真浏览器验证发现，此处一并补齐）
    "div",
    "span",
    "button",
  ],
  ALLOWED_ATTR: [
    "href",
    "src",
    "alt",
    "title",
    "class",
    "id",
    "rel",
    "target",
    "colspan",
    "rowspan",
    "align",
    "width",
    "height",
    "type",
    "checked",
    "disabled",
    "data-yd-copy",
    // codeBlock 接管占位的语言标记（值为 encodeURIComponent 短安全串）
    "data-yd-code-lang",
    // shiki 占位的语言标记（同 encodeURIComponent 短安全串惯例）
    "data-yd-shiki-lang",
  ],
};

interface MarkdownDeps {
  markedInstance: import("marked").Marked;
  hljs: typeof import("highlight.js").default;
}

let depsCache: MarkdownDeps | null = null;

async function ensureDeps(): Promise<MarkdownDeps> {
  if (depsCache) return depsCache;
  const { MarkedClass, hljs } = await getImportedModules();

  const markedInstance = new MarkedClass({ gfm: true, breaks: true });
  const renderer = new markedInstance.Renderer();
  renderer.code = ({ text, lang }: { text: string; lang?: string }) => {
    const safeLang = escapeHtml(lang || "");
    const langLabel = safeLang ? `<span class="hljs-lang">${safeLang}</span>` : "";
    const copyBtn = `<button type="button" class="hljs-copy" data-yd-copy>${t("markdown.copy")}</button>`;

    // mermaid 围栏：先出代码块占位，渲染完成后由 hydrateMermaidBlocks 换成消毒 SVG。
    // 图上代码不进 data-* 属性：DOMPurify SAFE_FOR_XML 会剥掉含 `-->` 的属性值
    // （mermaid 边语法几乎必然命中），水合时直接读回退 <code> 的 textContent
    if (lang === "mermaid") {
      const codeHtml = `<div class="hljs-pre"><div class="hljs-header">${langLabel}${copyBtn}</div><pre><code class="hljs">${escapeHtml(text)}</code></pre></div>`;
      return `<div class="yd-md-mermaid">${codeHtml}</div>`;
    }

    // shiki 模式：escaped 保底占位，v-html 提交后由 hydrateShikiBlocks 替换为
    // 消毒产物（独立白名单，不放宽上面的共享 DOMPURIFY_CONFIG）；与 codeBlock
    // 同时开启时 shiki 优先（接管块的高亮仍由 hljs 驱动，二者语义冲突）
    if (props.highlight && props.highlighter === "shiki") {
      return shikiPlaceholder(text, lang, copyBtn);
    }

    const inner = (() => {
      if (props.highlight && lang && hljs.getLanguage(lang)) {
        const highlighted = hljs.highlight(text, { language: lang }).value;
        return `<div class="hljs-pre"><div class="hljs-header">${langLabel}${copyBtn}</div><pre><code class="hljs language-${safeLang}">${highlighted}</code></pre></div>`;
      }
      // Try auto-detection for unspecified languages
      if (props.highlight && !lang) {
        try {
          const result = hljs.highlightAuto(text);
          if (result.relevance > 3) {
            return `<div class="hljs-pre"><div class="hljs-header">${copyBtn}</div><pre><code class="hljs">${result.value}</code></pre></div>`;
          }
        } catch {
          // Fall through to plain code
        }
      }
      return `<div class="hljs-pre"><div class="hljs-header">${langLabel}${copyBtn}</div><pre><code class="hljs">${escapeHtml(text)}</code></pre></div>`;
    })();

    // codeBlock 接管模式：包一层占位，渲染后由 hydrateCodeBlocks 挂载 YdCodeBlock
    // （拿行号与统一复制交互；lang 只存短安全值，代码文本走回退 <code> 读回）
    if (props.codeBlock) {
      const langAttr = encodeURIComponent(lang || "");
      return `<div class="yd-md-code" data-yd-code-lang="${langAttr}">${inner}</div>`;
    }
    return inner;
  };
  // Support task lists
  renderer.listitem = ({
    text,
    task,
    checked,
  }: {
    text: string;
    task?: boolean;
    checked?: boolean;
  }) => {
    if (task) {
      return `<li class="task-list-item"><input type="checkbox" ${checked ? "checked" : ""} disabled /> ${text}</li>`;
    }
    return `<li>${text}</li>`;
  };
  // Generate heading IDs for TOC
  renderer.heading = ({ text, depth }: { text: string; depth: number }) => {
    const id = escapeHtml(text)
      .toLowerCase()
      .replace(/<[^>]*>/g, "")
      .replace(/[^\w\u4e00-\u9fff]+/g, "-")
      .replace(/^-|-$/g, "");
    return `<h${depth} id="${id}">${text}</h${depth}>`;
  };

  // Secure link handling - add target="_blank" and rel="noopener noreferrer" for external links
  renderer.link = ({
    href,
    title,
    text,
  }: {
    href: string;
    title?: string | null;
    text: string;
  }) => {
    const safe = safeHref(href, false);
    if (!safe) return text;
    const isExternal = safe.startsWith("http://") || safe.startsWith("https://");
    // 属性值转义，防止恶意 href/title 注入额外属性
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
    if (isExternal) {
      return `<a href="${escapeHtml(safe)}"${titleAttr} target="_blank" rel="noopener noreferrer">${text}</a>`;
    }
    return `<a href="${escapeHtml(safe)}"${titleAttr}>${text}</a>`;
  };

  // 图片 src 同样走 safeHref 白名单，阻止 data:image/svg+xml 等 SVG 脚本载荷
  renderer.image = ({
    href,
    title,
    text,
  }: {
    href?: string;
    title?: string | null;
    text?: string;
  }) => {
    const safe = href ? safeHref(href, true) : "";
    const srcAttr = safe ? ` src="${escapeHtml(safe)}"` : "";
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
    const altAttr = text ? ` alt="${escapeHtml(text)}"` : "";
    return `<img${srcAttr}${titleAttr}${altAttr}>`;
  };

  markedInstance.use({ renderer });

  // KaTeX：math 开启时注册定界符扩展。解析阶段仅产出安全占位（<code> 存 tex 原文），
  // 真正的 katex 渲染在 v-html 提交后由 hydrateMathMarks 异步水合（同 mermaid 惯例），
  // 故 katex 不进默认 chunk、也不放宽上面的共享 DOMPURIFY_CONFIG。
  if (props.math) {
    markedInstance.use({ extensions: createMathMarkedExtensions() });
  }

  depsCache = { markedInstance, hljs };
  return depsCache!;
}

// Emoji data
const emojiCategories = [
  {
    icon: "😀",
    emojis: [
      "😀",
      "😃",
      "😄",
      "😁",
      "😅",
      "😂",
      "🤣",
      "😊",
      "😇",
      "🙂",
      "😉",
      "😌",
      "😍",
      "🥰",
      "😘",
      "😗",
      "😙",
      "😚",
      "😋",
      "😛",
      "😜",
      "🤪",
      "😝",
      "🤑",
      "🤗",
      "🤭",
      "🤫",
      "🤔",
      "🤐",
      "🤨",
      "😐",
      "😑",
    ],
  },
  {
    icon: "👋",
    emojis: [
      "👋",
      "🤚",
      "🖐️",
      "✋",
      "🖖",
      "👌",
      "🤌",
      "🤏",
      "✌️",
      "🤞",
      "🤟",
      "🤘",
      "🤙",
      "👈",
      "👉",
      "👆",
      "👇",
      "☝️",
      "👍",
      "👎",
      "✊",
      "👊",
      "🤛",
      "🤜",
      "👏",
      "🙌",
      "👐",
      "🤲",
      "🤝",
      "🙏",
      "💪",
      "🦾",
    ],
  },
  {
    icon: "❤️",
    emojis: [
      "❤️",
      "🧡",
      "💛",
      "💚",
      "💙",
      "💜",
      "🖤",
      "🤍",
      "🤎",
      "💔",
      "❣️",
      "💕",
      "💞",
      "💓",
      "💗",
      "💖",
      "💘",
      "💝",
      "💟",
      "♥️",
      "🔴",
      "🟠",
      "🟡",
      "🟢",
      "🔵",
      "🟣",
      "⚫",
      "⚪",
      "🟤",
      "⭐",
      "🌟",
      "💫",
    ],
  },
  {
    icon: "🐶",
    emojis: [
      "🐶",
      "🐱",
      "🐭",
      "🐹",
      "🐰",
      "🦊",
      "🐻",
      "🐼",
      "🐻‍❄️",
      "🐨",
      "🐯",
      "🦁",
      "🐮",
      "🐷",
      "🐸",
      "🐵",
      "🙈",
      "🙉",
      "🙊",
      "🐒",
      "🐔",
      "🐧",
      "🐦",
      "🐤",
      "🐣",
      "🐥",
      "🦆",
      "🦅",
      "🦉",
      "🦇",
      "🐺",
      "🐗",
    ],
  },
  {
    icon: "🍎",
    emojis: [
      "🍎",
      "🍐",
      "🍊",
      "🍋",
      "🍌",
      "🍉",
      "🍇",
      "🍓",
      "🫐",
      "🍈",
      "🍒",
      "🍑",
      "🥭",
      "🍍",
      "🥥",
      "🥝",
      "🍅",
      "🥑",
      "🥦",
      "🥬",
      "🌶️",
      "🫑",
      "🌽",
      "🥕",
      "🧄",
      "🧅",
      "🥔",
      "🍠",
      "🫘",
      "🥐",
      "🍞",
      "🥖",
    ],
  },
  {
    icon: "🚗",
    emojis: [
      "🚗",
      "🚕",
      "🚙",
      "🚌",
      "🚎",
      "🏎️",
      "🚓",
      "🚑",
      "🚒",
      "🚐",
      "🛻",
      "🚚",
      "🚛",
      "🚜",
      "🏍️",
      "🛵",
      "🚲",
      "🛴",
      "🚂",
      "🚆",
      "🚇",
      "✈️",
      "🚀",
      "🛸",
      "🏠",
      "🏢",
      "🏗️",
      "🏰",
      "🗼",
      "🗽",
      "⛪",
      "🕌",
    ],
  },
];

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
  /** 是否启用代码高亮 */
  highlight?: boolean;
  /** 代码高亮引擎：hljs（默认）或 shiki（懒加载可选 peer，双主题 CSS 变量产物） */
  highlighter?: "hljs" | "shiki";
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
  highlighter: "hljs",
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
const previewRef = ref<HTMLDivElement | null>(null);
const findInputRef = ref<HTMLInputElement | null>(null);
const mode = ref<"edit" | "preview" | "split">("edit");
const isFullscreen = ref(props.fullscreen);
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

const tocItems = computed<TocItem[]>(() => {
  const html = renderedHtml.value;
  if (!html) return [];
  const items: TocItem[] = [];
  const regex = /<h([1-6])\s+id="([^"]*)"[^>]*>([^<]*(?:<[^/][^>]*>[^<]*)*)<\/h\1>/gi;
  let match: RegExpExecArray | null;
  // eslint-disable-next-line no-cond-assign
  while ((match = regex.exec(html)) !== null) {
    const level = Number(match[1]);
    const id = match[2] ?? "";
    const text = (match[3] ?? "").replace(/<[^>]*>/g, "");
    items.push({ id, text, level });
  }
  return items;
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
const renderedHtml = ref("");
let renderTimer: ReturnType<typeof setTimeout> | null = null;
const RENDER_DEBOUNCE = 150;

// 事件委托处理代码块复制按钮（inline onclick 会被 DOMPurify 剥离）
function handleContentClick(event: MouseEvent) {
  const target = event.target as HTMLElement;
  const btn = target.closest<HTMLButtonElement>("[data-yd-copy]");
  if (!btn) return;
  event.preventDefault();
  const pre = btn.closest<HTMLElement>(".hljs-pre");
  const codeText = (pre?.querySelector("code")?.textContent ?? "").trim();
  if (!codeText) return;
  const settle = () => {
    btn.textContent = t("markdown.copied");
    setTimeout(() => {
      btn.textContent = t("markdown.copy");
    }, 2000);
  };
  void copyText(codeText).then((ok) => {
    if (ok) settle();
  });
}

async function renderMarkdown(val: string) {
  if (!val) {
    renderedHtml.value = "";
    parseError.value = null;
    return;
  }
  // SSR / 无 DOM 环境：DOMPurify 依赖浏览器 document，跳过渲染以免崩溃，
  // 客户端挂载后 debounce 触发完整渲染（初始均为空，避免 hydration 不一致）
  if (typeof window === "undefined") {
    renderedHtml.value = "";
    parseError.value = null;
    return;
  }
  try {
    const deps = await ensureDeps();
    const html = deps.markedInstance.parse(val) as string;
    // v-html 重建会让旧挂载的 YdCodeBlock 变孤儿：先在新 HTML 提交前统一卸载
    unmountCodeBlocks();
    renderedHtml.value = sanitizeHtml(html, DOMPURIFY_CONFIG);
    parseError.value = null;
  } catch (e) {
    const log = logger.create("markdown");
    log.error("Markdown parse error:", e);
    // 错误条是**用户可见**的，不能写死英文（R21）
    parseError.value = t("markdown.renderFailed");
    renderedHtml.value = sanitizeHtml(val, DOMPURIFY_CONFIG);
  }
  void nextTick(() => {
    void hydrateMermaidBlocks();
    hydrateCodeBlocks();
    if (props.math && containerRef.value) void hydrateMathMarks(containerRef.value);
    // shiki 产物是双主题变量对（--shiki-light/--shiki-dark），主题切换由组件 CSS
    // 按容器 data-theme 驱动，水合结果与主题无关，无需随主题重跑
    if (props.highlighter === "shiki" && containerRef.value) {
      void hydrateShikiBlocks(containerRef.value);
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

async function hydrateMermaidBlocks() {
  const root = containerRef.value;
  if (!root) return;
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

// codeBlock 接管水合：把 .yd-md-code 占位挂载为 YdCodeBlock（行号/统一复制）。
// 挂载实例记录在 codeMounts，下次渲染提交新 HTML 前统一 render(null) 卸载防泄漏。
const codeMounts: HTMLElement[] = [];
const vueInstance = getCurrentInstance();

function unmountCodeBlocks() {
  for (const el of codeMounts.splice(0)) {
    mountVNode(null, el);
  }
}

function hydrateCodeBlocks() {
  if (!props.codeBlock) return;
  const root = containerRef.value;
  if (!root) return;
  for (const el of root.querySelectorAll<HTMLElement>(".yd-md-code")) {
    const lang = decodeURIComponent(el.dataset.ydCodeLang || "");
    // 代码文本从回退 <code> 读回（属性通道会被值级消毒剥除，见 R8 教训）
    const code = el.querySelector("code")?.textContent ?? "";
    const vnode = createVNode(YdCodeBlock, {
      code,
      language: lang || undefined,
      highlight: props.highlight,
      showLineNumbers: true,
    });
    vnode.appContext = vueInstance?.appContext ?? null;
    mountVNode(vnode, el);
    codeMounts.push(el);
  }
}

function debouncedRender(val: string) {
  if (renderTimer) clearTimeout(renderTimer);
  renderTimer = setTimeout(() => {
    void renderMarkdown(val);
    renderTimer = null;
  }, RENDER_DEBOUNCE);
}

watch(localValue, debouncedRender, { immediate: true });

/**
 * 影响 `renderer.code` 的 props 变更时，重渲染（并让 `depsCache` 失效）。
 *
 * ⚠️ 2026-09-27 修正：重渲染此前只由 `watch(localValue)` 触发，于是同一实例上把
 * `highlight: true` 改成 `false`（或切换 `highlighter` / `codeBlock`）**完全不生效**
 * —— 表现为「prop 声明了、改了却没反应」的静默缺陷（与 R7c 修的
 * 「highlight prop 声明未读取」同源：那次修的是「首次渲染」这一半，这一半管「变更」）。
 *
 * 这里列出 renderer 真正读取的三个 props（见 `ensureDeps` 的 `renderer.code`）：
 * `highlight` / `highlighter` / `codeBlock`。
 *
 * **为什么还要清 `depsCache`**（诚实记录）：实测「只重渲染、不清缓存」在当前实现下
 * **也能通过** —— 因为 `renderer.code` 的回调里读的是 `props.xxx` 的**实时值**
 * （响应式对象解引用），而非构造时的快照，所以复用旧 renderer 仍会产出正确 HTML。
 * 保留 `depsCache = null` 是**防御性**选择：不要让正确性依赖「回调永不缓存 props 快照」
 * 这个**没有测试保护**的隐式契约（谁在 `renderer.code` 里加一行
 * `const hl = props.highlight` 提前取值，就会静默回退）。代价仅是 props 真正变化时
 * 重建一次 renderer（多源 watch 保证不会空触发）。
 */
watch([() => props.highlight, () => props.highlighter, () => props.codeBlock], () => {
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
  const preview =
    mode.value === "split"
      ? previewRef.value
      : containerRef.value?.querySelector(".yd-markdown__content");
  if (!preview) return;
  const heading = preview.querySelector(`#${CSS.escape(id)}`);
  if (heading) {
    heading.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

// Export Markdown
function handleExport() {
  const content = localValue.value || "";
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "document.md";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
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
    blockquote { border-left: 4px solid #dfe2e5; margin: 0; padding: 0 1em; color: #6a737d; }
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
function syncScroll(source: "editor" | "preview") {
  if (syncScrollRaf !== null) return;
  syncScrollRaf = requestAnimationFrame(() => {
    if (source === "editor" && !isPreviewScrolling) {
      isEditorScrolling = true;
      // Use split textarea in split mode, otherwise use main textarea
      const editor = mode.value === "split" ? splitTextareaRef.value : textareaRef.value;
      if (editor && previewRef.value) {
        const scrollRatio = editor.scrollTop / (editor.scrollHeight - editor.clientHeight || 1);
        previewRef.value.scrollTop =
          scrollRatio * (previewRef.value.scrollHeight - previewRef.value.clientHeight);
      }
    } else if (source === "preview" && !isEditorScrolling) {
      isPreviewScrolling = true;
      const preview = previewRef.value;
      const textarea = splitTextareaRef.value;
      if (preview && textarea) {
        const scrollRatio = preview.scrollTop / (preview.scrollHeight - preview.clientHeight || 1);
        textarea.scrollTop = scrollRatio * (textarea.scrollHeight - textarea.clientHeight);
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
function toggleFullscreen() {
  isFullscreen.value = !isFullscreen.value;
  emit("update:fullscreen", isFullscreen.value);
  if (isFullscreen.value) {
    document.addEventListener("keydown", handleEscapeKey);
  } else {
    document.removeEventListener("keydown", handleEscapeKey);
  }
}

function handleEscapeKey(e: KeyboardEvent) {
  if (e.key === "Escape" && isFullscreen.value) {
    toggleFullscreen();
  }
}

onMounted(() => {
  if (props.editable && textareaRef.value) {
    textareaRef.value.focus();
  }
  if (props.fullscreen) {
    isFullscreen.value = true;
    document.addEventListener("keydown", handleEscapeKey);
  }
});

onUnmounted(() => {
  document.removeEventListener("keydown", handleEscapeKey);
  if (renderTimer) clearTimeout(renderTimer);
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
