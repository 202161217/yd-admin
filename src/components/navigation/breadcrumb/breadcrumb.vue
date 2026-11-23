<template>
  <nav :class="e('nav')" :aria-label="t('breadcrumb.ariaLabel')">
    <ol :class="breadcrumbClasses">
      <li v-for="(item, index) in items" :key="item.label" :class="e('item')">
        <template v-if="index < items.length - 1">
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
</script>
