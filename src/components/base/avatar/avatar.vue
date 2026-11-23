<template>
  <div :class="avatarClasses" :style="avatarStyle" :aria-label="alt || text || undefined">
    <img v-if="src && !hasError" :src="src" :alt="alt" @error="handleError" />
    <span v-else-if="$slots.default" :class="e('text')">
      <slot />
    </span>
    <span v-else :class="e('text')">{{ text }}</span>
  </div>
</template>

<script setup lang="ts">
import "./avatar.css";
import { computed, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import type { ComponentSize } from "../../../types";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
const { e } = useNamespace("yd-avatar");

defineOptions({
  name: "YdAvatar",
});

interface Props {
  src?: string;
  alt?: string;
  text?: string;
  size?: ComponentSize | number;
  shape?: "circle" | "square";
  color?: "primary" | "success" | "warning" | "error" | "info";
}

const props = withDefaults(defineProps<Props>(), {
  src: "",
  alt: "",
  text: "",
  size: undefined,
  shape: "circle",
  color: undefined,
});

const hasError = ref(false);

const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? configSize.value);

watch(
  () => props.src,
  () => {
    hasError.value = false;
  },
);

/**
 * 数值尺寸直接写成 `width/height`。`NaN` / `Infinity` 会产生非法长度被浏览器丢弃
 * （回落到 CSS 里的 `--yd-avatar-size`，碰巧可看），但**负值**会被原样接受 ——
 * `width: -20px` 不合法、元素塌陷成 0 宽，头像整个消失且无报错。
 * 因此归一为"有限正数"，其余一律走尺寸类（`undefined` 语义）。
 */
const numericSize = computed(() => {
  const v = props.size;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : undefined;
});

const isNumericSize = computed(() => numericSize.value !== undefined);

const avatarStyle = computed(() => {
  const v = numericSize.value;
  if (v === undefined) return {};
  return { width: `${v}px`, height: `${v}px` };
});

const avatarClasses = computed(() =>
  cn(
    "yd-avatar",
    !isNumericSize.value && `yd-avatar--${resolvedSize.value}`,
    props.shape === "square" && "yd-avatar--square",
    props.color && `yd-avatar--color-${props.color}`,
  ),
);

function handleError() {
  hasError.value = true;
}
</script>
