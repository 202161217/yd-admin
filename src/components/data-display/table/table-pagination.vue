<template>
  <div v-if="pagination" :class="e('pagination')">
    <button
      type="button"
      :class="e('page-btn')"
      :disabled="safeCurrentPage <= 1"
      :aria-label="t('pagination.prev')"
      @click="handlePageChange(safeCurrentPage - 1)"
    >
      <YdIcon name="arrowLeft" :size="14" />
    </button>
    <template v-for="page in visiblePages" :key="page">
      <button
        type="button"
        v-if="page === '...'"
        :class="e('page-btn')"
        disabled
        aria-hidden="true"
      >
        …
      </button>
      <button
        type="button"
        v-else
        :class="[e('page-btn'), { [e('page-btn--active')]: page === safeCurrentPage }]"
        :aria-label="t('pagination.page', { page })"
        :aria-current="page === safeCurrentPage ? 'page' : undefined"
        @click="handlePageChange(page as number)"
      >
        {{ page }}
      </button>
    </template>
    <button
      type="button"
      :class="e('page-btn')"
      :disabled="safeCurrentPage >= totalPages"
      :aria-label="t('pagination.next')"
      @click="handlePageChange(safeCurrentPage + 1)"
    >
      <YdIcon name="arrowRight" :size="14" />
    </button>
    <span :class="e('page-info')">{{ t("table.total", { total: safeTotal }) }}</span>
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

/**
 * 总页数。
 *
 * 旧实现只有裸 `Math.ceil`，没有任何归一：`total=Infinity` 直接渲染 "Infinity"、
 * `total=NaN` 渲染 "NaN"、`pageSize=0` 让商成为 Infinity、负数总数还会让
 * 「下一页」看起来永远可用。`YdPagination` 同期补了同一套归一（两者口径必须一致）。
 */
const totalPages = computed(() => {
  if (!Number.isFinite(props.total) || props.total < 0) return 1;
  if (!Number.isFinite(props.pageSize) || props.pageSize <= 0) return 1;
  return Math.max(1, Math.ceil(props.total / props.pageSize));
});

/** 「共 N 条」里的 N */
const safeTotal = computed(() =>
  Number.isFinite(props.total) && props.total > 0 ? props.total : 0,
);

/**
 * 渲染与交互共用的当前页（与 `YdPagination` 同口径）。
 *
 * 总条数变小而父组件尚未回写时（筛选后 `total` 100→30、`currentPage` 仍是 5），
 * 旧实现会让高亮条件 `page === currentPage` 一个都命不中、`aria-current` 全缺，
 * 且「上一页」点击因 `handlePageChange` 的范围检查被拒 ⇒ 无任何反应。
 * 夹紧后既给出唯一当前页，也保证翻页总能走出去；不静默改父组件状态。
 */
const safeCurrentPage = computed(() => {
  const raw = props.currentPage;
  const page = Number.isFinite(raw) ? Math.floor(raw) : 1;
  return Math.min(totalPages.value, Math.max(1, page));
});

const visiblePages = computed(() => {
  const total = totalPages.value;
  const current = safeCurrentPage.value;
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | string)[] = [1];
  if (current > 3) pages.push("...");
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) pages.push(i);
  if (current < total - 2) pages.push("...");
  pages.push(total);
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
