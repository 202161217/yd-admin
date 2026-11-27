<template>
  <div :class="classes">
    <!-- Trigger -->
    <button
      v-if="collapsible && !isExpanded"
      type="button"
      :class="ns.e('trigger')"
      aria-expanded="false"
      :aria-controls="contentRendered ? contentId : undefined"
      @click="expand"
    >
      <YdIcon
        :name="streaming ? 'loader' : 'lightbulb'"
        :size="16"
        :class="ns.e('icon')"
        aria-hidden="true"
      />
      <span :class="ns.e('trigger-text')">{{ displayTriggerText }}</span>
      <span :class="ns.e('trigger-badge')">{{ displayLabel }}</span>
      <span v-if="duration" :class="ns.e('duration')">{{ formatDuration(duration) }}</span>
    </button>

    <!-- Content -->
    <Transition name="yd-expand">
      <div v-if="!collapsible || isExpanded" :class="ns.e('content')" :id="contentId">
        <div class="yd-expand-inner">
          <!-- Header -->
          <button
            v-if="collapsible"
            type="button"
            :class="ns.e('header')"
            aria-expanded="true"
            :aria-controls="contentId"
            @click="collapse"
          >
            <YdIcon
              :name="streaming ? 'loader' : 'lightbulb'"
              :size="16"
              :class="ns.e('icon')"
              aria-hidden="true"
            />
            <span :class="ns.e('label')">{{ displayLabel }}</span>
            <span v-if="duration" :class="ns.e('duration')">{{ formatDuration(duration) }}</span>
            <YdIcon name="chevronUp" :size="14" :class="ns.e('collapse-icon')" aria-hidden="true" />
          </button>

          <!-- Non-collapsible duration -->
          <div v-if="!collapsible && duration" :class="ns.e('inline-duration')">
            {{ formatDuration(duration) }}
          </div>

          <!-- Streaming indicator -->
          <div v-if="streaming" :class="ns.e('streaming-indicator')" aria-hidden="true">
            <span :class="ns.e('streaming-dot')"></span>
            <span :class="ns.e('streaming-dot')"></span>
            <span :class="ns.e('streaming-dot')"></span>
          </div>

          <!-- Reasoning text -->
          <div :class="textClasses">
            <slot v-if="hasSlot">{{ content }}</slot>
            <YdStreamingMarkdown
              v-else-if="streaming"
              :content="content"
              :streaming="true"
              :final="false"
            />
            <YdMarkdown v-else :model-value="content" :editable="false" :show-toolbar="false" />
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import "./reasoning.css";
import "../ai-dots-loading.css";
import { ref, computed, watch, useSlots, useId } from "vue";
import { cn } from "../../../utils/core";
import { formatDuration as formatDurationShared } from "../../../utils/format-duration";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdIcon from "../icon/icon.vue";
import YdMarkdown from "../markdown/markdown.vue";
import YdStreamingMarkdown from "../streaming-markdown/streaming-markdown.vue";
import type { ComponentSize } from "../../../types";

defineOptions({
  name: "YdReasoning",
});

interface Props {
  /** 是否可折叠 */
  collapsible?: boolean;
  /** 标签 */
  label?: string;
  /** 折叠时显示的提示文本 */
  triggerText?: string;
  /** 尺寸 */
  size?: ComponentSize;
  /** 推理内容（也可通过 slot 传入） */
  content?: string;
  /** 是否正在流式输出 */
  streaming?: boolean;
  /** 推理耗时（毫秒） */
  duration?: number;
  /** 外部控制的展开状态（v-model:expanded） */
  expanded?: boolean;
}

const { t } = useI18nSafe();

const props = withDefaults(defineProps<Props>(), {
  collapsible: true,
  label: "",
  triggerText: "",
  content: "",
  streaming: false,
  duration: 0,
  expanded: undefined,
});

const emit = defineEmits<{
  /** 展开时触发 */
  expand: [];
  /** 折叠时触发 */
  collapse: [];
  /** v-model 更新 */
  "update:expanded": [value: boolean];
}>();

const ns = useNamespace("yd-reasoning");
const { size: configSize } = useConfig();
const slots = useSlots();
const isExpanded = ref(false);
const contentId = `yd-reasoning-${useId()}`;
/** 内容区与 `v-if` 同源渲染；目标不存在时挂 `aria-controls` 是悬空引用 */
const contentRendered = computed(() => !props.collapsible || isExpanded.value);

const hasSlot = computed(() => Boolean(slots.default));

const displayLabel = computed(() => props.label || t("reasoning.label"));
const displayTriggerText = computed(() => props.triggerText || t("reasoning.triggerText"));

const resolvedSize = computed(() => props.size ?? configSize.value);

const classes = computed(() =>
  cn(
    "yd-reasoning",
    `yd-reasoning--${resolvedSize.value}`,
    props.streaming && "yd-reasoning--streaming",
    isExpanded.value && "yd-reasoning--expanded",
  ),
);

const textClasses = computed(() =>
  cn("yd-reasoning__text", !hasSlot.value && "yd-reasoning__text--markdown"),
);

function expand() {
  if (props.collapsible && !isExpanded.value) {
    isExpanded.value = true;
    emit("expand");
  }
}

function collapse() {
  if (props.collapsible && isExpanded.value) {
    isExpanded.value = false;
    emit("collapse");
  }
}

function formatDuration(ms: number): string {
  // 推理耗时保持两档（ms/s），与共享三档实现的秒档无上限分支逐字符一致
  return formatDurationShared(ms, { minutes: false });
}

/**
 * 同步外部 expanded 状态（v-model:expanded 受控）。
 *
 * ⚠️ 必须 `immediate: true`：`expanded` 由 `v-model:expanded` 传入，首帧即 `true`
 * 是常见用法（直接渲染已展开的推理过程）。`watch` 默认不对初值触发，缺了它时
 * 组件按 `isExpanded = false` 渲染成折叠态，传入的 `true` 被静默丢弃。
 *
 * 该 watch 声明在 `watch(isExpanded)` 之前，immediate 同步置值时 emit 的回写
 * watcher 尚未注册，因此初始化不会多派发一次 `update:expanded`；`val !== isExpanded.value`
 * 的守卫让默认（未传）情况下的 immediate 调用成为空操作。
 */
watch(
  () => props.expanded,
  (val) => {
    if (typeof val === "boolean" && val !== isExpanded.value) {
      isExpanded.value = val;
    }
  },
  { immediate: true },
);

// 内部状态变化通知外部
watch(isExpanded, (value) => {
  emit("update:expanded", value);
});

// 流式输出时自动展开；结束且由流式自动展开时自动收起
let autoOpened = false;

watch(
  () => props.streaming,
  (isStreaming, wasStreaming) => {
    if (isStreaming && !wasStreaming) {
      if (props.collapsible && !isExpanded.value) {
        expand();
        autoOpened = true;
      }
    } else if (!isStreaming && wasStreaming) {
      if (autoOpened && isExpanded.value && props.collapsible) {
        collapse();
      }
      autoOpened = false;
    }
  },
);
</script>
