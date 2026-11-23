<template>
  <button
    v-if="clickable"
    type="button"
    :class="classes"
    :title="contextLabel"
    @click="$emit('click')"
  >
    <slot name="icon">
      <YdIcon name="globe" :size="14" />
    </slot>
    <span :class="ns.e('label')">{{ label }}</span>
    <!--
      占条是纯装饰：可点击变体里它位于 <button type="button"> 内部（按钮内容对读屏是呈现性的，
      嵌套 progressbar 语义不成立），故显式 aria-hidden，信息由 contextLabel 承担。
    -->
    <span
      v-if="usagePercent !== undefined"
      :class="[ns.e('usage'), ns.e(`usage--${usageLevel}`)]"
      :style="{ '--usage-width': `${usagePercent}%` }"
      aria-hidden="true"
    ></span>
  </button>

  <span v-else :class="classes" :title="contextLabel">
    <slot name="icon">
      <YdIcon name="globe" :size="14" />
    </slot>
    <span :class="ns.e('label')">{{ label }}</span>
    <span
      v-if="usagePercent !== undefined"
      :class="[ns.e('usage'), ns.e(`usage--${usageLevel}`)]"
      :style="{ '--usage-width': `${usagePercent}%` }"
      aria-hidden="true"
    ></span>
  </span>
</template>

<script setup lang="ts">
import "./knowledge-chip.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import {
  clampPercent,
  contextUsageLevel,
  contextUsagePercent,
  resolveContextWindow,
} from "../../../utils/context-window.js";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import YdIcon from "../icon/icon.vue";
import type { ComponentSize } from "../../../types";

defineOptions({
  name: "YdKnowledgeChip",
});

type ChipTone = "default" | "accent" | "success" | "warning";

interface Props {
  /** 知识库/上下文名称 */
  label: string;
  /** 上下文占用百分比 0-100（显式给定则优先于 usedTokens/contextLength） */
  contextUsage?: number;
  /** 已用 token 数；与 contextLength 搭配时自动换算占用百分比 */
  usedTokens?: number;
  /**
   * 模型上下文窗口，单位**千 token** —— 与 `ModelMeta.context_length` 同单位，
   * 可直接透传。缺省 / 非法值不渲染占条。
   */
  contextLength?: number;
  /** 无障碍/悬浮描述（占条对读屏不可见，占用情况需在这里说明） */
  contextLabel?: string;
  /** 色调 */
  tone?: ChipTone;
  /** 是否可点击 */
  clickable?: boolean;
  /** 尺寸 */
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  label: "",
  contextUsage: undefined,
  usedTokens: undefined,
  contextLength: undefined,
  contextLabel: "",
  tone: "default",
  clickable: false,
  size: undefined,
});

defineEmits<{
  (e: "click"): void;
}>();

const ns = useNamespace("yd-knowledge-chip");
const { size: configSize } = useConfig();

const resolvedSize = computed(() => props.size ?? configSize.value);

/**
 * 占条百分比。两条数据源，优先级明确：
 * 1. `contextUsage` —— 调用方自算（例如跨轮累计、含系统提示词的口径）；
 * 2. `usedTokens` + `contextLength` —— 直接吃 model meta，换算走共享纯函数。
 *
 * 窗口未知时返回 `undefined`（不渲染占条），而不是 0 —— 0% 会被读成「几乎没用」，
 * 与「不知道窗口多大」是两件事。
 */
const usagePercent = computed<number | undefined>(() => {
  if (props.contextUsage !== undefined) return clampPercent(props.contextUsage);
  if (props.usedTokens === undefined || props.contextLength === undefined) return undefined;
  const window = resolveContextWindow(props.contextLength);
  if (window <= 0) return undefined;
  return contextUsagePercent(props.usedTokens, window);
});

// 与 token-counter 共用同一套阈值
const usageLevel = computed(() => contextUsageLevel(usagePercent.value ?? 0));

const classes = computed(() =>
  cn(
    "yd-knowledge-chip",
    `yd-knowledge-chip--${props.tone}`,
    `yd-knowledge-chip--${resolvedSize.value}`,
    props.clickable && "yd-knowledge-chip--clickable",
  ),
);
</script>
