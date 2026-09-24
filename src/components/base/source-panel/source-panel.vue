<template>
  <div
    ref="panelEl"
    :class="classes"
    role="dialog"
    :aria-label="title || t('sourcePanel.label')"
    aria-modal="true"
    tabindex="-1"
  >
    <!-- 遮罩 -->
    <div :class="ns.e('overlay')" :aria-hidden="true" @click="close"></div>

    <!-- 面板 -->
    <div :class="ns.e('panel')">
      <div :class="ns.e('header')">
        <div :class="ns.e('header-title')">
          <YdIcon name="info-circle" :size="16" />
          <span>{{ title || t("sourcePanel.label") }}</span>
          <span :class="ns.e('count')">{{ sources.length }}</span>
        </div>
        <button
          type="button"
          :class="ns.e('close')"
          :aria-label="t('sourcePanel.close')"
          @click="close"
        >
          <YdIcon name="close" :size="16" />
        </button>
      </div>

      <div :class="ns.e('body')">
        <!-- 来源列表 -->
        <div :class="ns.e('list')">
          <button
            v-for="(source, index) in sources"
            :key="source.url || `${source.title}-${index}`"
            type="button"
            :class="[ns.e('item'), index === selectedIndex && ns.e('item--active')]"
            @click="handleSelect(source, index)"
          >
            <span :class="ns.e('index')">{{ index + 1 }}</span>
            <span :class="ns.e('item-content')">
              <span :class="ns.e('item-title')">{{ source.title }}</span>
              <span v-if="source.snippet" :class="ns.e('item-snippet')">{{ source.snippet }}</span>
            </span>
          </button>
        </div>

        <!-- 详情预览 -->
        <div v-if="selectedSource" :class="ns.e('detail')">
          <div :class="ns.e('detail-title')">{{ selectedSource.title }}</div>
          <div v-if="selectedSource.snippet" :class="ns.e('detail-snippet')">
            {{ selectedSource.snippet }}
          </div>
          <a
            v-if="selectedUrl"
            :href="selectedUrl"
            target="_blank"
            rel="noopener noreferrer"
            :class="ns.e('detail-link')"
          >
            {{ selectedUrl }}
            <YdIcon name="external-link" :size="12" />
          </a>
        </div>

        <!-- 空状态 -->
        <div v-if="!sources.length" :class="ns.e('empty')">{{ t("sourcePanel.empty") }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./source-panel.css";
import { computed, ref, onBeforeUnmount, onMounted, nextTick, watch } from "vue";
import { cn } from "../../../utils";
import { safeLinkHref } from "../../../utils/safe-href.js";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdIcon from "../icon/icon.vue";
import type { ComponentSize } from "../../../types";
import type { SourceItem } from "../sources/sources.vue";

defineOptions({
  name: "YdSourcePanel",
});

interface Props {
  /** 是否可见 */
  visible?: boolean;
  /** 来源列表 */
  sources?: SourceItem[];
  /** 面板标题 */
  title?: string;
  /** 默认选中的来源索引 */
  defaultSelectedIndex?: number;
  /** 尺寸 */
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  sources: () => [],
  title: "",
  defaultSelectedIndex: 0,
  size: undefined,
});

const emit = defineEmits<{
  (e: "update:visible", value: boolean): void;
  (e: "close"): void;
  (e: "select", source: SourceItem, index: number): void;
}>();

const ns = useNamespace("yd-source-panel");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

const resolvedSize = computed(() => props.size ?? configSize.value);
const selectedIndex = computed(() => props.defaultSelectedIndex);
const selectedSource = computed(() => props.sources[selectedIndex.value]);

/**
 * 详情区链接的 `href`。
 *
 * ⚠️ 判断与取值必须来自**同一个表达式**：只做布尔判断、却把 `selectedSource.url`
 * 原串绑到 `href` 时，「判断的输入」与「渲染的输入」是两个值，任何一处正则的
 * 疏忽都直接变成可点击的载荷。`safeLinkHref` 把两者合并成一次调用。
 */
const selectedUrl = computed(() => safeLinkHref(selectedSource.value?.url, true));

const classes = computed(() =>
  cn(
    "yd-source-panel",
    props.visible && "yd-source-panel--visible",
    `yd-source-panel--${resolvedSize.value}`,
  ),
);

const panelEl = ref<HTMLElement | null>(null);
let previouslyFocused: HTMLElement | null = null;

/** 面板内可聚焦元素选择器 */
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

function handleSelect(source: SourceItem, index: number) {
  emit("select", source, index);
}

function close() {
  emit("update:visible", false);
  emit("close");
}

function handleDialogKeydown(e: KeyboardEvent) {
  const panel = panelEl.value;
  if (!panel) return;
  // Esc 关闭
  if (e.key === "Escape") {
    e.stopPropagation();
    close();
    return;
  }
  // Tab 焦点陷阱：在面板内循环
  if (e.key !== "Tab") return;
  const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  if (focusables.length === 0) return;
  // length 守卫已保证两端元素存在
  const first = focusables[0]!;
  const last = focusables[focusables.length - 1]!;
  const active = document.activeElement as HTMLElement | null;
  if (e.shiftKey && (active === first || active === panel)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  }
}

onMounted(() => {
  panelEl.value?.addEventListener("keydown", handleDialogKeydown);
});

onBeforeUnmount(() => {
  panelEl.value?.removeEventListener("keydown", handleDialogKeydown);
  previouslyFocused = null;
});

// 打开时移入焦点并记录来源；关闭时回退焦点
watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      previouslyFocused = document.activeElement as HTMLElement | null;
      nextTick(() => {
        panelEl.value?.focus();
      });
    } else if (previouslyFocused?.isConnected) {
      previouslyFocused.focus();
      previouslyFocused = null;
    }
  },
);
</script>
