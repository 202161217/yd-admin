/**
 * useCrudPage - CRUD 页面业务逻辑 Composable
 *
 * 提供列表查询、搜索/过滤、分页、加载状态等通用 CRUD 页面逻辑。
 * 与 YdCrudPage 组件配合使用，也可独立用于自定义 CRUD 页面。
 *
 * 使用示例：
 * ```typescript
 * const {
 *   data, loading, total,
 *   page, pageSize, filterValues,
 *   query, reset, handlePageChange,
 * } = useCrudPage({
 *   api: {
 *     list: async (params) => {
 *       const res = await api.getUserList(params);
 *       return { data: res.records, total: res.total };
 *     },
 *   },
 *   pageSize: 20,
 *   immediate: true,
 * });
 * ```
 */

import { reactive, ref } from "vue";
import type { Ref } from "vue";
import { logger } from "../utils/logger.js";

const crudLogger = logger.create("crud-page");

/** CRUD API 接口定义 */
export interface CrudApi<T = unknown> {
  /** 列表查询 */
  list: (params: Record<string, unknown>) => Promise<{ data: T[]; total: number }>;
  /** 保存/更新（可选） */
  save?: (data: Partial<T>) => Promise<unknown>;
  /** 删除（可选） */
  delete?: (id: string | number) => Promise<unknown>;
}

/** useCrudPage 选项 */
export interface UseCrudPageOptions<T = unknown> {
  /** CRUD API 实现 */
  api: CrudApi<T>;
  /** 每页条数（默认 15） */
  pageSize?: number;
  /** 是否立即加载（默认 true） */
  immediate?: boolean;
  /** 查询前对参数的处理钩子 */
  beforeSearch?: (params: Record<string, unknown>) => Record<string, unknown>;
  /** 初始过滤条件 */
  initialFilters?: Record<string, unknown>;
  /** 查询成功后回调 */
  onSuccess?: (result: { data: T[]; total: number }) => void;
  /** 查询失败后回调 */
  onError?: (error: Error) => void;
  /** 删除成功后回调 */
  onDeleted?: () => void;
}

/** useCrudPage 返回值 */
export interface UseCrudPageReturn<T> {
  /** 列表数据 */
  data: Ref<T[]>;
  /** 是否加载中 */
  loading: Ref<boolean>;
  /** 总数据量 */
  total: Ref<number>;
  /** 当前页码 */
  page: Ref<number>;
  /** 每页条数 */
  pageSize: Ref<number>;
  /** 筛选条件值 */
  filterValues: Record<string, unknown>;
  /** 执行查询 */
  query: (extraParams?: Record<string, unknown>) => Promise<void>;
  /** 重置筛选条件并查询 */
  reset: () => Promise<void>;
  /** 处理分页变更 */
  handlePageChange: (page: number) => void;
  /** 处理每页条数变更 */
  handlePageSizeChange: (pageSize: number) => void;
  /** 刷新当前页 */
  refresh: () => Promise<void>;
  /** 删除指定项并刷新 */
  handleDelete: (id: string | number) => Promise<void>;
  /** 更新筛选条件并查询 */
  setFilters: (filters: Record<string, unknown>) => void;
}

/**
 * CRUD 页面业务逻辑 Composable
 */
export function useCrudPage<T = unknown>(options: UseCrudPageOptions<T>): UseCrudPageReturn<T> {
  const {
    api,
    pageSize: defaultPageSize = 15,
    immediate = true,
    beforeSearch,
    initialFilters = {},
    onSuccess,
    onError,
    onDeleted,
  } = options;

  const data = ref<T[]>([]);
  const loading = ref(false);
  const total = ref(0);
  const page = ref(1);
  const pageSize = ref(defaultPageSize);
  const filterValues = reactive<Record<string, unknown>>({ ...initialFilters });

  /**
   * 构建查询参数
   */
  function buildParams(extraParams?: Record<string, unknown>): Record<string, unknown> {
    const params: Record<string, unknown> = {
      page: page.value,
      pageSize: pageSize.value,
      ...filterValues,
      ...extraParams,
    };
    return beforeSearch ? beforeSearch(params) : params;
  }

  /**
   * 执行查询
   */
  async function query(extraParams?: Record<string, unknown>): Promise<void> {
    loading.value = true;
    try {
      const params = buildParams(extraParams);
      const result = await api.list(params);
      data.value = result.data;
      total.value = result.total;
      onSuccess?.(result);
    } catch (error) {
      crudLogger.error("[useCrudPage] Query failed:", error);
      data.value = [];
      total.value = 0;
      onError?.(error as Error);
    } finally {
      loading.value = false;
    }
  }

  /**
   * 重置筛选条件并查询
   */
  async function reset(): Promise<void> {
    Object.keys(filterValues).forEach((key) => {
      delete filterValues[key];
    });
    Object.assign(filterValues, initialFilters);
    page.value = 1;
    await query();
  }

  /**
   * 处理分页变更
   */
  function handlePageChange(newPage: number): void {
    page.value = newPage;
    void query();
  }

  /**
   * 处理每页条数变更
   */
  function handlePageSizeChange(newPageSize: number): void {
    pageSize.value = newPageSize;
    page.value = 1;
    void query();
  }

  /**
   * 刷新当前页
   */
  async function refresh(): Promise<void> {
    await query();
  }

  /**
   * 删除指定项并刷新
   */
  async function handleDelete(id: string | number): Promise<void> {
    if (!api.delete) {
      crudLogger.warn("[useCrudPage] delete API not provided");
      return;
    }
    try {
      await api.delete(id);
      onDeleted?.();
      // 如果当前页只剩 1 条且不是第一页，回退一页
      if (data.value.length === 1 && page.value > 1) {
        page.value--;
      }
      await query();
    } catch (error) {
      crudLogger.error("[useCrudPage] Delete failed:", error);
    }
  }

  /**
   * 更新筛选条件并查询
   */
  function setFilters(filters: Record<string, unknown>): void {
    Object.assign(filterValues, filters);
    page.value = 1;
    void query();
  }

  // 初始化
  if (immediate) {
    void query();
  }

  return {
    data,
    loading,
    total,
    page,
    pageSize,
    filterValues,
    query,
    reset,
    handlePageChange,
    handlePageSizeChange,
    refresh,
    handleDelete,
    setFilters,
  } as UseCrudPageReturn<T>;
}
