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
import { cn } from "../../../utils/core";
import { safeLinkHref } from "../../../utils/safe-href.js";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { useBodyScrollLock } from "../../../composables/use-body-scroll-lock";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
import { getActiveElement, useFocusTrap } from "../../../composables/use-focus-trap";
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
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const sources = computed<SourceItem[]>(() => {
  const list = Array.isArray(props.sources) ? props.sources : [];
  return list.some((src) => !src) ? list.filter(Boolean) : list;
});

const emit = defineEmits<{
  (e: "update:visible", value: boolean): void;
  (e: "close"): void;
  (e: "select", source: SourceItem, index: number): void;
}>();

const ns = useNamespace("yd-source-panel");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

/**
 * 索引归一：`sources[NaN]` / `sources[-20]` 都是 `undefined`，选中项与详情区**整块空白**
 * （实测 `NaN` / `Infinity` / `-20` / `null` 四种输入都会让详情标题消失）。
 * 下方那个"列表收缩时夹紧"的 watcher **只守上界**（`> length - 1`），
 * 挡不住 NaN 与负数 —— 注释写的"避免残留越界索引"实际只兑现了一半。
 */
function normalizeIndex(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(Math.trunc(value), 0);
}

const resolvedSize = computed(() => props.size ?? configSize.value);
/** 当前选中项：点击列表时内部推进；面板重开 / 外部重置 defaultSelectedIndex 时回到默认 */
const selectedIndex = ref(normalizeIndex(props.defaultSelectedIndex));
const selectedSource = computed(() => sources.value[selectedIndex.value]);

// aria-modal 面板打开期间锁 body 滚动（此前未接，背景可随手指滚动）
useBodyScrollLock(computed(() => props.visible));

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

// Tab 圈闭复用共享焦点陷阱（Esc 关闭 / 打开聚焦 / 关闭归还仍是本组件语义）
const { handleTabKey } = useFocusTrap(panelEl);

function handleSelect(source: SourceItem, index: number) {
  selectedIndex.value = index;
  emit("select", source, index);
}

function close() {
  emit("update:visible", false);
  emit("close");
}

const escapeLayer = useEscapeLayer(() => props.visible);

/**
 * ⚠️ Escape 分支必须先经 `claim()`：本监听挂在面板根元素上，宿主 Modal / Drawer
 * 的焦点陷阱在 `document` 上。`stopPropagation` 只在**认领成功**时调用 ——
 * 若面板不在栈顶（其上又开了一层），必须放行让上层响应，否则两层都不关。
 */
function handleDialogKeydown(e: KeyboardEvent) {
  if (e.key === "Escape") {
    if (!escapeLayer.claim(e)) return;
    e.stopPropagation();
    close();
    return;
  }
  handleTabKey(e);
}

onMounted(() => {
  panelEl.value?.addEventListener("keydown", handleDialogKeydown);
});

onBeforeUnmount(() => {
  panelEl.value?.removeEventListener("keydown", handleDialogKeydown);
  previouslyFocused = null;
});

/**
 * 打开时移入焦点并记录来源（选中项回到默认）；关闭时回退焦点。
 *
 * ⚠️ 必须 `immediate: true`：`visible` 由父组件传入，首帧即 `true` 是最常见
 * 的用法（路由直达的来源面板）。没有 `immediate` 时焦点留在 body，而 Esc
 * 监听挂在面板根元素上 —— 收不到 keydown，首次打开按 Esc 完全无响应。
 */
watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      selectedIndex.value = normalizeIndex(props.defaultSelectedIndex);
      previouslyFocused = getActiveElement();
      nextTick(() => {
        panelEl.value?.focus();
      });
    } else if (previouslyFocused?.isConnected) {
      previouslyFocused.focus();
      previouslyFocused = null;
    }
  },
  { immediate: true },
);

// 外部更新默认选中项 → 跟随（同样要归一，否则 NaN / 负数会让详情区空白）
watch(
  () => props.defaultSelectedIndex,
  (index) => {
    selectedIndex.value = normalizeIndex(index);
  },
);

// 列表收缩时夹紧到合法区间，避免残留越界索引渲染出 undefined 详情。
// 必须**双向**判定：旧写法只判 `> length - 1`，而 `NaN > x` 恒假、负数永远满足条件。
watch(
  () => sources.value,
  (list) => {
    const last = list.length - 1;
    if (
      !Number.isInteger(selectedIndex.value) ||
      selectedIndex.value > last ||
      selectedIndex.value < 0
    ) {
      selectedIndex.value = Math.max(0, last);
    }
  },
);
</script>
