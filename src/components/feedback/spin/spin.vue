<template>
  <div
    :class="spinClasses"
    :role="loading ? 'status' : undefined"
    :aria-live="loading ? 'polite' : undefined"
    :aria-label="loading ? resolvedLabel : undefined"
  >
    <div :class="e('icon')" :style="spinStyle">
      <slot name="indicator">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          :width="safeSize"
          :height="safeSize"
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
import { useI18nSafe } from "../../../composables/use-i18n.js";
const { e } = useNamespace("yd-spin");
const { t } = useI18nSafe();

defineOptions({ name: "YdSpin" });

interface Props {
  loading?: boolean;
  size?: number;
  tip?: string;
  /** 动画周期时长（秒），值越大旋转越慢，默认 1.4s（与 --yd-duration-pulse 一致） */
  duration?: number;
  /** 加载状态的 accessible name，缺省取 tip 或 i18n `spin.loading` */
  ariaLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  loading: true,
  size: 24,
  tip: "",
  duration: 1.4,
  ariaLabel: "",
});

const resolvedLabel = computed(() => props.ariaLabel || props.tip || t("spin.loading"));

const spinClasses = computed(() => cn("yd-spin", props.loading && "yd-spin--loading"));
/**
 * ⚠️ 两个数值 prop 都要归一（第九十一轮）。Vue 渲染 style 走 `setAttribute("style", …)`，
 * 不是 CSSOM 的 `style.width = …`，非法值不会被提前拒绝 —— `size: NaN` 原样产出
 * `"width: NaNpx"`，浏览器整条丢弃，加载图标塌成 svg 默认尺寸（`0×0` 视口的兜底是 300×150）。
 * `duration` 同理：`NaN` 让 CSS 变量变成 `"NaNs"`，`animation-duration` 非法 → 落回 0s，
 * 结果是**静止**的图标，看起来像渲染卡死。
 */
const safeSize = computed(() =>
  typeof props.size === "number" && Number.isFinite(props.size) && props.size > 0 ? props.size : 24,
);
const safeDuration = computed(() =>
  typeof props.duration === "number" && Number.isFinite(props.duration) && props.duration > 0
    ? props.duration
    : 1.4,
);
const spinStyle = computed(() => ({
  width: `${safeSize.value}px`,
  height: `${safeSize.value}px`,
  // CSS 动画挂在 svg 子节点上（`.yd-spin__icon > svg`），父级只能通过变量下发周期
  "--yd-spin-duration": `${safeDuration.value}s`,
}));
</script>
