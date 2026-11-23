<template>
  <div :class="cn('yd-timeline', `yd-timeline--${_mode}`)">
    <div v-for="(item, index) in items" :key="index" :class="e('item')">
      <div :class="e('tail')" />
      <div :class="[e('dot'), `yd-timeline__dot--${item.color || color}`]">
        <slot :name="`dot-${index}`">{{ item.dot }}</slot>
      </div>
      <div :class="e('content')">
        <div :class="e('label')">{{ item.label }}</div>
        <div :class="e('desc')">{{ item.description }}</div>
        <slot :name="`content-${index}`">{{ item.content }}</slot>
      </div>
    </div>
    <YdEmpty
      v-if="showEmpty && (!items || items.length === 0)"
      :description="emptyText || t('empty.description')"
    />
  </div>
</template>

<script setup lang="ts">
import "./timeline.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdEmpty from "../empty/empty.vue";
const { e } = useNamespace("yd-timeline");
const { t } = useI18nSafe();
defineOptions({ name: "YdTimeline" });
export interface TimelineItem {
  label?: string;
  description?: string;
  content?: string;
  dot?: string;
  color?: string;
}
interface Props {
  items?: TimelineItem[];
  /** 布局模式（alternate = 左右交替） */
  mode?: "left" | "alternate";
  color?: string;
  showEmpty?: boolean;
  emptyText?: string;
}
const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  mode: undefined,
  color: "primary",
  showEmpty: true,
  emptyText: "",
});

// mode 解析：新名优先；deprecated type 的 alternate 视为交替布局
const _mode = computed(() => props.mode ?? "left");
</script>
