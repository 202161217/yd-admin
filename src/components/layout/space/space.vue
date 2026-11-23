<template>
  <div :class="spaceClasses" :style="spaceStyle">
    <slot />
  </div>
</template>

<script setup lang="ts">
import "./space.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import type { Direction } from "../../../types";

defineOptions({ name: "YdSpace" });

type SpaceSize =
  | "mini"
  | "small"
  | "medium"
  | "large"
  | number
  | [number | string, number | string];

interface Props {
  size?: SpaceSize;
  direction?: Direction;
  wrap?: boolean;
  align?: "start" | "end" | "center" | "baseline";
}

const props = withDefaults(defineProps<Props>(), {
  size: "medium",
  direction: "horizontal",
  wrap: true,
  align: undefined,
});

const sizeMap: Record<string, string> = {
  mini: "var(--yd-spacing-xs)",
  small: "var(--yd-spacing-sm)",
  medium: "var(--yd-spacing-md)",
  large: "var(--yd-spacing-base)",
};

const spaceClasses = computed(() =>
  cn(
    "yd-space",
    `yd-space--${props.direction}`,
    props.wrap && "yd-space--wrap",
    props.align && `yd-space--align-${props.align}`,
  ),
);

/**
 * ⚠️ 数字分支必须校验有限性（第九十一轮）。`gap` 是 `space` 组件唯一的作用面 ——
 * `size: NaN` 拼出 `"NaNpx"` 被浏览器丢弃后 `gap` 回到初始值 `normal`（两轴均为 0），
 * 组件渲染成功、间距却完全消失，看起来跟 `size: 0` 一模一样。数组形式的两个分量同理。
 * 非法值回落 `medium` 的 token（与默认值一致）；`0` 保留（紧凑排列是合法用法）。
 */
/** `sizeMap.medium` 在 `Record<string, string>` 下被推成 `string | undefined`，这里收口成常量 */
const MEDIUM_GAP = "var(--yd-spacing-md)";

function toGap(value: number | string | undefined): string {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? `${value}px` : MEDIUM_GAP;
  }
  return value ?? MEDIUM_GAP;
}

const spaceStyle = computed(() => {
  if (Array.isArray(props.size)) {
    const [horizontal, vertical] = props.size;
    return { gap: `${toGap(vertical)} ${toGap(horizontal)}` };
  }
  if (typeof props.size === "string") {
    return { gap: sizeMap[props.size] || props.size };
  }
  return { gap: toGap(props.size) };
});
</script>
