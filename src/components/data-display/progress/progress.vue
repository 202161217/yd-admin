<template>
  <div :class="progressClasses" :style="progressStyle">
    <!-- Line progress -->
    <template v-if="type === 'line'">
      <div :class="e('rail')" />
      <div :class="e('track')" :style="trackStyle">
        <div v-if="showInfo" :class="e('text')">
          <slot name="format" :percent="percent">{{ percent }}%</slot>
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
          <slot name="format" :percent="percent">{{ percent }}%</slot>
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
}

const props = withDefaults(defineProps<Props>(), {
  percent: 0,
  type: "line",
  size: "medium",
  status: "normal",
  showInfo: true,
  strokeWidth: undefined,
  strokeColor: "",
});

const clampedPercent = computed(() => Math.min(100, Math.max(0, props.percent)));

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

const strokeWidth = computed(() => props.strokeWidth || 8);
</script>
