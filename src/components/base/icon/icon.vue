<template>
  <span :class="cn('yd-icon')" :style="iconStyle" v-bind="$attrs" @click="handleClick">
    <!-- SVG Content -->
    <svg
      v-if="svgContent"
      :class="[e('svg'), spin ? 'yd-icon__svg--spin' : '']"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      v-html="svgContent"
    />
    <!-- Slot Fallback -->
    <slot v-else />
  </span>
</template>

<script setup lang="ts">
import "./icon.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { getIcon } from "./registry";
import { useNamespace } from "../../../composables/use-namespace";
import { sanitizeHtml } from "../../../utils/sanitize-html.js";

const { e } = useNamespace("yd-icon");

defineOptions({ name: "YdIcon", inheritAttrs: false });

interface Props {
  /** Icon name or SVG content */
  name?: string;
  /** Icon size (number in px or string with unit) */
  size?: number | string;
  /** Icon color */
  color?: string;
  /** Rotation in degrees */
  rotate?: number;
  /** Spin animation */
  spin?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  name: "",
  size: 16,
  color: "currentColor",
  rotate: 0,
  spin: false,
});

interface Emits {
  (e: "click", event: MouseEvent): void;
}

const emit = defineEmits<Emits>();

// Cache for DOMPurify sanitize results to avoid re-sanitizing on every render
const MAX_SANITIZE_CACHE = 200;
const sanitizeCache = new Map<string, string>();

const svgContent = computed(() => {
  if (!props.name) return "";
  // If it looks like SVG content, sanitize with DOMPurify and use
  if (props.name.includes("<svg") || props.name.includes("<path")) {
    let cached = sanitizeCache.get(props.name);
    if (!cached) {
      cached = sanitizeHtml(props.name, {
        USE_PROFILES: { svg: true },
        FORBID_TAGS: ["foreignObject", "script", "iframe", "object", "embed", "form", "a"],
        FORBID_ATTR: ["onload", "onclick", "onerror", "onmouseover", "onfocus", "onblur"],
      });
      if (sanitizeCache.size >= MAX_SANITIZE_CACHE) {
        const firstKey = sanitizeCache.keys().next().value;
        if (firstKey !== undefined) sanitizeCache.delete(firstKey);
      }
      sanitizeCache.set(props.name, cached);
    }
    return cached;
  }
  // Otherwise look up in registry (registry content is trusted)
  return getIcon(props.name) || "";
});

const iconStyle = computed(() => {
  let size: string;
  if (typeof props.size === "number") {
    // 「尺寸」是几何基底：`${NaN}px` / `0px` / `-20px` 全都不合法或让图标塌陷。
    const v = Number.isFinite(props.size) && props.size > 0 ? props.size : 16;
    size = `${v}px`;
  } else if (typeof props.size === "string") {
    // Numeric string (e.g. "16") needs unit; styled strings (e.g. "1rem") pass through
    size = /^\d+$/.test(props.size) ? `${props.size}px` : props.size;
  } else {
    // 显式 `null` 绕过 `withDefaults`：落到这里说明既不是数字也不是字符串，
    // 直接透传会让 `width` 整个消失（图标按 CSS 默认尺寸渲染，与 `size=16` 的声明不符）。
    size = "16px";
  }
  // `rotate(Infinitydeg)` 是非法变换值，整条 `transform` 声明会被丢弃 ——
  // 对外的表现是「转了 90° 的图标突然不转了」，而 `null` 走 falsy 分支碰巧与 0 同义。
  const rotate =
    typeof props.rotate === "number" && Number.isFinite(props.rotate) ? props.rotate : 0;
  return {
    width: size,
    height: size,
    color: props.color,
    transform: rotate ? `rotate(${rotate}deg)` : undefined,
  };
});

function handleClick(event: MouseEvent) {
  emit("click", event);
}
</script>
