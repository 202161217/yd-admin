<template>
  <div
    v-if="hasContent"
    :id="panelId"
    :class="e('content')"
    role="tabpanel"
    :aria-labelledby="activeTabId"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
import { computed, useSlots } from "vue";
import { useNamespace } from "../../../composables/use-namespace";

defineOptions({ name: "YdTabContent" });

interface Props {
  noContent?: boolean;
  /** 当前激活 tab 元素的 id（panel 通过 aria-labelledby 指向它） */
  activeTabId?: string;
  /** 本 panel 的 id（tab 通过 aria-controls 指向它） */
  panelId?: string;
}

const props = withDefaults(defineProps<Props>(), {
  noContent: false,
  activeTabId: undefined,
  panelId: undefined,
});

const { e } = useNamespace("yd-tabs");
const slots = useSlots();

/** 有显式 slot 内容且 not noContent 时才渲染 content 区域 */
const hasContent = computed(() => !props.noContent && !!slots.default);
</script>
