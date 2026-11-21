<template>
  <div
    :class="sliderClasses"
    role="slider"
    :aria-valuenow="modelValue"
    :aria-valuemin="min"
    :aria-valuemax="max"
    :aria-valuetext="`${modelValue}`"
    :aria-disabled="isDisabled"
    :aria-label="ariaLabel || undefined"
    tabindex="0"
    @keydown="handleKeydown"
  >
    <div :class="e('rail')" @click="handleRailClick">
      <div :class="e('track')" :style="{ width: `${percent}%` }" />
      <div :class="e('handle')" :style="{ left: `${percent}%` }" @mousedown="handleDragStart" />
    </div>
    <div v-if="showTooltip" :class="e('tooltip')" :style="{ left: `${percent}%` }">
      {{ modelValue }}
    </div>
  </div>
</template>

<script setup lang="ts">
import "./slider.css";
import { computed, inject, onBeforeUnmount, ref } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
const { b, e, m } = useNamespace("yd-slider");

defineOptions({ name: "YdSlider" });

interface Props {
  modelValue?: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  showTooltip?: boolean;
  size?: ComponentSize;
  ariaLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: 0,
  min: 0,
  max: 100,
  step: 1,
  disabled: false,
  showTooltip: true,
  size: "medium",
  ariaLabel: "",
});

interface Emits {
  (e: "update:modelValue", value: number): void;
  (e: "change", value: number): void;
}

const emit = defineEmits<Emits>();
const isDragging = ref(false);
let cleanupDrag: (() => void) | null = null;

const { size: configSize } = useConfig();
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const percent = computed(() =>
  props.max === props.min ? 0 : ((props.modelValue - props.min) / (props.max - props.min)) * 100,
);
const sliderClasses = computed(() =>
  cn(b(), m(resolvedSize.value), isDisabled.value && m("disabled")),
);

function getValueFromPosition(x: number, rect: DOMRect): number {
  const ratio = Math.max(0, Math.min(1, (x - rect.left) / rect.width));
  let value = props.min + ratio * (props.max - props.min);
  value = Math.round(value / props.step) * props.step;
  return Math.max(props.min, Math.min(props.max, value));
}

function handleRailClick(event: MouseEvent) {
  if (isDisabled.value) return;
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const value = getValueFromPosition(event.clientX, rect);
  emit("update:modelValue", value);
  emit("change", value);
}

function handleDragStart(event: MouseEvent) {
  if (isDisabled.value) return;
  isDragging.value = true;
  const rail = (event.target as HTMLElement).parentElement;
  if (!rail) return;
  const rect = rail.getBoundingClientRect();

  // 与 useDragSlider 相同的 latest-wins 合帧：move 事件可达 120Hz+，
  // 每次 emit 都会同步 v-model 并触发 percent 重算
  let pendingEvent: MouseEvent | null = null;
  let frame: number | null = null;

  const onMove = (e: MouseEvent) => {
    pendingEvent = e;
    if (frame !== null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      if (!pendingEvent) return;
      const current = pendingEvent;
      pendingEvent = null;
      emit("update:modelValue", getValueFromPosition(current.clientX, rect));
    });
  };

  const onUp = (e: MouseEvent) => {
    isDragging.value = false;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    pendingEvent = null;
    const value = getValueFromPosition(e.clientX, rect);
    emit("update:modelValue", value);
    emit("change", value);
    document.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseup", onUp);
  };

  document.addEventListener("mousemove", onMove);
  document.addEventListener("mouseup", onUp);
  cleanupDrag = () => {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    pendingEvent = null;
    document.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseup", onUp);
  };
}

// Keyboard navigation
function handleKeydown(e: KeyboardEvent) {
  if (isDisabled.value) return;

  switch (e.key) {
    case "ArrowLeft":
    case "ArrowDown":
      e.preventDefault();
      const newValueLeft = Math.max(props.min, props.modelValue - props.step);
      emit("update:modelValue", newValueLeft);
      emit("change", newValueLeft);
      break;
    case "ArrowRight":
    case "ArrowUp":
      e.preventDefault();
      const newValueRight = Math.min(props.max, props.modelValue + props.step);
      emit("update:modelValue", newValueRight);
      emit("change", newValueRight);
      break;
    case "Home":
      e.preventDefault();
      emit("update:modelValue", props.min);
      emit("change", props.min);
      break;
    case "End":
      e.preventDefault();
      emit("update:modelValue", props.max);
      emit("change", props.max);
      break;
  }
}

onBeforeUnmount(() => {
  cleanupDrag?.();
  isDragging.value = false;
});
</script>
