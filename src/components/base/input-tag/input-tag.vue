<template>
  <div :class="rootClasses" @click="focused ? undefined : inputRef?.focus()">
    <span v-for="tag in tags" :key="tag" :class="e('tag')">
      <slot name="tag" :tag="tag">{{ tag }}</slot>
      <button
        v-if="!disabled && !readonly"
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
      :class="e('input')"
      :value="inputValue"
      :placeholder="inputPlaceholder"
      :disabled="disabled"
      :readonly="readonly"
      @input="onInput"
      @keydown="onKeydown"
      @compositionstart="isComposing = true"
      @compositionend="isComposing = false"
      @focus="focused = true"
      @blur="onBlur"
    />
    <YdIcon
      v-if="clearable && !disabled && !readonly && tags.length > 0"
      name="close"
      :size="14"
      :class="e('clear')"
      @click.stop="clearAll"
    />
  </div>
</template>

<script setup lang="ts">
import "./input-tag.css";
import { computed, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales/index.js";
import YdIcon from "../icon/icon.vue";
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

const emit = defineEmits<InputTagEmits>();

const { b, e, m } = useNamespace("yd-input-tag");

const inputRef = ref<HTMLInputElement | null>(null);
function setInputRef(el: unknown) {
  inputRef.value = el as HTMLInputElement | null;
}

/** 内部真源：本地先变更，外部 modelValue 同步进来 */
const tags = ref<string[]>([...props.modelValue]);
watch(
  () => props.modelValue,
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
    props.disabled && m("disabled"),
  ),
);

const inputPlaceholder = computed(() => (tags.value.length === 0 ? props.placeholder : ""));

function commit(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return;
  if (props.maxTags !== undefined && tags.value.length >= props.maxTags) return;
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
  if (props.disabled || props.readonly) return;
  if (e.key === "Enter" && !isComposing.value) {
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
