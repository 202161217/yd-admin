<template>
  <div :class="classes">
    <!-- Label -->
    <div v-if="label" :class="ns.e('label')">{{ label }}</div>

    <!-- Suggestions list -->
    <div :class="ns.e('list')" role="group" :aria-label="label || undefined">
      <button
        type="button"
        v-for="(suggestion, index) in props.suggestions"
        :key="index"
        :class="ns.e('item')"
        :disabled="disabled"
        @click="handleClick(suggestion)"
      >
        <YdIcon
          v-if="suggestion.icon"
          :name="suggestion.icon"
          :size="16"
          aria-hidden="true"
          :class="ns.e('item-icon')"
        />
        <span :class="ns.e('item-text')">{{ suggestion.text }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./suggestion.css";
import { computed, inject } from "vue";
import { cn } from "../../../utils/core";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
import YdIcon from "../icon/icon.vue";

defineOptions({
  name: "YdSuggestion",
});

export interface SuggestionItem {
  /** 选项文本 */
  text: string;
  /** 选项值 */
  value: string;
  /** 图标名称 */
  icon?: string;
}

interface Props {
  /** 选项列表 */
  suggestions?: SuggestionItem[];
  /** 标签 */
  label?: string;
  /** 是否禁用 */
  disabled?: boolean;
  /** 尺寸 */
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  suggestions: () => [],
  label: "",
  disabled: false,
  // 默认走 formContext / 全局配置链；写死 "medium" 会让 configSize 永远不生效
  size: undefined,
});

const emit = defineEmits<{
  (e: "select", item: SuggestionItem): void;
}>();

const ns = useNamespace("yd-suggestion");
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const classes = computed(() => cn("yd-suggestion", `yd-suggestion--${resolvedSize.value}`));

function handleClick(item: SuggestionItem) {
  if (!props.disabled) {
    emit("select", item);
  }
}
</script>
