<template>
  <div
    :class="wrapperClasses"
    role="radiogroup"
    :aria-label="formItemContext?.labelId ? undefined : ariaLabel || undefined"
    :aria-labelledby="formItemContext?.labelId"
    v-bind="formItemContext?.errorAriaAttrs?.value"
  >
    <template v-if="type === 'button'">
      <label
        v-for="option in optionsSafe"
        :key="String(option.value)"
        :class="buttonClasses(option)"
      >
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
        v-for="option in optionsSafe"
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
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import type { ComponentSize } from "../../../types";
import type { RadioOption } from "./types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import type { FormItemContext } from "../../../constants/injection-keys";
import YdRadio from "../radio/radio.vue";

defineOptions({ name: "YdRadioGroup" });

const { e } = useNamespace("yd-radio-group");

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
  // 不设默认 name：两组 YdRadioGroup 同名会原生互斥（跨组清选）；
  // 需要表单语义 name 的调用方显式传
  name: undefined,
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
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const currentValue = computed(() => props.modelValue);

/**
 * 归一后的选项列表。
 * `withDefaults` 只兜 `undefined`：数组项为 `null`（后端稀疏结果、`any` 化的
 * 接口层）时模板读 `option.value` / `option.label` 会抛 TypeError，整组挂载即崩。
 */
const optionsSafe = computed<RadioOption[]>(() => {
  const list = props.options ?? [];
  return list.some((opt) => !opt) ? list.filter(Boolean) : list;
});

provide(
  "YdRadioGroup",
  reactive({
    currentValue,
    name: computed(() => props.name),
    size: resolvedSize,
    disabled: isDisabled,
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
    (option.disabled || isDisabled.value) && "yd-radio-group__button--disabled",
    `yd-radio-group__button--${props.buttonStyle}`,
  );
}

function handleOptionChange(value: string | number | boolean) {
  emit("update:modelValue", value);
  emit("change", value);
}
</script>
