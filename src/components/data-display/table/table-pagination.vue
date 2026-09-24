<template>
  <div v-if="pagination" :class="e('pagination')">
    <button
      :class="e('page-btn')"
      :disabled="currentPage <= 1"
      :aria-label="t('pagination.prev')"
      @click="handlePageChange(currentPage - 1)"
    >
      <YdIcon name="arrowLeft" :size="14" />
    </button>
    <template v-for="page in visiblePages" :key="page">
      <button v-if="page === '...'" :class="e('page-btn')" disabled aria-hidden="true">…</button>
      <button
        v-else
        :class="[e('page-btn'), { [e('page-btn--active')]: page === currentPage }]"
        :aria-label="t('pagination.page', { page })"
        :aria-current="page === currentPage ? 'page' : undefined"
        @click="handlePageChange(page as number)"
      >
        {{ page }}
      </button>
    </template>
    <button
      :class="e('page-btn')"
      :disabled="currentPage >= totalPages"
      :aria-label="t('pagination.next')"
      @click="handlePageChange(currentPage + 1)"
    >
      <YdIcon name="arrowRight" :size="14" />
    </button>
    <span :class="e('page-info')">{{ t("table.total", { total }) }}</span>
    <select
      v-if="showSizeChanger"
      :class="e('page-size-select')"
      :value="pageSize"
      @change="handleSizeChange(($event.target as HTMLSelectElement).value)"
    >
      <option v-for="size in pageSizeOptions" :key="size" :value="size">
        {{ t("pagination.size", { size }) }}
      </option>
    </select>
  </div>
</template>

<script setup lang="ts">
import "./table-pagination.css";
import { computed } from "vue";
import YdIcon from "../../base/icon/icon.vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales";

const { e } = useNamespace("yd-table");

defineOptions({ name: "YdTablePagination" });

interface Props {
  total?: number;
  currentPage?: number;
  pageSize?: number;
  pagination?: boolean;
  showSizeChanger?: boolean;
  pageSizeOptions?: number[];
}

const props = withDefaults(defineProps<Props>(), {
  total: 0,
  currentPage: 1,
  pageSize: 10,
  pagination: false,
  showSizeChanger: false,
  pageSizeOptions: () => [10, 20, 50, 100],
});

const emit = defineEmits<{
  (e: "update:currentPage", page: number): void;
  (e: "update:pageSize", pageSize: number): void;
}>();

const totalPages = computed(() => Math.ceil(props.total / props.pageSize));

const visiblePages = computed(() => {
  if (totalPages.value <= 7) return Array.from({ length: totalPages.value }, (_, i) => i + 1);
  const pages: (number | string)[] = [1];
  if (props.currentPage > 3) pages.push("...");
  for (
    let i = Math.max(2, props.currentPage - 1);
    i <= Math.min(totalPages.value - 1, props.currentPage + 1);
    i++
  )
    pages.push(i);
  if (props.currentPage < totalPages.value - 2) pages.push("...");
  pages.push(totalPages.value);
  return pages;
});

function handlePageChange(page: number) {
  if (page < 1 || page > totalPages.value) return;
  emit("update:currentPage", page);
}

function handleSizeChange(value: string) {
  const size = Number(value);
  emit("update:pageSize", size);
}
</script>
