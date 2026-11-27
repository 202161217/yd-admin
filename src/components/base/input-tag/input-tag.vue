<template>
  <div :class="rootClasses" @click="focused ? undefined : inputRef?.focus()">
    <span v-for="tag in tags" :key="tag" :class="e('tag')">
      <slot name="tag" :tag="tag">{{ tag }}</slot>
      <button
        v-if="!isDisabled && !readonly"
        type="button"
        :class="e('tag-remove')"
        :aria-label="t('inputTag.remove')"
        @click.stop="removeTag(tag)"
      >
        ×
      </button>
    </span>
    <input
      :ref="setInputRef"
      :id="formItemContext?.inputId"
      v-bind="formItemContext?.errorAriaAttrs?.value"
      :class="e('input')"
      :value="inputValue"
      :placeholder="inputPlaceholder"
      :disabled="isDisabled"
      :readonly="readonly"
      @input="onInput"
      @keydown="onKeydown"
      @compositionstart="isComposing = true"
      @compositionend="isComposing = false"
      @focus="focused = true"
      @blur="onBlur"
    />
    <span
      v-if="clearable && !isDisabled && !readonly && tags.length > 0"
      :class="e('clear')"
      role="button"
      tabindex="0"
      :aria-label="t('inputTag.clear')"
      @click.stop="clearAll"
      @keydown.enter.prevent.stop="clearAll"
      @keydown.space.prevent.stop="clearAll"
    >
      <YdIcon name="close" :size="14" />
    </span>
  </div>
</template>

<script setup lang="ts">
import "./input-tag.css";
import { computed, inject, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales/index.js";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import YdIcon from "../icon/icon.vue";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import type { InputTagEmits, InputTagProps } from "./types";

defineOptions({
  name: "YdInputTag",
});

interface Props extends InputTagProps {}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  placeholder: "",
  maxTags: undefined,
  allowDuplicates: false,
  clearable: false,
  disabled: false,
  readonly: false,
  beforeAdd: undefined,
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const modelValue = computed<string[]>(() => props.modelValue ?? []);

const emit = defineEmits<InputTagEmits>();

const { b, e, m } = useNamespace("yd-input-tag");

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
/** `<YdForm disabled>` 的全局禁用；同族控件都走这条链，本组件原先漏了 */
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);

const inputRef = ref<HTMLInputElement | null>(null);
function setInputRef(el: unknown) {
  inputRef.value = el as HTMLInputElement | null;
}

/** 内部真源：本地先变更，外部 modelValue 同步进来 */
const tags = ref<string[]>([...modelValue.value]);
watch(
  () => modelValue.value,
  (v) => {
    if (JSON.stringify(v) !== JSON.stringify(tags.value)) tags.value = [...v];
  },
);

const inputValue = ref("");
const isComposing = ref(false);
const focused = ref(false);

const rootClasses = computed(() =>
  cn(
    b(),
    m(String(props.size ?? "medium")),
    focused.value && m("focused"),
    isDisabled.value && m("disabled"),
  ),
);

/**
 * 上限只在「有限正数」时生效。
 * ⚠️ 旧判据 `maxTags !== undefined && length >= maxTags` 里，`null !== undefined` 为 **true**，
 * 而 `length >= null` 即 `length >= 0` **恒真** —— 显式传 `null`（接口未就绪时的常态）
 * 会让每次 `commit()` 在第一行就 return：**打回车毫无反应，也没有任何提示**。
 * 负数同理；`NaN` / `Infinity` 反而"碰巧不限制"，仍统一按"未设置"处理。
 */
const safeMaxTags = computed(() => {
  const v = props.maxTags;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : undefined;
});

const inputPlaceholder = computed(() => (tags.value.length === 0 ? props.placeholder : ""));

function commit(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return;
  const limit = safeMaxTags.value;
  if (limit !== undefined && tags.value.length >= limit) return;
  if (!props.allowDuplicates && tags.value.includes(trimmed)) return;
  const add = () => {
    tags.value = [...tags.value, trimmed];
    emit("update:modelValue", tags.value);
    emit("change", tags.value);
    emit("add", trimmed);
    inputValue.value = "";
  };
  const result = props.beforeAdd?.(trimmed);
  if (result instanceof Promise) {
    void result.then((ok) => {
      if (ok !== false) add();
    });
  } else if (result !== false) {
    add();
  }
}

function onInput(e: Event) {
  const value = (e.target as HTMLInputElement).value;
  inputValue.value = value;
  // 逗号/分号分隔即时成标签（IME 组合期间不处理）
  if (!isComposing.value && /[,，;；]/.test(value)) {
    const parts = value.split(/[,，;；]/);
    for (const part of parts) commit(part);
    return;
  }
}

function onKeydown(e: KeyboardEvent) {
  if (isDisabled.value || props.readonly) return;
  // 与 select / cascader / mention 等站点同一口径：`isComposing`（事件自带）+ 本地
  // ref（覆盖 compositionstart 已触发但事件未置位的浏览器）+ `keyCode === 229`
  // （旧版 IME 兜底）。此前只看本地 ref，个别浏览器在组合期间 Enter 仍然成标签。
  if (e.isComposing || e.keyCode === 229 || isComposing.value) return;
  if (e.key === "Enter") {
    e.preventDefault();
    commit(inputValue.value);
  } else if (e.key === "Backspace" && !inputValue.value && tags.value.length > 0) {
    e.preventDefault();
    removeTag(tags.value[tags.value.length - 1]!);
  }
}

function onBlur() {
  focused.value = false;
  commit(inputValue.value);
}

function removeTag(tag: string) {
  const next = tags.value.filter((v) => v !== tag);
  tags.value = next;
  emit("update:modelValue", next);
  emit("change", next);
  emit("remove", tag);
}

function clearAll() {
  tags.value = [];
  emit("update:modelValue", []);
  emit("change", []);
  emit("clear");
}
</script>
