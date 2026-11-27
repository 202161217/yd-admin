<template>
  <div :class="wrapperClasses">
    <textarea
      ref="textareaRef"
      :class="textareaClasses"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="isDisabled"
      :readonly="readonly"
      :rows="autosize ? undefined : safeRows"
      :maxlength="safeMaxlength"
      v-bind="mergedAttrs"
      @input="handleInput"
      @change="handleChange"
      @focus="handleFocus"
      @blur="handleBlur"
    />
    <span v-if="showWordLimit && safeMaxlength" :class="e('word-limit')">
      {{ String(modelValue).length }}/{{ safeMaxlength }}
    </span>
    <div v-if="error || hint" :class="[e('message'), { [e('message--error')]: error }]">
      {{ error || hint }}
    </div>
  </div>
</template>

<script setup lang="ts">
import "./textarea.css";
import { computed, inject, nextTick, ref, useAttrs, watch } from "vue";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import { useNamespace } from "../../../composables/use-namespace";
import { useFormField } from "../../../composables/use-form-field";
import { useConfig } from "../../../composables/use-config";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
const ns = useNamespace("yd-textarea");
const { e } = ns;

defineOptions({ name: "YdTextarea", inheritAttrs: false });

interface Props {
  modelValue?: string;
  placeholder?: string;
  disabled?: boolean;
  readonly?: boolean;
  rows?: number;
  autosize?: boolean | { minRows?: number; maxRows?: number };
  size?: ComponentSize;
  variant?: "outlined" | "default" | "bordered" | "filled" | "underlined";
  maxlength?: number;
  showWordLimit?: boolean;
  /** 错误提示文本 */
  error?: string;
  /** 辅助提示文本 */
  hint?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  placeholder: "",
  disabled: false,
  readonly: false,
  rows: 3,
  autosize: false,
  size: undefined,
  variant: "outlined",
  maxlength: undefined,
  showWordLimit: false,
  error: "",
  hint: "",
});

interface Emits {
  (e: "update:modelValue", value: string): void;
  (e: "input", value: string): void;
  (e: "change", value: string): void;
  (e: "focus", event: FocusEvent): void;
  (e: "blur", event: FocusEvent): void;
}

const emit = defineEmits<Emits>();
const textareaRef = ref<HTMLTextAreaElement>();

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const attrs = useAttrs();

// —— 自动绑定 FormItem 的 inputId / 错误态 aria（同 input.vue）——
const mergedAttrs = computed(() => {
  if (!formItemContext) return attrs;
  const injected: Record<string, unknown> = {};
  if (attrs.id === undefined) injected.id = formItemContext.inputId;
  Object.assign(injected, formItemContext.errorAriaAttrs?.value ?? {});
  return { ...attrs, ...injected };
});

const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

/**
 * 原生属性出口（第二百一十九轮）。这两个 `number` prop 直接变成 HTML 属性：
 * - `rows: Infinity` ⇒ `rows="Infinity"`（非法值，浏览器按默认行数渲染）
 * - `maxlength: Infinity` ⇒ `maxlength="Infinity"`，且计数文案原样渲染 `"3/Infinity"`
 *   —— 后者是**可见文本**，用户直接看到这串鬼话。
 * 两者语义相同（正整数量），共用一套归一：供给原生属性的值与计数文案必须同源，
 * 否则会出现「输入框真的有上限、文案却写着 Infinity」这类自相矛盾。
 */
function safePositiveInt(value: number | undefined): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return value > 0 ? Math.floor(value) : undefined;
}

const safeRows = computed(() => safePositiveInt(props.rows));
const safeMaxlength = computed(() => safePositiveInt(props.maxlength));

const {
  wrapperClasses,
  elementClasses: textareaClasses,
  isDisabled,
} = useFormField({
  ns,
  size: resolvedSize,
  variant: computed(() => props.variant ?? "outlined"),
  disabled: computed(() => props.disabled),
  formDisabled: formContext?.disabled ? computed(() => formContext.disabled.value) : undefined,
});

function handleInput(event: Event) {
  const value = (event.target as HTMLTextAreaElement).value;
  emit("update:modelValue", value);
  emit("input", value);
  if (props.autosize) adjustHeight();
}

function handleChange(event: Event) {
  emit("change", (event.target as HTMLTextAreaElement).value);
}
function handleFocus(event: FocusEvent) {
  emit("focus", event);
}
function handleBlur(event: FocusEvent) {
  emit("blur", event);
}

function adjustHeight() {
  if (!textareaRef.value) return;
  // SSR 兼容：浏览器环境之外不执行 DOM 测量
  if (typeof window === "undefined") return;
  const textarea = textareaRef.value;
  const computedStyle = window.getComputedStyle(textarea);
  const lineHeight = parseFloat(computedStyle.lineHeight) || 20;
  const paddingTop = parseFloat(computedStyle.paddingTop) || 0;
  const paddingBottom = parseFloat(computedStyle.paddingBottom) || 0;

  textarea.style.height = "auto";

  // `minRows: number` 允许 NaN / Infinity / 负数（vue-tsc 全放行），而
  // `Math.max(x, NaN)` / `Math.min(x, NaN)` 对 NaN **原样返回** ⇒ 高度变 NaN
  // ⇒ 浏览器丢弃整条 `height: NaNpx` 声明，自动高度彻底失效且无任何报错。
  // `Infinity` / 负数同理（负高度会被丢弃）。行数必须是有限正数才有意义。
  const positiveOrUndefined = (v: unknown): number | undefined =>
    typeof v === "number" && Number.isFinite(v) && v > 0 ? v : undefined;
  const minRows =
    typeof props.autosize === "object" ? positiveOrUndefined(props.autosize.minRows) : undefined;
  const maxRows =
    typeof props.autosize === "object" ? positiveOrUndefined(props.autosize.maxRows) : undefined;

  let minHeight: number | undefined;
  let maxHeight: number | undefined;

  if (minRows != null) {
    minHeight = lineHeight * minRows + paddingTop + paddingBottom;
  }
  if (maxRows != null) {
    maxHeight = lineHeight * maxRows + paddingTop + paddingBottom;
  }

  const scrollHeight = textarea.scrollHeight;
  let height = scrollHeight;

  if (minHeight != null) height = Math.max(height, minHeight);
  if (maxHeight != null) height = Math.min(height, maxHeight);

  textarea.style.height = `${height}px`;
}

watch(
  () => props.modelValue,
  () => {
    if (props.autosize) nextTick(adjustHeight);
  },
  { immediate: true },
);

defineExpose({
  focus: () => {
    textareaRef.value?.focus();
  },
  blur: () => {
    textareaRef.value?.blur();
  },
});
</script>
