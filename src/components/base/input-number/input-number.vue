<template>
  <div :class="wrapperClasses">
    <span v-if="prefix" :class="e('prefix')">{{ prefix }}</span>
    <div :class="e('controls')">
      <button
        :class="e('btn')"
        aria-label="Decrease"
        :disabled="disabled || modelValue <= min"
        @click="handleDecrease"
      >
        <YdIcon name="minus" :size="14" />
      </button>
      <input
        ref="inputRef"
        :class="e('input')"
        type="text"
        :value="displayValue"
        :disabled="disabled"
        @input="handleInput"
        @change="handleChange"
        @blur="handleBlur"
        @keydown="handleKeydown"
      />
      <button
        :class="e('btn')"
        aria-label="Increase"
        :disabled="disabled || modelValue >= max"
        @click="handleIncrease"
      >
        <YdIcon name="plus" :size="14" />
      </button>
    </div>
    <span v-if="suffix" :class="e('suffix')">{{ suffix }}</span>
  </div>
</template>

<script setup lang="ts">
import "./input-number.css";
import { computed, inject, ref } from "vue";
import { cn } from "../../../utils";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
import YdIcon from "../icon/icon.vue";
const { e } = useNamespace("yd-input-number");

defineOptions({ name: "YdInputNumber" });

interface Props {
  modelValue?: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  size?: ComponentSize;
  precision?: number;
  prefix?: string;
  suffix?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: 0,
  min: -Infinity,
  max: Infinity,
  step: 1,
  disabled: false,
  size: "medium",
  precision: 0,
  prefix: "",
  suffix: "",
});

interface Emits {
  (e: "update:modelValue", value: number): void;
  (e: "change", value: number): void;
  (e: "input", value: string): void;
}

const emit = defineEmits<Emits>();
const inputRef = ref<HTMLInputElement>();
const userInput = ref<string | null>(null);

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const displayValue = computed(() => {
  if (userInput.value !== null) return userInput.value;
  const val = clampValue(props.modelValue);
  return val.toFixed(props.precision);
});

const wrapperClasses = computed(() =>
  cn(
    "yd-input-number",
    `yd-input-number--${resolvedSize.value}`,
    props.disabled && "yd-input-number--disabled",
  ),
);

function clampValue(value: number): number {
  return Number(Math.min(props.max, Math.max(props.min, value)).toFixed(props.precision));
}

function handleIncrease() {
  const newValue = clampValue(props.modelValue + props.step);
  emit("update:modelValue", newValue);
  emit("change", newValue);
}

function handleDecrease() {
  const newValue = clampValue(props.modelValue - props.step);
  emit("update:modelValue", newValue);
  emit("change", newValue);
}

function sanitizeNumericInput(value: string): string {
  const filtered = value.replace(/[^0-9.-]/g, "");
  const hasMinus = filtered[0] === "-";
  const digits = filtered.replace(/-/g, "");
  const dotIndex = digits.indexOf(".");
  if (dotIndex === -1) {
    return hasMinus ? `-${digits}` : digits;
  }
  const intPart = digits.slice(0, dotIndex);
  const decPart = digits.slice(dotIndex + 1);
  return `${hasMinus ? "-" : ""}${intPart}.${decPart}`;
}

function handleInput(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  const filtered = sanitizeNumericInput(value);
  userInput.value = filtered;
  emit("input", filtered);
  const num = parseFloat(filtered);
  if (!isNaN(num)) {
    const clamped = clampValue(num);
    emit("update:modelValue", clamped);
  }
}

function handleChange(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  const num = parseFloat(value);
  if (!isNaN(num)) {
    const clamped = clampValue(num);
    emit("update:modelValue", clamped);
    emit("change", clamped);
  }
}

function handleBlur() {
  userInput.value = null;
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === "ArrowUp") {
    event.preventDefault();
    handleIncrease();
  }
  if (event.key === "ArrowDown") {
    event.preventDefault();
    handleDecrease();
  }
}

defineExpose({ focus: () => inputRef.value?.focus(), blur: () => inputRef.value?.blur() });
</script>
