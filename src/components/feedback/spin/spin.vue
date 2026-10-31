<template>
  <div :class="spinClasses">
    <div :class="e('icon')" :style="spinStyle">
      <slot name="indicator">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          :width="size"
          :height="size"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M21 12a9 9 0 1 1-6.219-8.56" />
        </svg>
      </slot>
    </div>
    <div v-if="$slots.default || tip" :class="e('text')">
      <slot>{{ tip }}</slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./spin.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
const { e } = useNamespace("yd-spin");

defineOptions({ name: "YdSpin" });

interface Props {
  loading?: boolean;
  size?: number;
  tip?: string;
  /** 动画周期时长（秒），值越大旋转越慢，默认 1.4s（与 --yd-duration-pulse 一致） */
  duration?: number;
}

const props = withDefaults(defineProps<Props>(), {
  loading: true,
  size: 24,
  tip: "",
  duration: 1.4,
});

const spinClasses = computed(() => cn("yd-spin", props.loading && "yd-spin--loading"));
const spinStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  // CSS 动画挂在 svg 子节点上（`.yd-spin__icon > svg`），父级只能通过变量下发周期
  "--yd-spin-duration": `${props.duration}s`,
}));
</script>
