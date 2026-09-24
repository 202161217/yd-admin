<template>
  <component :is="tag" :class="classes">
    <slot />
    <span v-if="showCursor" :class="ns.e('cursor')" :style="cursorStyle">{{ cursor }}</span>
  </component>
</template>

<script setup lang="ts">
import "./streaming-text.css";
import { computed, watch } from "vue";
import { cn } from "../../../utils";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import type { ComponentSize } from "../../../types";

defineOptions({
  name: "YdStreamingText",
});

interface Props {
  /** HTML标签 */
  tag?: "span" | "p" | "div" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "strong" | "em";
  /** 尺寸 */
  size?: ComponentSize;
  /** 是否正在流式输出 */
  streaming?: boolean;
  /** 光标字符 */
  cursor?: string;
  /** 光标颜色 */
  cursorColor?: string;
  /** 是否显示光标 */
  showCursor?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  tag: "span",
  streaming: true,
  cursor: "|",
  cursorColor: "",
  showCursor: true,
});

const emit = defineEmits<{
  /** 流式输出完成 */
  done: [];
}>();

const ns = useNamespace("yd-streaming-text");
const { size: configSize } = useConfig();

const resolvedSize = computed(() => props.size ?? configSize.value);

const classes = computed(() =>
  cn(
    "yd-streaming-text",
    `yd-streaming-text--${resolvedSize.value}`,
    props.streaming && "yd-streaming-text--streaming",
  ),
);

const cursorStyle = computed(() => {
  const style: Record<string, string> = {};
  if (props.cursorColor) {
    style["--yd-streaming-cursor-color"] = props.cursorColor;
  }
  return style;
});

watch(
  () => props.streaming,
  (isStreaming, wasStreaming) => {
    if (wasStreaming && !isStreaming) {
      emit("done");
    }
  },
);
</script>
