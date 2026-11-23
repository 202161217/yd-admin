<template>
  <div :class="skeletonClasses">
    <template v-if="loading">
      <template v-if="avatar">
        <div :class="e('avatar')" :style="avatarBoxStyle" />
      </template>
      <div :class="e('content')">
        <template v-if="title">
          <div
            :class="[e('title'), e('title--animated')]"
            :style="{ width: titleWidth, height: titleHeight }"
          />
        </template>
        <div
          v-for="i in safeRows"
          :key="i"
          :class="[e('row'), e('row--animated')]"
          :style="{ width: i === safeRows && lastRowWidth !== '100%' ? lastRowWidth : undefined }"
        />
      </div>
    </template>
    <slot v-else />
  </div>
</template>

<script setup lang="ts">
import "./skeleton.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
const { e } = useNamespace("yd-skeleton");

defineOptions({ name: "YdSkeleton" });

interface Props {
  loading?: boolean;
  avatar?: boolean | number | string;
  title?: boolean;
  titleWidth?: string;
  titleHeight?: string;
  rows?: number;
  lastRowWidth?: string;
  animated?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  loading: true,
  avatar: false,
  title: true,
  titleWidth: "40%",
  titleHeight: "20px",
  rows: 3,
  lastRowWidth: "60%",
  animated: true,
});

/**
 * 行数直接驱动 `v-for`，脏值有两种坏结果：
 * - `0` / `NaN` / 负数 / `null` → **渲染 0 行**，骨架屏变成一块空白 ——
 *   恰恰是它最不该出现的形态（"正在加载"的视觉承诺直接消失）。
 * - `Infinity` → `v-for` 无限自增，**主线程卡死**（与 `YdRate.count` 同源）。
 * 上界 50：骨架屏超过 50 行没有实际意义，且能兜住任何误传的巨大值。
 */
const safeRows = computed(() => {
  const v = props.rows;
  if (typeof v !== "number" || !Number.isFinite(v)) return 3;
  return Math.min(Math.max(Math.trunc(v), 1), 50);
});

/**
 * 数值尺寸直接拼成 `width/height`，负值会被浏览器接受 → **元素塌陷成 0 宽**，
 * 骨架屏的圆形头像位置变成一片空白（与 `YdAvatar.size` 同源）。
 * `NaN` / `0` 因上游 `v-if="avatar"` 的 falsy 判断碰巧不渲染，但仍按缺省处理。
 */
const numericAvatarSize = computed(() => {
  const v = props.avatar;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : undefined;
});

const avatarBoxStyle = computed(() => {
  const size = numericAvatarSize.value;
  if (size !== undefined) return { width: `${size}px`, height: `${size}px` };
  // 字符串形式（如 "3rem" / "40px"）原样透传；`true` 与脏值一律不写内联尺寸。
  const v = props.avatar;
  return typeof v === "string" && v ? { width: v, height: v } : undefined;
});

const skeletonClasses = computed(() =>
  cn("yd-skeleton", props.animated && "yd-skeleton--animated"),
);
</script>
