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

const spaceStyle = computed(() => {
  const size =
    typeof props.size === "string" ? sizeMap[props.size] || props.size : `${props.size}px`;
  if (typeof props.size === "object" && Array.isArray(props.size)) {
    const h = typeof props.size[0] === "string" ? props.size[0] : `${props.size[0]}px`;
    const v = typeof props.size[1] === "string" ? props.size[1] : `${props.size[1]}px`;
    return { gap: `${v} ${h}` };
  }
  return { gap: size };
});
</script>
