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
    <span
      v-if="contextUsage !== undefined"
      :class="ns.e('usage')"
      :style="{ '--usage-width': `${normalizedUsage}%` }"
    ></span>
  </button>

  <span v-else :class="classes" :title="contextLabel">
    <slot name="icon">
      <YdIcon name="globe" :size="14" />
    </slot>
    <span :class="ns.e('label')">{{ label }}</span>
    <span
      v-if="contextUsage !== undefined"
      :class="ns.e('usage')"
      :style="{ '--usage-width': `${normalizedUsage}%` }"
    ></span>
  </span>
</template>

<script setup lang="ts">
import "./knowledge-chip.css";
import { computed } from "vue";
import { cn } from "../../../utils";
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
  /** 上下文占用百分比 0-100 */
  contextUsage?: number;
  /** 无障碍/悬浮描述 */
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

const normalizedUsage = computed(() => {
  if (props.contextUsage === undefined) return 0;
  return Math.max(0, Math.min(100, props.contextUsage));
});

const classes = computed(() =>
  cn(
    "yd-knowledge-chip",
    `yd-knowledge-chip--${props.tone}`,
    `yd-knowledge-chip--${resolvedSize.value}`,
    props.clickable && "yd-knowledge-chip--clickable",
  ),
);
</script>
