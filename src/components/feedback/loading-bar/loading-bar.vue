<template>
  <Teleport to="body">
    <Transition name="yd-loading-bar">
      <div v-if="visible" :class="loadingBarClasses" :style="loadingBarStyle">
        <div :class="e('inner')" :style="innerStyle" />
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import "./loading-bar.css";
import { computed, onUnmounted, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import type { ComponentSize } from "../../../types";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
const { e } = useNamespace("yd-loading-bar");

defineOptions({ name: "YdLoadingBar" });

interface Props {
  percent?: number;
  status?: "normal" | "success" | "error";
  size?: ComponentSize;
  duration?: number;
  color?: string;
}

const props = withDefaults(defineProps<Props>(), {
  percent: 0,
  status: "normal",
  size: "medium",
  duration: 200,
  color: "",
});

const visible = ref(false);
const currentPercent = ref(0);
const internalSize = ref<ComponentSize>(props.size);
const internalColor = ref<string>(props.color);

const { size: configSize } = useConfig();
const resolvedSize = computed(() => internalSize.value ?? props.size ?? configSize.value);

const loadingBarClasses = computed(() =>
  cn("yd-loading-bar", `yd-loading-bar--${props.status}`, `yd-loading-bar--${resolvedSize.value}`),
);

const loadingBarStyle = computed(() => ({
  "--yd-loading-bar-duration": `${props.duration}ms`,
}));

const innerStyle = computed(() => {
  const width = `${currentPercent.value}%`;
  let background = internalColor.value || props.color;
  if (!background) {
    if (props.status === "success") background = "var(--yd-color-success)";
    else if (props.status === "error") background = "var(--yd-color-error)";
    else background = "var(--yd-color-primary-500)";
  }
  return { width, background };
});

watch(
  () => props.percent,
  (newPercent) => {
    currentPercent.value = Math.min(100, Math.max(0, newPercent));
  },
);

watch(
  () => props.size,
  (newSize) => {
    internalSize.value = newSize;
  },
);

watch(
  () => props.color,
  (newColor) => {
    internalColor.value = newColor;
  },
);

let finishTimer1: ReturnType<typeof setTimeout> | null = null;
let finishTimer2: ReturnType<typeof setTimeout> | null = null;

function clearTimers() {
  if (finishTimer1) {
    clearTimeout(finishTimer1);
    finishTimer1 = null;
  }
  if (finishTimer2) {
    clearTimeout(finishTimer2);
    finishTimer2 = null;
  }
}

function start() {
  clearTimers();
  visible.value = true;
  currentPercent.value = 0;
}

function finish() {
  clearTimers();
  currentPercent.value = 100;
  finishTimer1 = setTimeout(() => {
    visible.value = false;
    finishTimer2 = setTimeout(() => {
      currentPercent.value = 0;
    }, props.duration);
  }, props.duration);
}

function setPercent(value: number) {
  visible.value = true;
  currentPercent.value = Math.min(100, Math.max(0, value));
}

function error() {
  clearTimers();
  visible.value = true;
  // Smoothly animate to 100% then hide
  currentPercent.value = 80;
  requestAnimationFrame(() => {
    currentPercent.value = 100;
  });
  finishTimer1 = setTimeout(() => {
    visible.value = false;
    finishTimer2 = setTimeout(() => {
      currentPercent.value = 0;
    }, props.duration);
  }, props.duration);
}

onUnmounted(() => {
  clearTimers();
});

defineExpose({
  start,
  finish,
  setPercent,
  error,
  getSize: () => internalSize.value,
  getColor: () => internalColor.value,
});
</script>
