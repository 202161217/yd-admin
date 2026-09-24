<template>
  <div v-if="hasContent" :class="e('content')" role="tabpanel">
    <slot />
  </div>
</template>

<script setup lang="ts">
import { computed, useSlots } from "vue";
import { useNamespace } from "../../../composables/use-namespace";

defineOptions({ name: "YdTabContent" });

interface Props {
  noContent?: boolean;
}

const props = withDefaults(defineProps<Props>(), { noContent: false });

const { e } = useNamespace("yd-tabs");
const slots = useSlots();

/** 有显式 slot 内容且 not noContent 时才渲染 content 区域 */
const hasContent = computed(() => !props.noContent && !!slots.default);
</script>
