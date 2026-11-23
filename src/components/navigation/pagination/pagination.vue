<template>
  <div :class="paginationClasses">
    <button
      type="button"
      :class="e('btn')"
      :disabled="currentPage <= 1"
      :aria-label="t('pagination.prev')"
      @click="handlePageChange(currentPage - 1)"
    >
      <YdIcon name="chevron-left" :size="16" />
    </button>

    <template v-for="page in visiblePages" :key="page">
      <button type="button" v-if="page === '...'" :class="[e('btn'), e('btn--ellipsis')]" disabled>
        …
      </button>
      <button
        type="button"
        v-else
        :class="[e('btn'), { [e('btn--active')]: page === currentPage }]"
        :aria-label="t('pagination.page', { page })"
        :aria-current="page === currentPage ? 'page' : undefined"
        @click="handlePageChange(page as number)"
      >
        {{ page }}
      </button>
    </template>

    <button
      type="button"
      :class="e('btn')"
      :disabled="currentPage >= totalPages"
      :aria-label="t('pagination.next')"
      @click="handlePageChange(currentPage + 1)"
    >
      <YdIcon name="chevron-right" :size="16" />
    </button>

    <span v-if="showTotal" :class="e('total')">{{
      t("pagination.total", { total: safeTotal })
    }}</span>

    <select
      v-if="showSizeChanger"
      :class="e('size-changer')"
      :value="pageSize"
      :aria-label="t('pagination.sizeLabel')"
      @change="handleSizeChange"
    >
      <option v-for="size in pageSizes" :key="size" :value="size">
        {{ t("pagination.size", { size }) }}
      </option>
    </select>

    <div v-if="showQuickJumper" :class="e('jumper')">
      {{ t("pagination.jump") }}
      <input
        :class="e('input')"
        type="number"
        :value="jumpPage"
        :aria-label="t('pagination.jumpTo')"
        @input="jumpPage = Number(($event.target as HTMLInputElement).value)"
        @keyup.enter="handleJump"
      />
      {{ t("pagination.pageUnit") }}
    </div>
  </div>
</template>

<script setup lang="ts">
import "./pagination.css";
import { computed, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import type { ComponentSize } from "../../../types";
import { useNamespace } from "../../../composables/use-namespace";
import YdIcon from "../../base/icon/icon.vue";
import { t } from "../../../locales/index.js";
const { e } = useNamespace("yd-pagination");

defineOptions({ name: "YdPagination" });

interface Props {
  currentPage?: number;
  pageSize?: number;
  total?: number;
  pageSizes?: number[];
  showTotal?: boolean;
  showSizeChanger?: boolean;
  showQuickJumper?: boolean;
  simple?: boolean;
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  currentPage: 1,
  pageSize: 10,
  total: 0,
  pageSizes: () => [10, 20, 50, 100],
  showTotal: false,
  showSizeChanger: false,
  showQuickJumper: false,
  simple: false,
  size: "medium",
});

interface Emits {
  // ── v-model 回写通道（语义不变）──────────────────────────────
  (e: "update:currentPage", value: number): void;
  (e: "update:pageSize", value: number): void;
  // ── 语义通道（用户交互时触发，与上面同时发射）───────────────
  // ⚠️ 同一件事二者都会触发，消费者应二选一监听，避免重复请求。
  (e: "page-change", page: number, pageSize: number): void;
  (e: "size-change", pageSize: number, page: number): void;
}

const emit = defineEmits<Emits>();
const jumpPage = ref(1);

watch(
  () => props.pageSize,
  () => {
    jumpPage.value = 1;
  },
);

/**
 * 总页数。
 *
 * `Math.max(1, …)` 只兜住下限，非有限值会穿透并**直接上屏**：
 * `total=Infinity` → `"… Infinity"`、`total=NaN` → `"1NaN"`，
 * `pageSize=0` 让商成为 `Infinity`（同样渲染 "Infinity"）。
 * 这三种输入的现实来源是「后端还没返回总数」时把 `Number(undefined)` 直接传下来。
 */
const totalPages = computed(() => {
  if (!Number.isFinite(props.total) || props.total < 0) return 1;
  if (!Number.isFinite(props.pageSize) || props.pageSize <= 0) return 1;
  return Math.max(1, Math.ceil(props.total / props.pageSize));
});

/** 「共 N 条」里的 N：与 `totalPages` 同源归一，否则会显示「共 Infinity 条」 */
const safeTotal = computed(() =>
  Number.isFinite(props.total) && props.total > 0 ? props.total : 0,
);

const visiblePages = computed(() => {
  if (props.simple) return [props.currentPage];
  const total = totalPages.value;
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | string)[] = [1];
  if (props.currentPage > 3) pages.push("...");
  for (
    let i = Math.max(2, props.currentPage - 1);
    i <= Math.min(total - 1, props.currentPage + 1);
    i++
  )
    pages.push(i);
  if (props.currentPage < total - 2) pages.push("...");
  pages.push(total);
  return pages;
});

const paginationClasses = computed(() =>
  cn("yd-pagination", props.size && `yd-pagination--${props.size}`),
);

function handlePageChange(page: number) {
  if (page < 1 || page > totalPages.value) return;
  emit("update:currentPage", page);
  emit("page-change", page, props.pageSize);
}

function handleSizeChange(event: Event) {
  const size = Number((event.target as HTMLSelectElement).value);
  emit("update:pageSize", size);
  emit("update:currentPage", 1);
  // 改每页条数会同时把页码重置为 1，故语义事件携带 page=1
  emit("size-change", size, 1);
}

function handleJump() {
  if (jumpPage.value >= 1 && jumpPage.value <= totalPages.value) {
    handlePageChange(jumpPage.value);
  }
}
</script>
