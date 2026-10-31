<template>
  <div :class="formItemClasses" :data-prop="prop || undefined">
    <label v-if="showTitle" :class="cn(e('label'), titleClassName)" :style="labelStyle">
      <span v-if="labelPrefix" :class="e('label-prefix')">
        <i v-if="labelPrefix.icon" :class="labelPrefix.icon" />
        <span v-if="labelPrefix.content">{{ labelPrefix.content }}</span>
      </span>
      {{ label }}
      <span v-if="showLabelColon" :class="e('label-colon')">:</span>
      <span v-if="required" :class="e('required')">*</span>
      <span v-if="labelSuffix" :class="e('label-suffix')">
        <i v-if="labelSuffix.icon" :class="labelSuffix.icon" />
        <span v-if="labelSuffix.content">{{ labelSuffix.content }}</span>
      </span>
    </label>

    <div
      :class="cn(e('content'), contentClassName)"
      :style="contentStyle"
      :aria-invalid="errorMessage ? 'true' : undefined"
      :aria-describedby="errorMessage ? errorId : undefined"
    >
      <slot />
    </div>

    <div v-if="errorMessage" :id="errorId" :class="e('error')">
      {{ errorMessage }}
    </div>
    <div v-else-if="extra" :class="e('extra')">
      {{ extra }}
    </div>
  </div>
</template>

<script setup lang="ts">
import "./form-item.css";
import { computed, inject, onMounted, onUnmounted, ref } from "vue";
import { cn, generateId } from "../../../utils/core";
import type { FormItemInstance, FormContext, FormRule } from "../types";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
import { useNamespace } from "../../../composables/use-namespace";
const { e } = useNamespace("yd-form-item");

defineOptions({
  name: "YdFormItem",
});

import AsyncValidator from "async-validator";

interface Props {
  prop?: string;
  label?: string;
  required?: boolean;
  extra?: string;
  /** 字段级校验规则（与 Form 级 rules 合并，字段级优先） */
  rules?: FormRule | FormRule[];
  /** 标签宽度（覆盖 Form 级 labelWidth） */
  labelWidth?: string;
  /** 标签对齐方式（覆盖 Form 级 labelAlign） */
  labelAlign?: "left" | "center" | "right";
  /** 是否显示标签冒号（覆盖 Form 级 labelColon） */
  labelColon?: boolean;
  /** 标签背景 */
  labelBackground?: boolean;
  /** 标签加粗 */
  labelBold?: boolean;
  /** 标签溢出处理 */
  labelOverflow?: "ellipsis" | "clip" | "wrap";
  /** 标签前缀 */
  labelPrefix?: { icon?: string; content?: string };
  /** 标签后缀 */
  labelSuffix?: { icon?: string; content?: string };
  /** 内容对齐方式 */
  contentAlign?: "left" | "center" | "right";
  /** 内容区域自定义类名 */
  contentClassName?: string;
  /** 内容区域自定义样式 */
  contentStyle?: Record<string, string>;
  /** 标签区域自定义类名 */
  titleClassName?: string;
  /** 标签区域自定义样式 */
  titleStyle?: Record<string, string>;
  /** 栅格占位数（24列栅格） */
  span?: number;
  /** 是否显示标签 */
  showTitle?: boolean;
  /** 是否使用垂直布局（覆盖 Form 级 layout） */
  vertical?: boolean;
  /** 是否有内边距 */
  padding?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  prop: "",
  label: "",
  required: false,
  extra: "",
  rules: undefined,
  labelWidth: undefined,
  labelAlign: undefined,
  labelColon: undefined,
  labelBackground: undefined,
  labelBold: undefined,
  labelOverflow: undefined,
  labelPrefix: undefined,
  labelSuffix: undefined,
  contentAlign: undefined,
  contentClassName: undefined,
  contentStyle: undefined,
  titleClassName: undefined,
  titleStyle: undefined,
  span: undefined,
  showTitle: true,
  vertical: undefined,
  padding: undefined,
});

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const errorId = `yd-form-error-${generateId()}`;
const errorMessage = ref("");
const modelValue = ref<unknown>("");
const initialValue = ref<unknown>("");

const formItemClasses = computed(() =>
  cn(
    "yd-form-item",
    errorMessage.value && "yd-form-item--error",
    props.span && `yd-form-item--span-${props.span}`,
    props.labelBackground && "yd-form-item--label-bg",
    props.labelBold && "yd-form-item--label-bold",
    props.labelOverflow && `yd-form-item--label-${props.labelOverflow}`,
    props.vertical !== undefined &&
      (props.vertical ? "yd-form-item--vertical" : "yd-form-item--horizontal"),
    props.padding !== undefined &&
      (props.padding ? "yd-form-item--padding" : "yd-form-item--no-padding"),
  ),
);

const labelStyle = computed(() => {
  if (!formContext) return {};
  const style: Record<string, string> = {};

  // Label width (item level overrides form level)
  const width = props.labelWidth || formContext.labelWidth?.value;
  if (width) {
    style.width = width;
    style.minWidth = width;
  }

  // Label align (item level overrides form level)
  const align = props.labelAlign || formContext.labelAlign?.value;
  if (align) {
    style.textAlign = align;
  }

  // Merge with custom titleStyle
  if (props.titleStyle) {
    Object.assign(style, props.titleStyle);
  }

  return style;
});

// Computed label colon
const showLabelColon = computed(() => {
  if (props.labelColon !== undefined) return props.labelColon;
  return formContext?.labelColon?.value ?? false;
});

// Computed show title
const showTitle = computed(() => {
  return props.showTitle && props.label;
});

// Content style
const contentStyle = computed(() => {
  if (!props.contentAlign && !props.contentStyle) return {};
  const style: Record<string, string> = {};
  if (props.contentAlign) {
    style.textAlign = props.contentAlign;
  }
  if (props.contentStyle) {
    Object.assign(style, props.contentStyle);
  }
  return style;
});

// Merge per-field rules with form-level rules (per-field takes priority)
const mergedRules = computed(() => {
  if (!props.rules) return undefined;
  return Array.isArray(props.rules) ? props.rules : [props.rules];
});

// Cache AsyncValidator instance — only recreated when rules or prop change
const asyncValidator = computed(() => {
  if (!mergedRules.value || !props.prop) return null;
  const rules = mergedRules.value as unknown as import("async-validator").RuleItem[];
  return new AsyncValidator({ [props.prop]: rules });
});

let initialValueCaptured = false;
const instance: FormItemInstance = {
  prop: props.prop,
  modelValue,
  validate: async (value: unknown) => {
    modelValue.value = value;
    if (!initialValueCaptured && props.prop) {
      // 优先从 formContext.model 获取初始值（更可靠），
      // 否则使用当前传入的 value 作为后备
      const formInitial = formContext?.model?.value?.[props.prop];
      initialValue.value = formInitial !== undefined ? formInitial : value;
      initialValueCaptured = true;
    }
    if (!props.prop) return null;

    // If per-field rules exist, validate locally using async-validator
    if (asyncValidator.value && formContext) {
      try {
        await asyncValidator.value.validate({ [props.prop]: value });
        errorMessage.value = "";
        return null;
      } catch (err: unknown) {
        const validationErrors = err as { errors: { message: string }[] };
        const msg = validationErrors.errors?.[0]?.message || "";
        errorMessage.value = msg;
        return { message: msg, field: props.prop };
      }
    }

    // Fall back to form-level validation
    if (!formContext || !formContext.validateField) return null;
    const result = await formContext.validateField(props.prop);
    errorMessage.value = result?.message || "";
    return result ?? null;
  },
  resetField: () => {
    modelValue.value = initialValue.value;
    errorMessage.value = "";
  },
  clearValidate: () => {
    errorMessage.value = "";
  },
};

onMounted(() => {
  formContext?.registerItem?.(instance);
  // 在挂载时捕获初始值，避免依赖首次 validate 调用
  if (!initialValueCaptured && props.prop && formContext?.model?.value) {
    initialValue.value = formContext.model.value[props.prop];
    initialValueCaptured = true;
  }
});

onUnmounted(() => {
  formContext?.unregisterItem?.(instance);
});
</script>
