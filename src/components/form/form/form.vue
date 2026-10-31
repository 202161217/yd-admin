<template>
  <form
    ref="formRef"
    :class="formClasses"
    :style="formStyle"
    :aria-disabled="disabled || undefined"
    @submit.prevent="handleSubmit"
  >
    <slot />
  </form>
</template>

<script setup lang="ts">
import "./form.css";
import { computed, nextTick, provide, ref, toRef } from "vue";
import { cn } from "../../../utils/core";
import type { FormRules, FormInstance } from "../types";
import type { ComponentSize } from "../../../types";
import { useFormValidate } from "../../../composables/use-form-validate";
import { YD_FORM_KEY } from "../../../constants/injection-keys";

defineOptions({
  name: "YdForm",
});

interface Props {
  modelValue?: Record<string, unknown>;
  rules?: FormRules;
  layout?: "horizontal" | "vertical" | "inline";
  labelWidth?: string;
  labelPosition?: "left" | "right" | "top";
  labelAlign?: "left" | "center" | "right";
  labelColon?: boolean;
  disabled?: boolean;
  size?: ComponentSize;
  scrollToFirstError?: boolean;
  /** 表单项之间的间距（覆盖默认 gap） */
  gap?: string | number;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => ({}),
  rules: () => ({}),
  layout: "vertical",
  labelWidth: "100px",
  labelPosition: "top",
  labelAlign: "right",
  labelColon: false,
  disabled: false,
  size: "medium",
  scrollToFirstError: false,
  gap: undefined,
});

interface Emits {
  (e: "submit", values: Record<string, unknown>): void;
  (e: "validate", result: { valid: boolean; errors: unknown[] }): void;
}

const emit = defineEmits<Emits>();

const formRef = ref<HTMLFormElement>();

const formClasses = computed(() =>
  cn(
    "yd-form",
    `yd-form--${props.layout}`,
    `yd-form--label-${props.labelPosition}`,
    `yd-form--size-${props.size}`,
    props.disabled && "yd-form--disabled",
  ),
);

const formStyle = computed(() => {
  if (props.gap === undefined) return {};
  const gapValue = typeof props.gap === "number" ? `${props.gap}px` : props.gap;
  return { gap: gapValue };
});

const {
  errors,
  validate,
  validateField,
  resetFields,
  clearValidate,
  registerItem,
  unregisterItem,
} = useFormValidate(toRef(props, "rules"), toRef(props, "modelValue"));

const formInstance: FormInstance = {
  validate,
  validateField,
  resetFields,
  clearValidate,
};

provide(YD_FORM_KEY, {
  layout: computed(() => props.layout),
  labelWidth: computed(() => props.labelWidth),
  labelPosition: computed(() => props.labelPosition),
  labelAlign: computed(() => props.labelAlign),
  labelColon: computed(() => props.labelColon),
  disabled: computed(() => props.disabled),
  size: computed(() => props.size),
  model: toRef(props, "modelValue"),
  rules: toRef(props, "rules"),
  errors,
  validateField,
  registerItem,
  unregisterItem,
});

async function handleSubmit() {
  if (props.disabled) return;
  try {
    const result = await validate();
    emit("validate", result);
    if (result.valid) {
      emit("submit", props.modelValue);
    } else if (props.scrollToFirstError && result.errors.length > 0) {
      await nextTick();
      const firstField = result.errors[0]?.field;
      if (!firstField) return;
      const el = formRef.value?.querySelector(`[data-prop="${firstField}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  } catch (err) {
    emit("validate", { valid: false, errors: [err] });
  }
}

defineExpose(formInstance);
</script>
