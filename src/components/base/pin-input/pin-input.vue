<template>
  <div
    :class="cn('yd-pin-input', `yd-pin-input--${resolvedSize}`)"
    :style="{ '--pin-length': length }"
  >
    <div :class="e('group')">
      <input
        v-for="i in length"
        :key="i"
        ref="inputRefs"
        :id="mergedId"
        :class="[
          e('input'),
          { [e('input--focused')]: focusedIndex === i - 1 },
          { [e('input--filled')]: pins[i - 1] },
          { [e('input--error')]: error },
        ]"
        type="text"
        inputmode="numeric"
        maxlength="1"
        :value="mask && pins[i - 1] ? '•' : pins[i - 1] || ''"
        :disabled="isDisabled"
        @input="handleInput($event, i - 1)"
        @keydown="handleKeydown($event, i - 1)"
        @focus="focusedIndex = i - 1"
        @blur="focusedIndex = -1"
        @paste="handlePaste"
      />
    </div>
    <div v-if="error" :class="e('error')">{{ errorMessage }}</div>
  </div>
</template>

<script setup lang="ts">
import "./pin-input.css";
import { ref, watchEffect, computed, inject, onMounted, useAttrs } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
const { e } = useNamespace("yd-pin-input");

defineOptions({ name: "YdPinInput" });

interface Props {
  modelValue?: string;
  length?: number;
  disabled?: boolean;
  error?: boolean;
  errorMessage?: string;
  mask?: boolean;
  /** 挂载后自动聚焦第一个输入格（验证码 / OTP 场景的标准行为） */
  autoFocus?: boolean;
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  length: 6,
  disabled: false,
  error: false,
  errorMessage: "",
  mask: false,
  autoFocus: false,
  size: undefined,
});

interface Emits {
  (e: "update:modelValue", value: string): void;
  (e: "complete", value: string): void;
}

const emit = defineEmits<Emits>();

const { size: configSize } = useConfig();
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const attrs = useAttrs();
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const mergedId = computed<string | undefined>(() => {
  if (attrs.id !== undefined && attrs.id !== null) return String(attrs.id);
  return formItemContext?.inputId;
});
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const pins = ref<string[]>([]);
const focusedIndex = ref(-1);
const inputRefs = ref<HTMLInputElement[]>([]);

// ⚠️ `autoFocus` 是**文档已承诺但此前从未实现**的 prop（`docs/components/pin-input.md`
// 的示例与属性表都写了它，组件 Props 里却没有 → 静态属性静默 fallthrough 到根 div）。
// 聚焦必须在 `onMounted` 里做：挂载前 `inputRefs` 还没有元素。
// ⚠️ 只聚焦第一个格子（`inputRefs.value[0]`）—— 「自动聚焦」的语义是让用户马上能输入，
//    聚焦到「第一个空格」会跳过已填内容，反而打断回填场景。
onMounted(() => {
  if (props.autoFocus && !isDisabled.value) {
    inputRefs.value[0]?.focus();
  }
});

// Reactively initialize pins array when length/modelValue changes
watchEffect(() => {
  const len = props.length;
  const val = props.modelValue;
  pins.value = Array.from({ length: len }, (_, i) => val?.[i] || "");
});

function handleInput(event: Event, index: number) {
  const input = event.target as HTMLInputElement;
  const value = input.value;

  // Only allow single character
  if (value.length > 1) {
    input.value = value.slice(-1);
  }

  pins.value[index] = input.value;
  emitUpdate();

  // Move to next input
  if (input.value && index < props.length - 1) {
    inputRefs.value[index + 1]?.focus();
  }
}

function handleKeydown(event: KeyboardEvent, index: number) {
  if (event.key === "Backspace") {
    if (!pins.value[index] && index > 0) {
      // Move to previous input and clear
      inputRefs.value[index - 1]?.focus();
      pins.value[index - 1] = "";
      emitUpdate();
    } else {
      pins.value[index] = "";
      emitUpdate();
    }
  } else if (event.key === "ArrowLeft" && index > 0) {
    inputRefs.value[index - 1]?.focus();
  } else if (event.key === "ArrowRight" && index < props.length - 1) {
    inputRefs.value[index + 1]?.focus();
  }
}

function handlePaste(event: ClipboardEvent) {
  event.preventDefault();
  const paste = event.clipboardData?.getData("text") || "";
  const digits = paste.replace(/\D/g, "").slice(0, props.length);

  for (let i = 0; i < digits.length; i++) {
    pins.value[i] = digits[i] ?? "";
  }

  emitUpdate();

  // Focus the next empty input or the last one
  const nextIndex = Math.min(digits.length, props.length - 1);
  inputRefs.value[nextIndex]?.focus();
}

function emitUpdate() {
  const value = pins.value.join("");
  emit("update:modelValue", value);
  if (value.length === props.length) {
    emit("complete", value);
  }
}

// Expose focus method
defineExpose({
  focus: (index = 0) => {
    inputRefs.value[index]?.focus();
  },
  clear: () => {
    pins.value = Array.from({ length: props.length }, () => "");
    emitUpdate();
    inputRefs.value[0]?.focus();
  },
});
</script>
