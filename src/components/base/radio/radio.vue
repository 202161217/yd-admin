<template>
  <label :class="wrapperClasses">
    <input
      type="radio"
      :class="e('input')"
      :checked="checked"
      :disabled="disabled"
      :value="realValue"
      :name="name"
      @change="handleChange"
    />
    <span :class="e('dot')">
      <span :class="e('inner')" />
    </span>
    <span v-if="$slots.default || label" :class="e('label')">
      <slot>{{ label }}</slot>
    </span>
  </label>
</template>

<script setup lang="ts">
import "./radio.css";
import { computed, inject } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
const { e } = useNamespace("yd-radio");

defineOptions({
  name: "YdRadio",
});

interface Props {
  modelValue?: string | number | boolean;
  value?: string | number | boolean;
  label?: string;
  disabled?: boolean;
  name?: string;
  size?: ComponentSize;
  bordered?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  value: undefined,
  label: "",
  disabled: false,
  name: "yd-radio",
  size: undefined,
  bordered: false,
});

interface Emits {
  (e: "update:modelValue", value: string | number | boolean): void;
  (e: "change", value: string | number | boolean): void;
}

const emit = defineEmits<Emits>();

interface RadioGroupContext {
  currentValue: string | number | boolean;
  name: string;
  size: ReturnType<typeof computed>;
  disabled: boolean;
  type?: string;
  buttonStyle?: string;
  change: (value: string | number | boolean) => void;
}

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const group = inject<RadioGroupContext | null>("YdRadioGroup", null);
const isGroup = computed(() => !!group);

const { size: configSize } = useConfig();
const resolvedSize = computed(
  () => props.size ?? group?.size ?? formContext?.size?.value ?? configSize.value,
);

const realValue = computed(() => props.value ?? props.label);

const checked = computed(() => {
  if (isGroup.value && group) {
    return group.currentValue === realValue.value;
  }
  return props.modelValue === realValue.value;
});

const isButtonMode = computed(() => group?.type === "button");

const wrapperClasses = computed(() =>
  cn(
    "yd-radio-wrapper",
    `yd-radio-wrapper--${resolvedSize.value}`,
    props.disabled && "yd-radio-wrapper--disabled",
    props.bordered && "yd-radio-wrapper--border",
    checked.value && "yd-radio-wrapper--checked",
    isButtonMode.value && "yd-radio-wrapper--button",
  ),
);

function handleChange() {
  if (props.disabled) return;
  if (isGroup.value && group) {
    group.change(realValue.value);
  } else {
    emit("update:modelValue", realValue.value);
    emit("change", realValue.value);
  }
}
</script>
