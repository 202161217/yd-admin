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
  // ⚠️ `max` 是消费者的 `number`：`NaN` 时 `value > NaN` 恒 false（封顶静默失效，
  // 实测 `value:150, max:NaN` 原样渲染 `150` 而不是 `99+`）；`Infinity` 同理无害但
  // 应回落默认。归一后与 `value` 的有限性一起判定。
  const max = typeof props.max === "number" && Number.isFinite(props.max) ? props.max : 99;
  if (typeof props.value === "number" && Number.isFinite(props.value) && props.value > max) {
    return `${max}+`;
  }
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
  // ⚠️ `offset` 直接拼进 `transform`：`NaN` 会产出 `calc(50% + NaNpx)` —— 浏览器
  // **丢弃整条 transform 声明**，徽标退回左上角（`offset` 静默失效、无报错）。
  // `-0` 不算合法偏移（`!== 0` 为 false，与原行为一致）。
  const [rawX, rawY] = props.offset;
  const offsetX = Number.isFinite(rawX) ? rawX : 0;
  const offsetY = Number.isFinite(rawY) ? rawY : 0;
  if (offsetX !== 0 || offsetY !== 0) {
    return { transform: `translate(calc(50% + ${offsetX}px), calc(-50% + ${offsetY}px))` };
  }
  return {};
});
</script>
