<template>
  <div :class="classes" role="status" :aria-label="ariaLabel">
    <!-- Shimmer -->
    <template v-if="variant === 'shimmer'">
      <div :class="ns.e('shimmer-wrapper')">
        <div :class="ns.e('shimmer')" />
      </div>
    </template>

    <!-- Dots -->
    <template v-else-if="variant === 'dots'">
      <div :class="ns.e('dots')">
        <span
          v-for="i in 3"
          :key="i"
          :class="ns.e('dot')"
          :style="{ animationDelay: `${(i - 1) * 0.16}s` }"
        />
      </div>
    </template>

    <!-- Pulse -->
    <template v-else-if="variant === 'pulse'">
      <div :class="ns.e('pulse')" />
    </template>

    <!-- Typing -->
    <template v-else-if="variant === 'typing'">
      <div :class="ns.e('typing')">
        <span
          v-for="i in 3"
          :key="i"
          :class="ns.e('typing-dot')"
          :style="{ animationDelay: `${(i - 1) * 0.2}s` }"
        />
      </div>
    </template>

    <!-- Default/Spinner -->
    <template v-else>
      <YdIcon name="loader-ring" :size="20" :class="ns.e('spinner')" aria-hidden="true" spin />
    </template>

    <!-- Text -->
    <span v-if="text" :class="ns.e('text')">{{ text }}</span>
  </div>
</template>

<script setup lang="ts">
import "./ai-loader.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import YdIcon from "../icon/icon.vue";
import type { ComponentSize } from "../../../types";

defineOptions({
  name: "YdAiLoader",
});

type LoaderVariant = "spinner" | "shimmer" | "dots" | "pulse" | "typing";

interface Props {
  /** 变体 */
  variant?: LoaderVariant;
  /** 尺寸 */
  size?: ComponentSize;
  /** 加载文本 */
  text?: string;
  /** 无障碍描述（role="status" 的 aria-label，缺省用 text） */
  ariaLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  variant: "shimmer",
  text: "",
  ariaLabel: "",
});

const ns = useNamespace("yd-ai-loader");
const { size: configSize } = useConfig();

const resolvedSize = computed(() => props.size ?? configSize.value);

const ariaLabel = computed(() => props.ariaLabel || props.text || undefined);

const classes = computed(() =>
  cn("yd-ai-loader", `yd-ai-loader--${props.variant}`, `yd-ai-loader--${resolvedSize.value}`),
);
</script>
