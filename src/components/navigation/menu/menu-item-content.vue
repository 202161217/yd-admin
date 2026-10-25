<template>
  <template v-if="collapsed">
    <!-- Collapsed mode: fixed-width icon container (or empty placeholder) -->
    <span v-if="iconVisible" :class="ns.e('icon')">
      <template v-if="item.icon && !item._iconError">
        <component :is="renderIcon(item.icon, item)" />
      </template>
      <template
        v-else-if="item.icon && item._iconError && iconFallback"
        v-html="safeIconFallback"
      ></template>
      <template v-else>
        <component :is="renderIcon(undefined, item)" />
      </template>
    </span>
  </template>
  <template v-else>
    <!-- Normal mode: fixed-width icon + label + extras -->
    <span v-if="iconVisible" :class="ns.e('icon')">
      <template v-if="item.icon && !item._iconError">
        <component :is="renderIcon(item.icon, item)" />
      </template>
      <template
        v-else-if="item.icon && item._iconError && iconFallback"
        v-html="safeIconFallback"
      ></template>
      <template v-else>
        <component :is="renderIcon(undefined, item)" />
      </template>
    </span>
    <span :class="ns.e('label')">{{ item.label }}</span>
    <span v-if="item.extra" :class="ns.e('extra')"><component :is="() => item.extra" /></span>
    <span v-if="item.badge" :class="[ns.e('badge'), ns.e(`badge--${item.badgeType || 'primary'}`)]">
      {{ item.badge }}
    </span>
  </template>
</template>

<script setup lang="ts">
import "./menu-item-content.css";
import { computed } from "vue";
import type { MenuItem } from "./use-menu-renderer";
import { useRenderIcon } from "./use-menu-renderer";
import { useNamespace } from "../../../composables/use-namespace";
import { sanitizeHtml } from "../../../utils/sanitize-html.js";

defineOptions({ name: "YdMenuItemContent" });

const ns = useNamespace("yd-menu");
const { renderIcon } = useRenderIcon();

const props = defineProps<{
  item: MenuItem;
  iconFallback?: string;
  reserveIconSpace?: boolean;
  collapsed?: boolean;
  /** 子菜单层级（2=二级菜单，3=三级菜单） */
  depth?: number;
  /** 二级/三级菜单是否显示前缀图标 */
  showSubmenuIcon?: boolean;
}>();

/** Sanitized iconFallback to prevent XSS via v-html */
const safeIconFallback = computed(() =>
  props.iconFallback ? sanitizeHtml(props.iconFallback) : "",
);
// Suppress TS6133: safeIconFallback is used via v-html in template
void safeIconFallback.value;

/** 是否显示图标：顶层菜单始终显示，子菜单受 showSubmenuIcon 控制 */
const showIcon = computed(() => {
  return props.showSubmenuIcon || !props.depth || props.depth < 2;
});

/**
 * 图标是否真的占位：
 * 有图标时必然占位；无图标时看 `reserveIconSpace` —— 关掉它可让文案左移、
 * 不再为图标留空槽（默认 true，保持历史对齐行为）。
 */
const hasIcon = computed(() => Boolean(props.item.icon));

const iconVisible = computed(
  () => showIcon.value && (hasIcon.value || props.reserveIconSpace !== false),
);
</script>
