<template>
  <main :class="contentClasses" :style="contentStyle">
    <slot />
  </main>
</template>

<script setup lang="ts">
import "./layout-content.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";

defineOptions({ name: "YdLayoutContent" });

interface Props {
  /** 自定义样式 */
  style?: Record<string, string | number>;
  /** 自定义类名 */
  class?: string;
  /** 内容区内边距 */
  padding?: number | string;
}

const props = withDefaults(defineProps<Props>(), {
  style: () => ({}),
  class: "",
  padding: 16,
});

// 类名
const contentClasses = computed(() => cn("yd-layout-content", props.class));

// 样式
const contentStyle = computed(() => {
  const padding = typeof props.padding === "number" ? `${props.padding}px` : props.padding;
  return {
    padding,
    ...props.style,
  };
});
</script>
