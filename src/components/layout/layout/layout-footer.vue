<template>
  <component :is="tag" :class="footerClasses" :style="footerStyle">
    <slot />
  </component>
</template>

<script setup lang="ts">
import "./layout-footer.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";

defineOptions({ name: "YdLayoutFooter" });

interface Props {
  /** 高度 */
  height?: string | number;
  /** 自定义类名 */
  class?: string;
  /** 自定义样式 */
  style?: Record<string, string | number>;
  /** 自定义 HTML 标签 */
  tag?: string;
}

const props = withDefaults(defineProps<Props>(), {
  height: 60,
  class: "",
  style: () => ({}),
  tag: "footer",
});

// 类名
const footerClasses = computed(() => cn("yd-layout-footer", props.class));

// 样式
const footerStyle = computed(() => {
  const height = typeof props.height === "number" ? `${props.height}px` : props.height;
  return {
    height,
    lineHeight: height,
    ...props.style,
  };
});
</script>
