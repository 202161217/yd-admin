<template>
  <span
    :class="badgeClasses"
    role="status"
    :aria-label="ariaLabel || (showNumber ? String(displayValue) : undefined)"
  >
    <slot />
    <span v-if="showBadge" :class="e('dot')" :style="badgeStyle" aria-hidden="true">
      <template v-if="showNumber">{{ displayValue }}</template>
    </span>
  </span>
</template>

<script setup lang="ts">
import "./badge.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import type { ComponentVariant } from "../../../types";
import { useNamespace } from "../../../composables/use-namespace";
const { e } = useNamespace("yd-badge");

defineOptions({ name: "YdBadge" });

interface Props {
  value?: number | string;
  max?: number;
  dot?: boolean;
  show?: boolean;
  variant?: ComponentVariant;
  offset?: [number, number];
  standalone?: boolean;
  ariaLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  value: 0,
  max: 99,
  dot: false,
  show: true,
  variant: "error",
  offset: () => [0, 0],
  standalone: false,
  ariaLabel: "",
});

const showBadge = computed(
  () =>
    props.show &&
    (props.dot || (typeof props.value === "number" ? props.value > 0 : !!props.value)),
);

const displayValue = computed(() => {
  if (props.dot) return "";
  if (typeof props.value === "number" && props.value > props.max) return `${props.max}+`;
  return props.value;
});

const showNumber = computed(
  () => !props.dot && (typeof props.value === "number" || typeof props.value === "string"),
);

const badgeClasses = computed(() =>
  cn(
    "yd-badge",
    `yd-badge--${props.variant}`,
    props.dot && "yd-badge--dot",
    props.standalone && "yd-badge--standalone",
  ),
);

const badgeStyle = computed(() => {
  const [offsetX, offsetY] = props.offset;
  if (offsetX !== 0 || offsetY !== 0) {
    return { transform: `translate(calc(50% + ${offsetX}px), calc(-50% + ${offsetY}px))` };
  }
  return {};
});
</script>
