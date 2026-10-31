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
  size: "medium",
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

const isNumericSize = computed(() => typeof props.size === "number");

const avatarStyle = computed(() => {
  if (!isNumericSize.value) return {};
  return { width: `${props.size}px`, height: `${props.size}px` };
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
