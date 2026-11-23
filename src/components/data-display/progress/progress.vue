<template>
  <div
    :class="progressClasses"
    :style="progressStyle"
    role="progressbar"
    :aria-valuenow="clampedPercent"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuetext="`${clampedPercent}%`"
    :aria-label="ariaLabel || undefined"
  >
    <!-- Line progress -->
    <template v-if="type === 'line'">
      <div :class="e('rail')" />
      <div :class="e('track')" :style="trackStyle">
        <div v-if="showInfo" :class="e('text')">
          <slot name="format" :percent="clampedPercent">{{ clampedPercent }}%</slot>
        </div>
      </div>
    </template>

    <!-- Circle / Dashboard progress -->
    <template v-else>
      <div :class="e('circle-wrapper')">
        <svg :class="e('svg')" viewBox="0 0 100 100">
          <circle
            :class="e('rail')"
            cx="50"
            cy="50"
            :r="radius"
            fill="none"
            :stroke-width="strokeWidth"
          />
          <circle
            :class="e('track')"
            cx="50"
            cy="50"
            :r="radius"
            fill="none"
            :stroke-width="strokeWidth"
            :stroke-dasharray="dashArray"
            :stroke-dashoffset="dashOffset"
            :stroke="computedStrokeColor"
            stroke-linecap="round"
          />
        </svg>
        <div v-if="showInfo" :class="e('circle-text')">
          <slot name="format" :percent="clampedPercent">{{ clampedPercent }}%</slot>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import "./progress.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import type { ComponentSize } from "../../../types";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
const { e } = useNamespace("yd-progress");

defineOptions({ name: "YdProgress" });

interface Props {
  percent?: number;
  type?: "line" | "circle" | "dashboard";
  size?: ComponentSize;
  status?: "normal" | "success" | "exception";
  showInfo?: boolean;
  strokeWidth?: number;
  strokeColor?: string;
  /** 进度条的 accessible name；读屏只播报数值，没有名称时不知在讲什么 */
  ariaLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  percent: 0,
  type: "line",
  size: undefined,
  status: "normal",
  showInfo: true,
  strokeWidth: undefined,
  strokeColor: "",
  ariaLabel: "",
});

/**
 * 归一后的百分比：ARIA 的 `aria-valuenow` 必须是 `[0,100]` 内的有限数，
 * 而 `Math.min/max` 对 NaN 返回 NaN —— 直接落进属性就成了字面量 "NaN"。
 *
 * ⚠️ **必须取整**：`percent` 是 `number`，消费者最自然的算法是 `(done/total)*100`，
 * 不写 `Math.round` 时得到 `33.33333333333333` —— 旧实现只夹紧不取整，屏幕上与
 * `aria-valuetext` 里会直接出现长尾小数（`0.1 + 0.2` 甚至是
 * `0.30000000000000004%`）。同族的 chart-pie / chart-donut / chart-funnel /
 * chart-heatmap 都用 `Math.round` 输出百分比，此处是遗漏。
 *
 * 展示文字、`aria` 与弧长/进度条宽度共用本值，保证读屏与画面同源。
 */
const clampedPercent = computed(() => {
  if (!Number.isFinite(props.percent)) return 0;
  return Math.round(Math.min(100, Math.max(0, props.percent)));
});

const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? configSize.value);

const progressClasses = computed(() =>
  cn(
    "yd-progress",
    `yd-progress--${props.type}`,
    `yd-progress--${props.status}`,
    `yd-progress--${resolvedSize.value}`,
  ),
);

const progressStyle = computed(() => {
  if (props.type === "circle" || props.type === "dashboard") {
    const size =
      props.size === "mini" ? 60 : props.size === "small" ? 80 : props.size === "large" ? 120 : 100;
    return { width: `${size}px`, height: `${size}px` };
  }
  return {};
});

const radius = 42;
const circumference = 2 * Math.PI * radius;
const dashArray = computed(() => {
  if (props.type === "dashboard") return `${circumference * 0.75} ${circumference * 0.25}`;
  return String(circumference);
});
const dashOffset = computed(() => circumference - (clampedPercent.value / 100) * circumference);

const computedStrokeColor = computed(() => {
  if (props.strokeColor) return props.strokeColor;
  if (props.status === "success") return "var(--yd-color-success)";
  if (props.status === "exception") return "var(--yd-color-error)";
  return "var(--yd-color-primary-500)";
});

const trackStyle = computed(() => {
  return { width: `${clampedPercent.value}%`, background: computedStrokeColor.value };
});

/**
 * ⚠️ 原写法 `props.strokeWidth || 8` 有两个失效方向：`Infinity` 是 truthy ⇒ 实测渲染
 * `stroke-width="Infinity"`（非法值被忽略、退回 1px，消费者配置静默失效）；
 * `-2` 也照收 ⇒ `stroke-width="-2"`（SVG 负描边非法）。反过来 `0` 被 falsy 判据
 * 替换成 8 —— 而 `0` 是合法的「无描边」。归一为「有限非负数」，仅 `undefined`
 * 与非法值回落 8。
 */
/**
 * ⚠️ 原写法 `props.strokeWidth || 8` 有两个失效方向：`Infinity` 是 truthy ⇒ 实测渲染
 * `stroke-width="Infinity"`（非法值被忽略、退回 1px，消费者配置静默失效）；
 * `-2` 也照收 ⇒ `stroke-width="-2"`（SVG 负描边非法）。反过来 `0` 被 falsy 判据
 * 替换成 8 —— 而 `0` 是合法的「无描边」。归一为「有限非负数」，仅 `undefined`
 * 与非法值回落 8。
 */
const strokeWidth = computed(() => {
  const v = props.strokeWidth;
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 8;
});
</script>
