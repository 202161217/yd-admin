<template>
  <div
    :class="cn('yd-checkbox-group')"
    role="group"
    :aria-label="formItemContext?.labelId ? undefined : ariaLabel || undefined"
    :aria-labelledby="formItemContext?.labelId"
    v-bind="formItemContext?.errorAriaAttrs?.value"
  >
    <YdCheckbox
      v-for="option in optionsSafe"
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
import { computed, inject, provide } from "vue";
import { cn } from "../../../utils/core";
import { YdCheckbox } from "../checkbox";
import { useConfig } from "../../../composables/use-config";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import {
  YD_FORM_KEY,
  YD_FORM_ITEM_KEY,
  CHECKBOX_GROUP_KEY,
} from "../../../constants/injection-keys";
import type { FormItemContext } from "../../../constants/injection-keys";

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
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
/** 子选项共享组的可访问名，不能各自去抢 FormItem 的 inputId（会重复） */
provide(CHECKBOX_GROUP_KEY, { inGroup: true });
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

// 消费者可能显式传 null（接口未就绪时是常态）：`withDefaults` 只兜 undefined。
// 读路径 `new Set(null)` 恰好不抛（规范把 null 当作「无迭代器」返回空集合），
// 但**点击路径**会：`[...null, value]` 与 `null.filter(...)` 都是 TypeError，
// 且发生在事件处理器里 —— Vue 只打一条 Unhandled error 警告，UI 静默不更新。
const modelValue = computed<(string | number | boolean)[]>(() => props.modelValue ?? []);
const modelValueSet = computed(() => new Set(modelValue.value));

/**
 * 归一后的选项列表。
 * `withDefaults` 只兜 `undefined`：数组项为 `null`（后端稀疏结果、`any` 化的
 * 接口层）时模板读 `option.value` / `option.label` 会抛 TypeError，整组挂载即崩。
 */
const optionsSafe = computed<CheckboxOption[]>(() => {
  const list = props.options ?? [];
  return list.some((opt) => !opt) ? list.filter(Boolean) : list;
});

function isChecked(value: string | number | boolean): boolean {
  return modelValueSet.value.has(value);
}

function handleOptionChange(value: string | number | boolean, checked: boolean) {
  const newValue = checked
    ? [...modelValue.value, value]
    : modelValue.value.filter((v) => v !== value);
  emit("update:modelValue", newValue);
  emit("change", newValue);
}
</script>
