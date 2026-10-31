<template>
  <div :class="dividerClasses" :style="dividerStyle">
    <span :class="e('line')" />
    <span v-if="$slots.default" :class="e('content')">
      <slot />
    </span>
    <span :class="e('line')" />
  </div>
</template>

<script setup lang="ts">
import "./divider.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import type { Direction } from "../../../types";
import { useNamespace } from "../../../composables/use-namespace";
const { e } = useNamespace("yd-divider");

defineOptions({ name: "YdDivider" });

interface Props {
  direction?: Direction;
  type?: "default" | "dashed" | "dotted";
  /** 内容对齐位置（替代原 orientation，遵循 9.3 对齐语义标准名 align） */
  align?: "left" | "center" | "right";
  variant?: "default" | "primary" | "success" | "warning" | "error";
}

const props = withDefaults(defineProps<Props>(), {
  direction: "horizontal",
  type: "default",
  align: "center",
  variant: "default",
});

const dividerClasses = computed(() =>
  cn(
    "yd-divider",
    `yd-divider--${props.direction}`,
    `yd-divider--${props.type}`,
    `yd-divider--${props.align}`,
    `yd-divider--${props.variant}`,
  ),
);

const dividerStyle = computed(() => {
  const colors: Record<string, string> = {
    default: "var(--yd-color-border)",
    primary: "var(--yd-color-primary-500)",
    success: "var(--yd-color-success)",
    warning: "var(--yd-color-warning)",
    error: "var(--yd-color-error)",
  };
  return { "--divider-color": colors[props.variant] };
});
</script>
