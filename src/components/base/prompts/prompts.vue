<template>
  <div :class="classes">
    <div v-if="label" :class="ns.e('label')">{{ label }}</div>

    <div
      :class="[ns.e('list'), ns.em('list', direction)]"
      role="list"
      :aria-label="label || t('prompts.itemsLabel')"
    >
      <button
        v-for="(item, index) in normalizedItems"
        :key="index"
        type="button"
        role="listitem"
        :class="ns.e('item')"
        :disabled="disabled"
        @click="handleSelect(item)"
      >
        <YdIcon
          v-if="item.icon"
          :name="item.icon"
          :size="16"
          aria-hidden="true"
          :class="ns.e('item-icon')"
        />
        <span :class="ns.e('item-body')">
          <span :class="ns.e('item-text')">{{ item.text }}</span>
          <span v-if="item.description" :class="ns.e('item-desc')">{{ item.description }}</span>
        </span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./prompts.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n";
import YdIcon from "../icon/icon.vue";
import type { PromptItem, PromptsProps } from "./types";

defineOptions({
  name: "YdPrompts",
});

const props = withDefaults(defineProps<PromptsProps>(), {
  items: () => [],
  label: "",
  disabled: false,
  direction: "wrap",
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const items = computed<PromptItem[]>(() => props.items ?? []);

const emit = defineEmits<{
  (e: "select", item: PromptItem): void;
}>();

const ns = useNamespace("yd-prompts");
const { t } = useI18nSafe();

const normalizedItems = computed<PromptItem[]>(() =>
  items.value.map((item) => ({ ...item, value: item.value ?? item.text })),
);

const classes = computed(() => cn("yd-prompts", `yd-prompts--${props.direction}`));

function handleSelect(item: PromptItem) {
  emit("select", item);
}
</script>
