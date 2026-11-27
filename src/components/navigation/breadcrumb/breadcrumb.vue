<template>
  <nav :class="e('nav')" :aria-label="t('breadcrumb.ariaLabel')">
    <ol :class="breadcrumbClasses">
      <li v-for="(item, index) in itemsSafe" :key="item.label" :class="e('item')">
        <template v-if="index < itemsSafe.length - 1">
          <component
            :is="item.to ? 'a' : 'span'"
            :class="e('link')"
            :href="item.to"
            @click.prevent="item.to && $emit('navigate', item)"
          >
            {{ item.label }}
          </component>
          <span :class="e('separator')">
            <slot name="separator">{{ separator }}</slot>
          </span>
        </template>
        <template v-else>
          <span :class="e('current')" aria-current="page">{{ item.label }}</span>
        </template>
      </li>
    </ol>
  </nav>
</template>

<script setup lang="ts">
import "./breadcrumb.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales";
const { e } = useNamespace("yd-breadcrumb");

defineOptions({ name: "YdBreadcrumb" });

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface Props {
  items?: BreadcrumbItem[];
  separator?: string;
}

const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  separator: "/",
});

interface Emits {
  (e: "navigate", item: BreadcrumbItem): void;
}

defineEmits<Emits>();

const breadcrumbClasses = computed(() => cn("yd-breadcrumb"));

/**
 * 归一后的面包屑项。
 * `withDefaults` 只兜 `undefined`：数组项为 `null`（后端稀疏结果、`any` 化的
 * 接口层）时模板读 `item.label` 会抛 TypeError，整条面包屑挂载即崩。
 */
const itemsSafe = computed(() => {
  const list = props.items ?? [];
  return list.some((item) => !item) ? list.filter(Boolean) : list;
});
</script>
