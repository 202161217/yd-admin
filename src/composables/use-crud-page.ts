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
import { deepClone } from "../utils/core.js";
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

  /**
   * 页长归一：配置值同样是 `number`，`0` / `NaN` / 负数全部合法。
   *
   * ⚠️ 它们会**原样进请求参数**（`pageSize: 0` 让后端返回全量或 500），且
   *    `handlePageSizeChange` 的回落值正是这个配置值 —— 一次坏配置会让后续
   *    每次请求都带着它。与 `use-table-data-pipeline.effectivePageSize` 同口径
   *    钳制到 ≥1 的整数。
   */
  const safeDefaultPageSize =
    Number.isFinite(defaultPageSize) && defaultPageSize >= 1 ? Math.floor(defaultPageSize) : 15;

  const pageSize = ref(safeDefaultPageSize);

  /**
   * 初始筛选的**快照**。`reset()` 的语义是「恢复为创建时那份」，因此不能
   * 持消费方对象的引用（他在创建后改自己的对象，基线会跟着变），也不能只做
   * 浅拷贝（数组 / 对象型筛选值与消费方共享引用，原地清空后基线一起变空）。
   */
  const initialFiltersSnapshot: Record<string, unknown> = deepClone(initialFilters);
  const filterValues = reactive<Record<string, unknown>>(deepClone(initialFiltersSnapshot));

  /** 查询序号 —— 只有最后一次 `query()` 能写数据与关 loading */
  let querySeq = 0;

  /**
   * 构建查询参数
   *
   * `page` / `pageSize` 是公开可写的 ref，交互入口（`handlePageChange` /
   * `handlePageSizeChange`）的归一挡不住直接赋值 —— 消费者常见写法
   * `page.value = Math.ceil(total / pageSize.value)` 在 `total` 未知时就是
   * `NaN`。因此真正发请求前**按读取值再归一一次**并写回（分页器读的是这两个
   * ref，状态必须与请求参数一致）。与 `use-table-data-pipeline` 的
   * `effectivePageSize` 在读取处钳制同口径。
   */
  function buildParams(extraParams?: Record<string, unknown>): Record<string, unknown> {
    if (!Number.isFinite(page.value) || page.value < 1) page.value = 1;
    else page.value = Math.floor(page.value);
    if (!Number.isFinite(pageSize.value) || pageSize.value < 1)
      pageSize.value = safeDefaultPageSize;
    else pageSize.value = Math.floor(pageSize.value);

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
   *
   * ⚠️ 必须带序号：`query` 会并发发生（快速翻页、连续改筛选、`immediate` 与首次
   * 交互重叠），而 `api.list` 的返回顺序不受调用顺序约束。没有序号时实测两处
   * 静默错误：① 慢的页 1 结果在快的页 3 之后返回，把数据覆盖成页 1 的内容而
   * `page` 仍是 3 —— 用户看到**页码与数据不匹配**；② 页 1 结束时 `loading`
   * 置回 false，**页 3 还在飞**，表格提前撤掉加载态。
   * 序号让「只有最后一次请求」能写数据、能关 loading，与 `use-tree-virtual` 的
   * `lazyRequestSeq` 同源。
   */
  async function query(extraParams?: Record<string, unknown>): Promise<void> {
    const seq = ++querySeq;
    loading.value = true;
    try {
      const params = buildParams(extraParams);
      const result = await api.list(params);
      if (seq !== querySeq) return;
      data.value = result.data;
      total.value = result.total;
      onSuccess?.(result);
    } catch (error) {
      if (seq !== querySeq) return;
      crudLogger.error("[useCrudPage] Query failed:", error);
      data.value = [];
      total.value = 0;
      onError?.(error as Error);
    } finally {
      // 过期请求不关 loading：更新的那次仍在飞，加载态必须留给它。
      if (seq === querySeq) loading.value = false;
    }
  }

  /**
   * 重置筛选条件并查询
   */
  async function reset(): Promise<void> {
    Object.keys(filterValues).forEach((key) => {
      delete filterValues[key];
    });
    // 从快照再克隆一次：筛选值若是数组 / 对象，恢复后仍须与快照隔离，
    // 否则下一次原地修改会继续污染基线。
    Object.assign(filterValues, deepClone(initialFiltersSnapshot));
    page.value = 1;
    await query();
  }

  /**
   * 处理分页变更
   *
   * 参数类型是 `number`，`NaN` / `0` / 负数 / 小数全部合法，而它们会**原样进
   * 请求参数**：分页器的边界状态（末页时点「下一页」算出越界值、清空页码框）
   * 会把 `page: NaN`（JSON 序列化为 `null`）或 `page: -3` 发给后端。
   * 与 `use-table-data-pipeline` 的 `handlePageSizeChange` 同口径钳制。
   */
  function handlePageChange(newPage: number): void {
    page.value = Number.isFinite(newPage) && newPage >= 1 ? Math.floor(newPage) : 1;
    void query();
  }

  /** 处理每页条数变更（归一规则同 `handlePageChange`，回落归一后的默认页长） */
  function handlePageSizeChange(newPageSize: number): void {
    pageSize.value =
      Number.isFinite(newPageSize) && newPageSize >= 1
        ? Math.floor(newPageSize)
        : safeDefaultPageSize;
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
