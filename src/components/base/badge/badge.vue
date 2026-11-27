<template>
  <span :class="badgeClasses" role="status" :aria-label="ariaLabel || accessibleValue">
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
  // ⚠️ 两个方向必须分开处理（第二百一十九轮）：
  // ① `max` 不是有限数 ⇒ `value > max` 恒 false，封顶静默失效（`max: NaN` 时
  //    实测渲染 `150` 而不是 `99+`）—— 回落默认 99。
  // ② `value` 是 `Infinity` ⇒ **这是钳位语义，必须饱和到 `max+`**。用
  //    `!Number.isFinite(value)` 一律回退会把「极大值」变成「不封顶的原值」，
  //    与第一百一十八轮定下的 Infinity 饱和规则相反。`NaN` 无大小关系，回落 0。
  const max = typeof props.max === "number" && Number.isFinite(props.max) ? props.max : 99;
  if (typeof props.value === "number") {
    const value = Number.isNaN(props.value) ? 0 : props.value;
    if (value > max) return `${max}+`;
    return value;
  }
  return props.value;
});

const showNumber = computed(
  () => !props.dot && (typeof props.value === "number" || typeof props.value === "string"),
);

/**
 * 可访问名里的数值。原判据只看 `showNumber`（类型 + `dot`），不看徽标是否显示 ——
 * 于是 `value: NaN` / `-3` / `0` 时可见文本为空，根元素的 `aria-label` 仍然播报
 * `"NaN"` / `"-3"` / `"0"`：读屏用户在铃铛上听到一个界面上根本不存在的计数。
 * 判据改成「徽标真的渲染了、且值可表示」—— 屏幕的镜像，不播报看不见的东西。
 */
const accessibleValue = computed(() => {
  if (!showBadge.value || !showNumber.value) return undefined;
  if (typeof props.value === "number" && !Number.isFinite(props.value)) return undefined;
  return String(displayValue.value);
});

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
  //
  // 显式传 `:offset="null"` 时 `withDefaults` 不生效（它只兜 `undefined`），
  // 元组解构会抛 `object null is not iterable` —— 整块徽标挂载即崩。
  const offset = Array.isArray(props.offset) ? props.offset : [];
  const [rawX, rawY] = offset;
  const offsetX = Number.isFinite(rawX) ? rawX : 0;
  const offsetY = Number.isFinite(rawY) ? rawY : 0;
  if (offsetX !== 0 || offsetY !== 0) {
    return { transform: `translate(calc(50% + ${offsetX}px), calc(-50% + ${offsetY}px))` };
  }
  return {};
});
</script>
