<template>
  <label :class="wrapperClasses">
    <input
      :id="mergedId"
      type="checkbox"
      v-bind="formItemContext?.errorAriaAttrs?.value"
      :class="e('input')"
      :checked="modelValue"
      :disabled="isDisabled"
      :value="value"
      :aria-checked="indeterminate ? 'mixed' : undefined"
      @change="handleChange"
    />
    <span v-if="!hideBox" :class="boxClasses">
      <svg
        v-if="modelValue && !indeterminate && !hideIcon"
        :class="e('icon')"
        viewBox="0 0 16 16"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M3 8.5L6.5 12L13 4"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <span v-else-if="indeterminate && !hideIcon" :class="e('indeterminate')" />
    </span>
    <span v-if="$slots.default || label" :class="e('label')">
      <slot>{{ label }}</slot>
    </span>
  </label>
</template>

<script setup lang="ts">
import "./checkbox.css";
import { computed, inject } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
const { e } = useNamespace("yd-checkbox");

defineOptions({
  name: "YdCheckbox",
});

interface Props {
  modelValue?: boolean;
  label?: string;
  value?: string | number | boolean;
  disabled?: boolean;
  indeterminate?: boolean;
  size?: ComponentSize;
  /** 隐藏选中时的打勾图标 */
  hideIcon?: boolean;
  /** 隐藏方框，仅保留原生 checkbox 控件 */
  hideBox?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  label: "",
  value: undefined,
  disabled: false,
  indeterminate: false,
  size: undefined,
  hideIcon: false,
  hideBox: false,
});

interface Emits {
  (e: "update:modelValue", value: boolean): void;
  (e: "change", value: boolean): void;
}

const emit = defineEmits<Emits>();

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const mergedId = computed(() => formItemContext?.inputId);
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const wrapperClasses = computed(() =>
  cn(
    "yd-checkbox-wrapper",
    `yd-checkbox-wrapper--${resolvedSize.value}`,
    isDisabled.value && "yd-checkbox-wrapper--disabled",
  ),
);

const boxClasses = computed(() =>
  cn(
    e("box"),
    props.modelValue && e("box--checked"),
    props.indeterminate && e("box--indeterminate"),
  ),
);

function handleChange(event: Event) {
  const checked = (event.target as HTMLInputElement).checked;
  emit("update:modelValue", checked);
  emit("change", checked);
}
</script>
