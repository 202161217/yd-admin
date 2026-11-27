<template>
  <div :class="wrapperClasses" v-bind="restAttrs">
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
        :disabled="isDisabled || modelValue <= safeMin"
        @click="handleDecrease"
      >
        <YdIcon name="minus" :size="14" aria-hidden="true" />
      </button>
      <input
        ref="inputRef"
        :id="mergedId"
        v-bind="formItemContext?.errorAriaAttrs?.value"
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
        :disabled="isDisabled || modelValue >= safeMax"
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

defineOptions({ name: "YdInputNumber", inheritAttrs: false });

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
  size: undefined,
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
/** 根元素属性：剔除 `id`（已由 `mergedId` 落到内部 `<input>`），否则同一 id 会在文档里出现两次 */
const restAttrs = computed(() => {
  const { id: _ignored, ...rest } = attrs;
  void _ignored;
  return rest;
});
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const displayValue = computed(() => {
  if (userInput.value !== null) return userInput.value;
  // 非有限数（NaN / ±Infinity）无法用数字表达：留空，让用户看见「这里是空的」
  // 而不是字面量 "NaN"。min 默认为 -Infinity，因此不能靠 clamp 的回落值兜底。
  if (!Number.isFinite(props.modelValue)) return "";
  const val = clampValue(props.modelValue);
  return val.toFixed(safePrecision.value);
});

const wrapperClasses = computed(() =>
  cn(
    "yd-input-number",
    `yd-input-number--${resolvedSize.value}`,
    isDisabled.value && "yd-input-number--disabled",
  ),
);

/**
 * `precision` 直接喂给 `Number.prototype.toFixed(digits)`，而它**只接受 0–100 的整数**：
 * 越界的 -3 / 101 / Infinity 会抛 `RangeError`，且抛点就在 `displayValue` computed 里，
 * 也就是**渲染期**——组件整块挂掉（白屏），不是"显示错"而是"根本不渲染"。
 * `NaN` / `null` / 负数小数不抛错（`toFixed` 内部按 0..100 截断），但语义上仍应回落 0。
 */
const safePrecision = computed(() => {
  const v = props.precision;
  if (typeof v !== "number" || !Number.isFinite(v)) return 0;
  return Math.min(Math.max(Math.trunc(v), 0), 100);
});

/**
 * `min` / `max` 的默认值是 **±Infinity**（"不设限"的语义），所以这里**不能**用
 * `Number.isFinite` 一刀切——那会把合法的开区间默认值也归一成 0，输入框直接卡死在 0。
 * 只拦 `NaN` 与非数字：`clamp` 对 `NaN` 原样放行，`min=NaN` 时 `clampValue` 的
 * 有限性检查只能挡住入参，挡不住"边界本身是 NaN" → 实测 `max=NaN` 会**直接 emit NaN**。
 */
function boundaryOf(value: unknown, fallback: number): number {
  if (typeof value !== "number") return fallback;
  return Number.isNaN(value) ? fallback : value;
}
const safeMin = computed(() => boundaryOf(props.min, Number.NEGATIVE_INFINITY));
const safeMax = computed(() => boundaryOf(props.max, Number.POSITIVE_INFINITY));

function clampValue(value: number): number {
  // min 默认 -Infinity，落在区间外的 NaN 会被 clamp 原样放行，
  // 因此这里也要挡住非有限数（否则 `NaN + step` 会把 "NaN" emit 给父组件）
  if (!Number.isFinite(value)) return 0;
  const clamped = clamp(value, safeMin.value, safeMax.value);
  // 边界本身可能是 NaN（`safeMin/safeMax` 已挡）或区间退化（min > max）——
  // 后者 `clamp` 返回 `Math.max(min, min(x, max))` 即 min，属合法语义，不额外处理。
  if (!Number.isFinite(clamped)) return 0;
  return Number(clamped.toFixed(safePrecision.value));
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
