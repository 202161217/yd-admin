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
  /**
   * ⚠️ 数字分支必须校验有限性（第九十一轮）。`height` 同时喂 `height` 与 `lineHeight`
   * （后者让单行文本垂直居中）：`NaN` 拼出 `"NaNpx"` 被整条丢弃，两条声明一起失效
   * —— 页脚回落到内容高度，且文本不再居中。非法值回落默认 60；`0` 保留（隐藏态合法）。
   */
  const height =
    typeof props.height === "number"
      ? Number.isFinite(props.height) && props.height >= 0
        ? `${props.height}px`
        : "60px"
      : props.height;
  return {
    height,
    lineHeight: height,
    ...props.style,
  };
});
</script>
