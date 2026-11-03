<template>
  <button
    role="switch"
    :aria-checked="modelValue"
    :aria-label="ariaLabel || undefined"
    :class="switchClasses"
    :disabled="isDisabled"
    @click="toggle"
  >
    <span :class="e('thumb')" />
  </button>
</template>

<script setup lang="ts">
import "./switch.css";
import { computed, inject } from "vue";
import { cn } from "../../../utils/core";
import type { BaseComponentProps } from "../../../types";
import type { FormContext } from "../../form/types";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
const { e } = useNamespace("yd-switch");

defineOptions({
  name: "YdSwitch",
});

interface Props extends BaseComponentProps {
  modelValue?: boolean;
  size?: BaseComponentProps["size"];
  ariaLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  disabled: false,
  size: "medium",
});

interface Emits {
  (e: "update:modelValue", value: boolean): void;
  (e: "change", value: boolean): void;
}

const emit = defineEmits<Emits>();

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const switchClasses = computed(() =>
  cn(
    "yd-switch",
    `yd-switch--${resolvedSize.value}`,
    props.modelValue && "yd-switch--active",
    isDisabled.value && "yd-switch--disabled",
  ),
);

function toggle() {
  if (isDisabled.value) return;
  const newValue = !props.modelValue;
  emit("update:modelValue", newValue);
  emit("change", newValue);
}
</script>
