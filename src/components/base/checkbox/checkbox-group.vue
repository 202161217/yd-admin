<template>
  <div :class="cn('yd-checkbox-group')" role="group" :aria-label="ariaLabel || undefined">
    <YdCheckbox
      v-for="option in options"
      :key="String(option.value)"
      :model-value="isChecked(option.value)"
      :label="option.label"
      :value="option.value"
      :size="resolvedSize"
      :disabled="option.disabled || isDisabled"
      @change="(val: boolean) => handleOptionChange(option.value, val)"
    />
    <slot />
  </div>
</template>

<script setup lang="ts">
import "./checkbox-group.css";
import { computed, inject } from "vue";
import { cn } from "../../../utils/core";
import { YdCheckbox } from "../checkbox";
import { useConfig } from "../../../composables/use-config";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY } from "../../../constants/injection-keys";

defineOptions({ name: "YdCheckboxGroup" });

interface CheckboxOption {
  label: string;
  value: string | number | boolean;
  disabled?: boolean;
}

interface Props {
  modelValue?: (string | number | boolean)[];
  options?: CheckboxOption[];
  disabled?: boolean;
  ariaLabel?: string;
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  options: () => [],
  disabled: false,
  size: undefined,
});

interface Emits {
  (e: "update:modelValue", value: (string | number | boolean)[]): void;
  (e: "change", value: (string | number | boolean)[]): void;
}

const emit = defineEmits<Emits>();

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const modelValueSet = computed(() => new Set(props.modelValue));

function isChecked(value: string | number | boolean): boolean {
  return modelValueSet.value.has(value);
}

function handleOptionChange(value: string | number | boolean, checked: boolean) {
  const newValue = checked
    ? [...props.modelValue, value]
    : props.modelValue.filter((v) => v !== value);
  emit("update:modelValue", newValue);
  emit("change", newValue);
}
</script>
