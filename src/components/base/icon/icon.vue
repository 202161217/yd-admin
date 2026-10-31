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
    size = `${props.size}px`;
  } else {
    // Numeric string (e.g. "16") needs unit; styled strings (e.g. "1rem") pass through
    size = /^\d+$/.test(props.size) ? `${props.size}px` : props.size;
  }
  return {
    width: size,
    height: size,
    color: props.color,
    transform: props.rotate ? `rotate(${props.rotate}deg)` : undefined,
  };
});

function handleClick(event: MouseEvent) {
  emit("click", event);
}
</script>
