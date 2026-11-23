/**
 * useCrudPagePagination - CRUD 页面分页逻辑 Composable
 *
 * 从 YdCrudPage 组件中提取分页相关状态和方法，
 * 提供内部页数/每页条数的双向绑定 computed，以及分页变更处理器。
 */
import { computed, type WritableComputedRef } from "vue";

export interface UseCrudPagePaginationProps {
  page: number;
  pageSize: number;
}

export interface UseCrudPagePaginationReturn {
  internalPage: WritableComputedRef<number>;
  internalPageSize: WritableComputedRef<number>;
  handlePageChange: (page: number, pageSize: number) => void;
  handlePageSizeChange: (pageSize: number) => void;
}

/**
 * CRUD 页面分页逻辑
 *
 * @param props - 包含 page 和 pageSize 的 props 对象
 * @param emit - emit 函数，用于触发 update:page / update:pageSize / change 事件
 */
export function useCrudPagePagination(
  props: UseCrudPagePaginationProps,
  emit: (event: string, ...args: unknown[]) => void,
): UseCrudPagePaginationReturn {
  const internalPage = computed({
    get: () => props.page,
    set: (val) => emit("update:page", val),
  });

  const internalPageSize = computed({
    get: () => props.pageSize,
    set: (val) => emit("update:pageSize", val),
  });

  /**
   * 处理页码变更
   *
   * 与 `handlePageSizeChange` 同因：只发 `change` 不回写 `update:page` 时，
   * 受控的 `page` prop 不更新、分页器会立刻弹回旧页码（v-model:page 失效）。
   */
  function handlePageChange(page: number, pageSize: number) {
    internalPage.value = page;
    emit("change", { page, pageSize });
  }

  /**
   * 处理每页条数变更（重置为第一页）
   *
   * 依次发射：`update:pageSize`（同步 v-model:pageSize，否则受控 prop 不更新、
   * 分页器会回弹旧值）→ `change`（业务查询）→ `update:page`（页码重置）。
   */
  function handlePageSizeChange(pageSize: number) {
    internalPageSize.value = pageSize;
    emit("change", { page: 1, pageSize });
    internalPage.value = 1;
  }

  return {
    internalPage,
    internalPageSize,
    handlePageChange,
    handlePageSizeChange,
  };
}
