<template>
  <div :class="rootClasses" :data-active="dropdownVisible">
    <input
      :ref="setInputRef"
      :class="e('input')"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      role="combobox"
      :aria-expanded="dropdownVisible"
      aria-haspopup="listbox"
      :aria-controls="dropdownVisible ? listboxId : undefined"
      :aria-label="placeholder || t('mention.suggestions')"
      :aria-activedescendant="activeDescendantId"
      @input="onInput"
      @keydown="onKeydown"
    />
    <div
      v-if="dropdownVisible"
      :id="listboxId"
      :class="e('dropdown')"
      role="listbox"
      :aria-label="placeholder || t('mention.suggestions')"
    >
      <div
        v-for="(opt, index) in filtered"
        :id="optionDomId(index)"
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
import { computed, ref, useId, watch } from "vue";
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

/**
 * combobox / listbox / option 的 DOM id。
 *
 * 键盘高亮只改 CSS 类、不移焦点，`aria-activedescendant` 是读屏知道「当前项」
 * 的唯一通道。输入框没有可复用的 id（Mention 不走 FormItem 的 inputId 注入），
 * 故用 `useId()` 保证同页多实例不撞。
 */
const a11yUid = useId();
const listboxId = computed(() => `yd-mention-listbox-${a11yUid}`);
function optionDomId(index: number): string {
  return `yd-mention-${a11yUid}-opt-${index}`;
}

/**
 * 当前高亮项 id。
 *
 * ⚠️ 只在**下拉真正可见且列表非空**时给值：`filtered` 在无匹配时为空但下拉
 * 依然渲染「无匹配项」提示，此时任何 option id 都是悬空引用。disabled 项
 * 已在 `filtered` 里被过滤掉，不必再判。
 */
const activeDescendantId = computed<string | undefined>(() => {
  if (!dropdownVisible.value) return undefined;
  return filtered.value[highlightIndex.value] ? optionDomId(highlightIndex.value) : undefined;
});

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
  // 输入法组合期间的回车属于候选词确认，不能当选中指令
  if (e.isComposing || e.keyCode === 229) return;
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
