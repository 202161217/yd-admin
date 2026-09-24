<template>
  <div :class="wrapperClasses" role="radiogroup" :aria-label="ariaLabel || undefined">
    <template v-if="type === 'button'">
      <label v-for="option in options" :key="String(option.value)" :class="buttonClasses(option)">
        <input
          type="radio"
          class="yd-radio-group__button-input"
          :checked="modelValue === option.value"
          :disabled="option.disabled || disabled"
          :value="option.value"
          :name="name"
          @change="handleOptionChange(option.value)"
        />
        <span class="yd-radio-group__button-label">{{ option.label }}</span>
      </label>
    </template>
    <template v-else>
      <YdRadio
        v-for="option in options"
        :key="String(option.value)"
        :model-value="modelValue"
        :value="option.value"
        :label="option.label"
        :disabled="option.disabled || disabled"
        :name="name"
        :size="size"
        :bordered="option.bordered || bordered"
        @change="(val: string | number | boolean) => handleOptionChange(val)"
      />
    </template>
    <slot />
  </div>
</template>

<script setup lang="ts">
import "./radio-group.css";
import { computed, inject, provide, reactive } from "vue";
import { cn } from "../../../utils";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
import YdRadio from "../radio/radio.vue";

defineOptions({ name: "YdRadioGroup" });

const { e } = useNamespace("yd-radio-group");

interface RadioOption {
  label: string;
  value: string | number | boolean;
  disabled?: boolean;
  bordered?: boolean;
}

interface Props {
  modelValue?: string | number | boolean;
  options?: RadioOption[];
  disabled?: boolean;
  name?: string;
  size?: ComponentSize;
  type?: "default" | "button";
  buttonStyle?: "default" | "solid";
  vertical?: boolean;
  bordered?: boolean;
  block?: boolean;
  ariaLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  options: () => [],
  disabled: false,
  name: "yd-radio-group",
  size: undefined,
  type: "default",
  buttonStyle: "default",
  vertical: false,
  bordered: false,
  block: false,
});

interface Emits {
  (e: "update:modelValue", value: string | number | boolean): void;
  (e: "change", value: string | number | boolean): void;
}

const emit = defineEmits<Emits>();

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const currentValue = computed(() => props.modelValue);

provide(
  "YdRadioGroup",
  reactive({
    currentValue,
    name: computed(() => props.name),
    size: resolvedSize,
    disabled: computed(() => props.disabled),
    type: computed(() => props.type),
    buttonStyle: computed(() => props.buttonStyle),
    change: handleOptionChange,
  }),
);

const wrapperClasses = computed(() =>
  cn(
    e("root"),
    props.vertical && "yd-radio-group--vertical",
    props.type === "button" && "yd-radio-group--button",
    props.type === "button" && `yd-radio-group--button-${props.buttonStyle}`,
    props.type === "button" && props.block && "yd-radio-group--block",
  ),
);

function buttonClasses(option: RadioOption) {
  return cn(
    "yd-radio-group__button",
    props.modelValue === option.value && "yd-radio-group__button--checked",
    (option.disabled || props.disabled) && "yd-radio-group__button--disabled",
    `yd-radio-group__button--${props.buttonStyle}`,
  );
}

function handleOptionChange(value: string | number | boolean) {
  emit("update:modelValue", value);
  emit("change", value);
}
</script>
