<template>
  <div ref="triggerRef" :class="b()">
    <YdInput
      v-model="inputValue"
      :placeholder="placeholder || t('autoComplete.placeholder')"
      :disabled="disabled"
      :size="size"
      role="combobox"
      :aria-expanded="listboxOpen"
      aria-haspopup="listbox"
      aria-autocomplete="list"
      :aria-controls="listboxOpen ? listboxId : undefined"
      :aria-label="resolvedAriaLabel"
      :aria-activedescendant="activeDescendantId"
      @input="handleInput"
      @focus="handleFocus"
      @keydown="handleKeydown"
    />
    <Teleport to="body">
      <div
        v-if="listboxOpen"
        ref="dropdownRef"
        :id="listboxId"
        :class="e('dropdown')"
        :style="dropdownStyle"
        role="listbox"
        :aria-label="resolvedAriaLabel"
      >
        <div
          v-for="(option, index) in filteredOptions"
          :id="optionDomId(index)"
          :key="option.value"
          :class="[e('option'), { [e('option--active')]: index === activeIndex }]"
          role="option"
          :aria-selected="index === activeIndex"
          @click="selectOption(option)"
          @mouseenter="activeIndex = index"
        >
          {{ option.label }}
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./auto-complete.css";
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";
import type { ComponentSize } from "../../../types";
import YdInput from "../input/input.vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useDropdown } from "../../../composables/use-dropdown";
import { useDropdownPosition } from "../../../composables/use-dropdown-position";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { Z_INDEX } from "../../../styles/tokens";
const { b, e } = useNamespace("yd-auto-complete");
defineOptions({ name: "YdAutoComplete" });
interface Option {
  label: string;
  value: string | number;
}
interface Props {
  modelValue?: string;
  options?: Option[];
  placeholder?: string;
  disabled?: boolean;
  size?: ComponentSize;
}
const { t } = useI18nSafe();

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  options: () => [],
  placeholder: "",
  disabled: false,
  size: "medium",
});
interface Emits {
  (e: "update:modelValue", value: string): void;
  (e: "select", option: Option): void;
}
const emit = defineEmits<Emits>();
const inputValue = ref(props.modelValue);
const activeIndex = ref(0);
const triggerRef = ref<HTMLElement>();
const dropdownRef = ref<HTMLElement>();
const isComposing = ref(false);

// Use useDropdown composable for consistent click-outside behavior
const dropdown = useDropdown({
  targetRef: triggerRef,
  menuRef: dropdownRef,
  disabled: computed(() => props.disabled),
});
const visible = dropdown.visible;

const { style: dropdownStyle, updatePosition } = useDropdownPosition({
  targetRef: triggerRef,
  visibleRef: visible,
  offset: 4,
  zIndex: Z_INDEX.OVERLAY,
});

watch(visible, (v) => {
  if (v) updatePosition();
});

watch(
  () => props.modelValue,
  (v) => {
    inputValue.value = v;
  },
);

const filteredOptions = computed(() => {
  if (!inputValue.value) return props.options;
  return props.options.filter((o) =>
    o.label.toLowerCase().includes(inputValue.value.toLowerCase()),
  );
});

// 选项过滤结果变化后重置高亮，避免 activeIndex 越界
watch(filteredOptions, () => {
  activeIndex.value = 0;
});

/**
 * combobox / listbox / option 的 DOM id。
 *
 * `aria-activedescendant` 是键盘高亮**唯一**的可播报通道 —— 高亮只改 CSS 类、
 * 不移焦点。用 `useId()` 保证同页多个实例不撞 id（组件没有可复用的输入 id）。
 */
const a11yUid = useId();
const listboxId = computed(() => `yd-auto-complete-listbox-${a11yUid}`);
function optionDomId(index: number): string {
  return `yd-auto-complete-${a11yUid}-opt-${index}`;
}

/** 列表真正可见的条件（模板与 aria 属性必须同源，否则会出现指向不存在 id 的引用） */
const listboxOpen = computed(() => visible.value && filteredOptions.value.length > 0);

const resolvedAriaLabel = computed(() => props.placeholder || t("autoComplete.placeholder"));

const activeDescendantId = computed<string | undefined>(() => {
  if (!listboxOpen.value) return undefined;
  return filteredOptions.value[activeIndex.value] ? optionDomId(activeIndex.value) : undefined;
});
function handleInput(value: string | number) {
  // IME 组合输入（中文/日文输入法选词）期间不触发下拉过滤
  if (isComposing.value) {
    emit("update:modelValue", String(value));
    return;
  }
  dropdown.open();
  activeIndex.value = 0;
  emit("update:modelValue", String(value));
}
function handleFocus() {
  dropdown.open();
}
function selectOption(option: Option) {
  inputValue.value = option.label;
  dropdown.close();
  emit("update:modelValue", option.label);
  emit("select", option);
}
function handleKeydown(e: KeyboardEvent) {
  // IME 组合输入（中文/日文输入法选词）期间不触发选项处理
  if (e.isComposing || isComposing.value) return;
  if (!visible.value || !filteredOptions.value.length) return;
  const maxIndex = filteredOptions.value.length - 1;
  switch (e.key) {
    case "ArrowDown":
      e.preventDefault();
      activeIndex.value = activeIndex.value < maxIndex ? activeIndex.value + 1 : 0;
      break;
    case "ArrowUp":
      e.preventDefault();
      activeIndex.value = activeIndex.value > 0 ? activeIndex.value - 1 : maxIndex;
      break;
    case "Enter": {
      // 阻止原生表单提交，避免误触发冒泡提交
      e.preventDefault();
      const opt = filteredOptions.value[activeIndex.value];
      if (opt) {
        selectOption(opt);
      }
      break;
    }
    case "Escape":
      dropdown.close();
      break;
  }
}

// 监听原生 composition 事件：组合输入期间 v-model 正常同步，
// 但下拉的打开/过滤/选择全部暂停。
function handleCompositionStart() {
  isComposing.value = true;
}
function handleCompositionEnd() {
  isComposing.value = false;
}
onMounted(() => {
  const input = triggerRef.value?.querySelector("input");
  input?.addEventListener("compositionstart", handleCompositionStart);
  input?.addEventListener("compositionend", handleCompositionEnd);
});
onBeforeUnmount(() => {
  const input = triggerRef.value?.querySelector("input");
  input?.removeEventListener("compositionstart", handleCompositionStart);
  input?.removeEventListener("compositionend", handleCompositionEnd);
});

defineExpose({
  focus: () => {
    const input = triggerRef.value?.querySelector("input");
    input?.focus();
  },
  blur: () => {
    dropdown.close();
  },
});
</script>
