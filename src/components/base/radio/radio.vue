<template>
  <label :class="wrapperClasses">
    <input
      :id="mergedId"
      type="radio"
      v-bind="formItemContext?.errorAriaAttrs?.value"
      :class="e('input')"
      :checked="checked"
      :disabled="isDisabled"
      :value="realValue"
      :name="resolvedName"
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
import type { FormItemContext } from "../../../constants/injection-keys";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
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
  name: undefined,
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
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const group = inject<RadioGroupContext | null>("YdRadioGroup", null);
const isGroup = computed(() => !!group);
const isDisabled = computed(
  () => props.disabled || formContext?.disabled?.value || (group?.disabled ?? false),
);
/**
 * 组内实例不下发 `id`：一个 `YdRadioGroup` 会渲染多个 radio，而它们都会读到
 * 同一个 `formItemContext.inputId` —— 重复 id 让 FormItem 的 `<label for>` 只命中
 * 第一个（点字段标签会选中第一个选项），`getElementById` 也失去唯一性。
 * 单独使用时仍保留该 id，`label[for]` 的既有契约不变。
 */
const mergedId = computed(() => (isGroup.value ? undefined : formItemContext?.inputId));

const { size: configSize } = useConfig();
const resolvedSize = computed(
  () => props.size ?? group?.size ?? formContext?.size?.value ?? configSize.value,
);

const realValue = computed(() => props.value ?? props.label);

// 原生规范：同 name 的 radio 天然互斥。缺省 name 时**不写** name 属性，
// 页面上多个独立的 YdRadio 各自独立（此前默认 "yd-radio" 会让它们互相清选）；
// 分组互斥由 RadioGroup 显式下发 name 承担
const resolvedName = computed(() => props.name ?? group?.name ?? undefined);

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
    isDisabled.value && "yd-radio-wrapper--disabled",
    props.bordered && "yd-radio-wrapper--border",
    checked.value && "yd-radio-wrapper--checked",
    isButtonMode.value && "yd-radio-wrapper--button",
  ),
);

function handleChange() {
  if (isDisabled.value) return;
  if (isGroup.value && group) {
    group.change(realValue.value);
  } else {
    emit("update:modelValue", realValue.value);
    emit("change", realValue.value);
  }
}
</script>
