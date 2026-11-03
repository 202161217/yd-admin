<template>
  <div :class="wrapperClasses">
    <span v-if="prefix" :class="e('prefix')">{{ prefix }}</span>
    <!--
      role="group"：把 +/- 两个按钮与输入框圈成一组，并复用同一个可访问名。
      否则读屏只会念出孤零零的「增加数值」，用户不知道加的是哪个字段。
    -->
    <div :class="e('controls')" role="group" :aria-label="ariaLabel || undefined">
      <button
        type="button"
        :class="e('btn')"
        :aria-label="t('inputNumber.decrease')"
        :disabled="isDisabled || modelValue <= min"
        @click="handleDecrease"
      >
        <YdIcon name="minus" :size="14" aria-hidden="true" />
      </button>
      <input
        ref="inputRef"
        :id="mergedId"
        :class="e('input')"
        type="text"
        inputmode="decimal"
        :value="displayValue"
        :disabled="isDisabled"
        :aria-label="ariaLabel || undefined"
        @input="handleInput"
        @change="handleChange"
        @blur="handleBlur"
        @keydown="handleKeydown"
      />
      <button
        type="button"
        :class="e('btn')"
        :aria-label="t('inputNumber.increase')"
        :disabled="isDisabled || modelValue >= max"
        @click="handleIncrease"
      >
        <YdIcon name="plus" :size="14" aria-hidden="true" />
      </button>
    </div>
    <span v-if="suffix" :class="e('suffix')">{{ suffix }}</span>
  </div>
</template>

<script setup lang="ts">
import "./input-number.css";
import { computed, inject, ref, useAttrs } from "vue";
import { cn } from "../../../utils/core";
import { clamp } from "../../../utils/number";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import { useI18nSafe } from "../../../composables/use-i18n";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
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
  /**
   * 输入框的可访问名。
   *
   * 本组件没有可视 label，读屏用户只能听到「文本 编辑框」——
   * 表单里若有多个数字输入就完全无法区分。传了它才会念出字段名。
   */
  ariaLabel?: string;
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
  ariaLabel: "",
});

interface Emits {
  (e: "update:modelValue", value: number): void;
  (e: "change", value: number): void;
  (e: "input", value: string): void;
}

const emit = defineEmits<Emits>();
const { t } = useI18nSafe();
const inputRef = ref<HTMLInputElement>();
const userInput = ref<string | null>(null);

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const attrs = useAttrs();
// 自动绑定 FormItem 的 inputId —— 优先使用外部显式传入的 id
const mergedId = computed<string | undefined>(() => {
  if (attrs.id !== undefined && attrs.id !== null) return String(attrs.id);
  return formItemContext?.inputId;
});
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
    isDisabled.value && "yd-input-number--disabled",
  ),
);

function clampValue(value: number): number {
  return Number(clamp(value, props.min, props.max).toFixed(props.precision));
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
