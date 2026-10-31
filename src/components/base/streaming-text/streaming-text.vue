<template>
  <component
    :is="tag"
    :class="classes"
    :role="liveRegion ? 'log' : undefined"
    :aria-live="liveRegion ? live : undefined"
    :aria-busy="liveRegion ? (streaming ? 'true' : 'false') : undefined"
  >
    <slot />
    <!--
      光标是纯装饰：不隐藏的话读屏会念出「竖线 / 黑色方块」，且每次重渲染都念一遍。
    -->
    <span v-if="showCursor" :class="ns.e('cursor')" :style="cursorStyle" aria-hidden="true">{{
      cursor
    }}</span>
  </component>
</template>

<script setup lang="ts">
import "./streaming-text.css";
import { computed, watch } from "vue";
import { cn } from "../../../utils/core";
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
  /**
   * 读屏播报策略：`'polite'`（默认，输出区是 live region）/ `'off'`（不进读屏）。
   *
   * ⚠️ 流式内容**不能**逐 token 播报，否则读屏会被刷屏。这里靠 `aria-busy`
   * 让辅助技术在 `streaming` 结束后**整体播报一次**（见 `aria-busy` 绑定），
   * 而不是自己写节流定时器 —— 那是辅助技术该做的判断，我们只给对信号。
   */
  live?: "polite" | "off";
}

const props = withDefaults(defineProps<Props>(), {
  tag: "span",
  streaming: true,
  cursor: "|",
  cursorColor: "",
  showCursor: true,
  live: "polite",
});

const emit = defineEmits<{
  /** 流式输出完成 */
  done: [];
}>();

const ns = useNamespace("yd-streaming-text");
const { size: configSize } = useConfig();

const resolvedSize = computed(() => props.size ?? configSize.value);

const liveRegion = computed(() => props.live !== "off");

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
