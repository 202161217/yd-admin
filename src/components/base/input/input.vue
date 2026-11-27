<template>
  <div :class="wrapperClasses">
    <div v-if="$slots.prefix || prefixIcon" :class="e('prefix')">
      <slot name="prefix">
        <component :is="prefixIcon" />
      </slot>
    </div>

    <input
      ref="inputRef"
      v-bind="mergedAttrs"
      :class="inputClasses"
      :type="computedType"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="isDisabled"
      :readonly="readonly"
      :maxlength="maxlength"
      :autocomplete="autocomplete"
      @input="handleInput"
      @change="handleChange"
      @focus="handleFocus"
      @blur="handleBlur"
      @keydown="handleKeydown"
      @animationstart="handleAutofill"
    />

    <span
      v-if="clearable && modelValue && !isDisabled"
      :class="e('clear')"
      role="button"
      tabindex="0"
      :aria-label="t('input.clear')"
      @click="handleClear"
      @keydown.enter.prevent="handleClear"
      @keydown.space.prevent="handleClear"
    >
      <YdIcon name="close" :size="14" />
    </span>

    <span
      v-if="type === 'password' && showPasswordToggle && !isDisabled"
      :class="e('password-toggle')"
      role="button"
      tabindex="0"
      :aria-label="passwordVisible ? t('input.hidePassword') : t('input.showPassword')"
      @click="togglePasswordVisibility"
      @keydown.enter="togglePasswordVisibility"
      @keydown.space.prevent="togglePasswordVisibility"
    >
      <YdIcon :name="passwordVisible ? 'eye' : 'eye-off'" :size="14" />
    </span>

    <div v-if="$slots.suffix || suffixIcon" :class="e('suffix')">
      <slot name="suffix">
        <component :is="suffixIcon" />
      </slot>
    </div>

    <span v-if="showWordLimit && maxlength" :class="e('word-limit')">
      {{ String(modelValue).length }}/{{ maxlength }}
    </span>

    <div v-if="error || hint" :class="[e('message'), { [e('message--error')]: error }]">
      {{ error || hint }}
    </div>
  </div>
</template>

<script setup lang="ts">
import "./input.css";
/**
 * @component YdInput
 * @description 输入框组件，支持多种样式变体、前缀/后缀图标、可清除和字数统计功能。
 * 使用 useFormField 统一管理表单字段的样式、尺寸和状态。
 *
 * @features
 * - 5 种输入类型：text / password / number / email / tel / url
 * - 4 种变体样式：outlined（边框）/ bordered（边框）/ filled（填充）/ underlined（下划线）
 * - 前缀/后缀图标和插槽
 * - 可清除（clearable）功能，清除后自动聚焦
 * - 密码切换（showPasswordToggle）按钮
 * - 字数统计（showWordLimit + maxlength）
 * - disabled / readonly 状态
 * - error / hint 状态提示
 * - 透传原生属性和事件（通过 inheritAttrs: false + v-bind="$attrs"）
 * - 暴露 focus() / blur() / select() 方法
 *
 * @usage
 * ```vue
 * <YdInput v-model="text" placeholder="请输入" />
 * <YdInput v-model="search" clearable prefix-icon="search" />
 * <YdInput v-model="pwd" type="password" show-password-toggle />
 * <YdInput v-model="email" error="邮箱格式不正确" />
 * <YdInput v-model="bio" maxlength="200" show-word-limit />
 * ```
 */
import { computed, inject, ref, useAttrs } from "vue";
import YdIcon from "../../base/icon/icon.vue";
import type { BaseComponentProps } from "../../../types";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import { useNamespace } from "../../../composables/use-namespace";
import { useFormField } from "../../../composables/use-form-field";
import { useConfig } from "../../../composables/use-config";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import { t } from "../../../locales";
const ns = useNamespace("yd-input");
const { e } = ns;

defineOptions({
  name: "YdInput",
  inheritAttrs: false,
});

/**
 * YdInput Props
 * @description 输入框组件的全部可配置属性
 */
interface Props extends BaseComponentProps {
  modelValue?: string | number;
  placeholder?: string;
  readonly?: boolean;
  clearable?: boolean;
  size?: BaseComponentProps["size"];
  variant?: "outlined" | "default" | "bordered" | "filled" | "underlined";
  type?: "text" | "password" | "number" | "email" | "tel" | "url";
  prefixIcon?: object;
  suffixIcon?: object;
  maxlength?: number | string;
  showWordLimit?: boolean;
  autocomplete?: string;
  /** 显示密码切换按钮（仅 type="password" 时生效） */
  showPasswordToggle?: boolean;
  /** 错误提示文本 */
  error?: string;
  /** 辅助提示文本 */
  hint?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  placeholder: "",
  disabled: false,
  readonly: false,
  clearable: false,
  size: undefined,
  variant: "outlined",
  type: "text",
  prefixIcon: undefined,
  suffixIcon: undefined,
  maxlength: undefined,
  showWordLimit: false,
  showPasswordToggle: false,
  error: "",
  hint: "",
});

/**
 * YdInput Emits
 * @description 输入框组件发出的事件
 */
interface Emits {
  /** v-model 更新事件 */
  (e: "update:modelValue", value: string | number): void;
  /** 输入事件，每次值变化时触发 */
  (e: "input", value: string | number): void;
  /** 失焦时触发，值为上次输入后的结果 */
  (e: "change", value: string | number): void;
  /** 获得焦点 */
  (e: "focus", event: FocusEvent): void;
  /** 失去焦点 */
  (e: "blur", event: FocusEvent): void;
  /** 点击清除按钮 */
  (e: "clear"): void;
  /** 键盘按下事件 */
  (e: "keydown", event: KeyboardEvent): void;
}

const emit = defineEmits<Emits>();

const inputRef = ref<HTMLInputElement>();
const passwordVisible = ref(false);

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const attrs = useAttrs();

// —— 自动绑定 FormItem 的 inputId / 错误态 aria ——
// 如果 $attrs 没有对应属性但 FormItem 提供了，自动透传到控件本身
// （aria-invalid / aria-describedby 必须在控件上读屏才会播报错误态）
const mergedAttrs = computed(() => {
  if (!formItemContext) return attrs;
  const injected: Record<string, unknown> = {};
  if (attrs.id === undefined) injected.id = formItemContext.inputId;
  Object.assign(injected, formItemContext.errorAriaAttrs?.value ?? {});
  return { ...attrs, ...injected };
});

const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

/**
 * 密码类型切换：showPasswordToggle 时根据 passwordVisible 切换 type
 */
const computedType = computed(() => {
  if (props.type === "password" && props.showPasswordToggle) {
    return passwordVisible.value ? "text" : "password";
  }
  if (props.type === "password" && props.readonly) return "text";
  return props.type;
});

const {
  wrapperClasses,
  elementClasses: inputClasses,
  isDisabled,
} = useFormField({
  ns,
  size: resolvedSize,
  variant: computed(() => props.variant ?? "outlined"),
  disabled: computed(() => props.disabled),
  formDisabled: formContext?.disabled ? computed(() => formContext.disabled.value) : undefined,
});

/**
 * 处理 input 事件 - 实时同步值到 v-model
 * @param event - 原生 input 事件
 */
function handleInput(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  emit("update:modelValue", value);
  emit("input", value);
}

/**
 * 处理 change 事件 - 失焦时提交最终值，同时同步浏览器自动填充的值
 * @param event - 原生 change 事件
 */
function handleChange(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  if (value !== props.modelValue) {
    emit("update:modelValue", value);
  }
  emit("change", value);
}

/**
 * 处理浏览器自动填充（-webkit-autofill）
 * 通过 CSS animationstart 检测 autofill，强制同步 DOM 值到响应式变量
 */
function handleAutofill(event: AnimationEvent) {
  if (event.animationName === "yd-autofill-detected") {
    const input = event.target as HTMLInputElement;
    const value = input.value;
    if (value && value !== props.modelValue) {
      emit("update:modelValue", value);
      emit("input", value);
    }
  }
}

/**
 * 处理 focus 事件
 * @param event - 原生 FocusEvent
 */
function handleFocus(event: FocusEvent) {
  emit("focus", event);
}

/**
 * 处理 blur 事件
 * @param event - 原生 FocusEvent
 */
function handleBlur(event: FocusEvent) {
  emit("blur", event);
}

/**
 * 处理清除操作
 * 清空值后自动聚焦到输入框，根据输入类型返回对应的零值
 */
function handleClear() {
  emit("update:modelValue", props.type === "number" ? 0 : "");
  emit("clear");
  inputRef.value?.focus();
}

/**
 * 处理键盘事件
 * @param event - 原生 KeyboardEvent
 */
function handleKeydown(event: KeyboardEvent) {
  emit("keydown", event);
}

/**
 * 切换密码可见性
 */
function togglePasswordVisibility() {
  passwordVisible.value = !passwordVisible.value;
}

defineExpose({
  /** 使输入框获得焦点 */
  focus: () => {
    inputRef.value?.focus();
  },
  /** 使输入框失去焦点 */
  blur: () => {
    inputRef.value?.blur();
  },
  /** 选中输入框中的文本 */
  select: () => {
    inputRef.value?.select();
  },
});
</script>
