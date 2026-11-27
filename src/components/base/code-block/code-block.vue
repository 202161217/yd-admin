<template>
  <div :class="classes">
    <!-- Header -->
    <div v-if="showHeader" :class="ns.e('header')">
      <!-- Language badge -->
      <span v-if="language" :class="ns.e('language')">{{ language }}</span>

      <!-- Filename -->
      <span v-if="filename" :class="ns.e('filename')">{{ filename }}</span>
      <span v-else :class="ns.e('spacer')" />

      <!-- 折叠 / Apply / Insert / 全屏（IDE 对标操作区） -->
      <div v-if="collapsible || applyable || fullscreenable" :class="ns.e('actions')">
        <button
          v-if="collapsible"
          type="button"
          :class="ns.e('action')"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          {{ expanded ? t("codeBlock.collapse") : t("codeBlock.expand") }}
        </button>
        <button v-if="applyable" type="button" :class="ns.e('action')" @click="handleApply">
          {{ t("codeBlock.apply") }}
        </button>
        <button v-if="applyable" type="button" :class="ns.e('action')" @click="handleInsert">
          {{ t("codeBlock.insert") }}
        </button>
        <button
          v-if="fullscreenable"
          type="button"
          :class="ns.e('action')"
          :aria-pressed="fullscreen"
          @click="toggleFullscreen"
        >
          {{ fullscreen ? t("codeBlock.exitFullscreen") : t("codeBlock.fullscreen") }}
        </button>
      </div>

      <!-- Copy button -->
      <button
        v-if="copyable"
        type="button"
        :class="ns.e('copy')"
        :aria-label="copied ? t('codeBlock.copied') : t('codeBlock.copy')"
        @click="handleCopy"
      >
        <YdIcon v-if="!copied" name="copy" :size="16" />
        <YdIcon v-else name="check" :size="16" />
        <span>{{ copied ? t("codeBlock.copied") : t("codeBlock.copy") }}</span>
      </button>
    </div>

    <!-- 默认 slot 源：内容同步进响应式 rawCode（模板不出图，仅取文本） -->
    <span v-if="hasDefaultSlot" ref="slotRef" :class="ns.e('source')" hidden><slot /></span>

    <!-- Code content with line numbers -->
    <div :class="[ns.e('body'), collapsible && !expanded && 'yd-code-block__body--collapsed']">
      <div v-if="showLineNumbers" :class="ns.e('lines')">
        <span v-for="n in lineCount" :key="n" :class="ns.e('line-number')">{{ n }}</span>
      </div>
      <!-- shiki 产物自带 <pre><code> 结构（已消毒，双主题 CSS 变量）；
           加载中 / 未识别语言 / 高亮关闭时回退原 pre/code 骨架（纯文本） -->
      <div v-if="shikiHtml" :class="ns.e('highlight')" v-html="shikiHtml" />
      <pre v-else :class="ns.e('pre')"><code :class="codeClasses" v-html="escapedCode" /></pre>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./code-block.css";
import { ref, shallowRef, computed, watch, onMounted, onUpdated, onUnmounted, useSlots } from "vue";
import { logger } from "../../../utils/logger";
import { cn } from "../../../utils/core";
import { copyText } from "../../../utils/clipboard";
import { renderShikiHtml } from "../../../utils/shiki-render.js";
import { useConfig } from "../../../composables/use-config";
import { useBodyScrollLock } from "../../../composables/use-body-scroll-lock";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdIcon from "../icon/icon.vue";
import type { ComponentSize } from "../../../types";

defineOptions({
  name: "YdCodeBlock",
});

interface Props {
  /** 代码语言 */
  language?: string;
  /** 文件名 */
  filename?: string;
  /** 是否可复制 */
  copyable?: boolean;
  /** 是否显示行号 */
  showLineNumbers?: boolean;
  /** 是否显示头部 */
  showHeader?: boolean;
  /** 是否启用语法高亮 */
  highlight?: boolean;
  /** 代码内容（也可以通过 slot 传入） */
  code?: string;
  /** 尺寸 */
  size?: ComponentSize;
  /** 超长代码可折叠（默认展开） */
  collapsible?: boolean;
  /** 显示 Apply / Insert 操作（IDE 对标） */
  applyable?: boolean;
  /** 显示全屏切换按钮（IDE 对标） */
  fullscreenable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  copyable: true,
  showLineNumbers: false,
  showHeader: true,
  highlight: true,
  code: "",
  collapsible: false,
  applyable: false,
  fullscreenable: false,
});

const emit = defineEmits<{
  (e: "copy", code: string): void;
  (e: "apply", code: string): void;
  (e: "insert", code: string): void;
}>();

const ns = useNamespace("yd-code-block");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();
const copied = ref(false);
const expanded = ref(true);
const fullscreen = ref(false);
// 全屏态锁 body 滚动（与 mermaid 全屏同一基建）；引用计数支持多层覆盖叠加
useBodyScrollLock(fullscreen);
let copyTimer: ReturnType<typeof setTimeout> | null = null;
/** shiki 高亮产物（引擎与语言懒加载；null = 回退纯文本：未开启 / 无语言 / 未识别 / 未安装） */
const shikiHtml = shallowRef<string | null>(null);

const resolvedSize = computed(() => props.size ?? configSize.value);

const classes = computed(() =>
  cn(
    "yd-code-block",
    `yd-code-block--${resolvedSize.value}`,
    fullscreen.value && "yd-code-block--fullscreen",
  ),
);

const codeClasses = computed(() =>
  cn("yd-code-block__code", props.language && `yd-code-block__code--${props.language}`),
);

// 响应式代码源：props.code 优先；default slot 文本经渲染后同步进 slotCode
// （旧实现直接在 computed 里读 codeRef.textContent，非响应式、slot 变更不重渲）
const slots = useSlots();
const hasDefaultSlot = computed(() => !!slots.default);
const slotRef = ref<HTMLElement>();
const slotCode = ref("");

function syncSlotCode() {
  const raw = slotRef.value?.textContent ?? "";
  // 模板写法首尾常带换行，代码语义只在行内缩进，裁首尾换行即可
  const next = raw.replace(/^[\r\n]+/, "").replace(/[\r\n\s]*$/, "");
  if (next !== slotCode.value) slotCode.value = next;
}

const rawCode = computed(() => props.code || slotCode.value);

const lineCount = computed(() => {
  return rawCode.value.split("\n").length;
});

const escapedCode = computed(() => escapeHtml(rawCode.value));

// 高亮渲染：watch 异步驱动（引擎 / 语言首载是异步的，与旧 hljs 懒加载同构，
// 就绪前 escapedCode 先行渲染纯文本）。序号防乱序：快速变更时旧结果不得覆盖新内容。
let highlightToken = 0;
watch(
  [rawCode, () => props.language, () => props.highlight],
  async ([code, lang, on]) => {
    const token = ++highlightToken;
    if (!on || !lang || !code) {
      shikiHtml.value = null;
      return;
    }
    const html = await renderShikiHtml(code, lang);
    if (token === highlightToken) shikiHtml.value = html;
  },
  { immediate: true },
);

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

async function handleCopy() {
  const ok = await copyText(rawCode.value);
  if (!ok) {
    logger.create("code-block").error("Failed to copy: clipboard write rejected");
    return;
  }
  copied.value = true;
  emit("copy", rawCode.value);
  if (copyTimer) clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    copied.value = false;
    copyTimer = null;
  }, 2000);
}

function handleApply() {
  emit("apply", rawCode.value);
}

function handleInsert() {
  emit("insert", rawCode.value);
}

// 全屏：进入时挂 ESC 监听，退出/卸载即摘除
//
// ⚠️ 必须经 `useEscapeLayer` 认领：宿主 Modal / Drawer 在 document 上监听 Escape，
// 而本监听挂在 window 上，两者互不知情 —— 一次按键会把全屏与宿主弹窗一起关掉
// （实测：Modal 内打开全屏后按 Esc，`modalOpen` 与全屏态同时翻转）。接入层级栈后
// 只有栈顶层响应，且认领过的事件会被 `consumedEvents` 挡住后续监听。
const escapeLayer = useEscapeLayer(fullscreen);
function onEscKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape") return;
  if (!escapeLayer.claim(event)) return;
  fullscreen.value = false;
  window.removeEventListener("keydown", onEscKeydown);
}

function toggleFullscreen() {
  const next = !fullscreen.value;
  fullscreen.value = next;
  if (typeof window === "undefined") return;
  if (next) {
    window.addEventListener("keydown", onEscKeydown);
  } else {
    window.removeEventListener("keydown", onEscKeydown);
  }
}

onMounted(() => {
  if (hasDefaultSlot.value) syncSlotCode();
});

onUpdated(() => {
  if (hasDefaultSlot.value) syncSlotCode();
});

onUnmounted(() => {
  if (copyTimer) clearTimeout(copyTimer);
  if (typeof window !== "undefined") window.removeEventListener("keydown", onEscKeydown);
});
</script>
