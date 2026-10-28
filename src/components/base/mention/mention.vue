<template>
  <div :class="rootClasses" :data-active="dropdownVisible">
    <input
      :ref="setInputRef"
      :class="e('input')"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      @input="onInput"
      @keydown="onKeydown"
    />
    <div v-if="dropdownVisible" :class="e('dropdown')" role="listbox">
      <div
        v-for="(opt, index) in filtered"
        :key="opt.value"
        :ref="(el) => setOptionRef(index, el)"
        role="option"
        :aria-selected="index === highlightIndex"
        :class="[
          e('option'),
          {
            [em('option', 'highlighted')]: index === highlightIndex,
            [em('option', 'disabled')]: opt.disabled,
          },
        ]"
        @mousedown.prevent
        @click="select(opt)"
      >
        <slot name="option" :option="opt">{{ opt.label ?? opt.value }}</slot>
      </div>
      <div v-if="filtered.length === 0" :class="e('empty')">{{ t("mention.noMatch") }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./mention.css";
import { computed, ref, watch } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales/index.js";
import type { MentionEmits, MentionOption, MentionProps } from "./types";

defineOptions({
  name: "YdMention",
});

interface Props extends MentionProps {}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  prefix: "@",
  options: () => [],
  placeholder: "",
  disabled: false,
  filterOption: undefined,
});

const emit = defineEmits<MentionEmits>();

const { b, e, m, em } = useNamespace("yd-mention");

const inputRef = ref<HTMLInputElement | null>(null);
function setInputRef(el: unknown) {
  inputRef.value = el as HTMLInputElement | null;
}

/** 光标前最后一个前缀到光标之间的搜索词 */
const pattern = ref<string | null>("");
const dropdownVisible = computed(() => !props.disabled && pattern.value !== null);
const highlightIndex = ref(0);

/** 选项节点表：键盘导航时把高亮项滚回可视区（下拉是 overflow 容器，长列表会滚出视野） */
const optionRefs = new Map<number, HTMLElement>();

function setOptionRef(index: number, el: unknown) {
  const node = el as HTMLElement | null;
  if (node) optionRefs.set(index, node);
  else optionRefs.delete(index);
}

watch(
  highlightIndex,
  (index) => {
    optionRefs.get(index)?.scrollIntoView({ block: "nearest" });
  },
  { flush: "post" },
);

function computePattern(): string | null {
  const input = inputRef.value;
  if (!input) return null;
  const caret = input.selectionStart ?? 0;
  const text = input.value.slice(0, caret);
  const idx = text.lastIndexOf(props.prefix);
  if (idx === -1) return null;
  const fragment = text.slice(idx + props.prefix.length);
  // 含空白即视为片段结束
  if (/\s/.test(fragment)) return null;
  return fragment;
}

const filtered = computed(() => {
  const p = pattern.value;
  if (p === null) return [];
  const list = (props.options ?? []).filter((o) => !o.disabled);
  return props.filterOption
    ? list.filter((o) => props.filterOption!(p, o))
    : list.filter((o) => (o.label ?? o.value).toLowerCase().includes(p.toLowerCase()));
});

const rootClasses = computed(() => (props.disabled ? `${b()} ${m("disabled")}` : b()));

function onInput(e: Event) {
  const value = (e.target as HTMLInputElement).value;
  emit("update:modelValue", value);
  emit("change", value);
  const p = computePattern();
  pattern.value = p;
  highlightIndex.value = 0;
  if (p !== null) emit("search", p, props.prefix);
}

function onKeydown(e: KeyboardEvent) {
  if (!dropdownVisible.value || filtered.value.length === 0) return;
  switch (e.key) {
    case "ArrowDown":
      e.preventDefault();
      highlightIndex.value = (highlightIndex.value + 1) % filtered.value.length;
      break;
    case "ArrowUp":
      e.preventDefault();
      highlightIndex.value =
        (highlightIndex.value - 1 + filtered.value.length) % filtered.value.length;
      break;
    case "Enter":
    case "Tab":
      e.preventDefault();
      select(filtered.value[highlightIndex.value]!);
      break;
    case "Escape":
      pattern.value = null;
      break;
  }
}

function select(option: MentionOption) {
  const input = inputRef.value;
  if (!input) {
    return;
  }
  const caret = input.selectionStart ?? 0;
  const text = input.value;
  const idx = text.slice(0, caret).lastIndexOf(props.prefix);
  if (idx === -1) {
    return;
  }
  const next = `${text.slice(0, idx)}${props.prefix}${option.value} ${text.slice(caret)}`;
  emit("update:modelValue", next);
  emit("change", next);
  emit("select", option);
  pattern.value = null;
  input.value = next;
  const pos = idx + props.prefix.length + option.value.length + 1;
  input.setSelectionRange(pos, pos);
}
</script>
