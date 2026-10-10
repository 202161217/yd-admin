/**
 * useTableProxy — Server-side data fetching for YdTable
 *
 * Handles automatic AJAX lifecycle: page/sort/filter changes trigger queries.
 * Maps response fields, manages loading state, supports autoLoad and debounce.
 */
import { ref, watch, onMounted, onUnmounted, type Ref, type ComputedRef } from "vue";
import type {
  ProxyConfig,
  ProxyQueryParams,
  SortState,
  FilterState,
} from "../components/data-display/table/types";
import type { TableRow } from "../types";

// ============================================================
// Types
// ============================================================

export interface UseTableProxyOptions {
  /** Proxy configuration (undefined = proxy mode disabled) */
  proxyConfig: Ref<ProxyConfig | undefined>;
  /** Current page ref (shared with data pipeline) */
  currentPage: Ref<number>;
  /** Page size ref (shared with data pipeline) */
  localPageSize: Ref<number>;
  /** Sort states from useTableSort */
  sortStates: ComputedRef<SortState[]> | Ref<SortState[]>;
  /** Filter states from useTableFilter */
  filterStates: ComputedRef<Record<string, FilterState>>;
  /** Setter for internal data (sets the table's shallowRef) */
  setData: (rows: TableRow[]) => void;
  /** Setter for total count (drives pagination display) */
  setTotal: (total: number) => void;
  /** 代理数据加载成功后回调（data + 远端返回的总条数） */
  onLoaded?: (data: TableRow[], total: number) => void;
}

export interface UseTableProxyReturn {
  /** Whether a proxy query is in flight */
  proxyLoading: Ref<boolean>;
  /** Total count from the last proxy response */
  proxyTotal: Ref<number>;
  /** Manually trigger a data fetch (e.g., for refresh button) */
  loadData: () => Promise<void>;
}

// ============================================================
// Helpers
// ============================================================

/** Resolve a response field to its value */
function resolveField<T>(
  response: unknown,
  field: string | ((res: unknown) => T) | undefined,
  fallback: T,
): T {
  if (!field) return fallback;
  if (typeof field === "function") return field(response);
  if (typeof response === "object" && response !== null && field in response) {
    return (response as Record<string, unknown>)[field] as T;
  }
  return fallback;
}

// ============================================================
// Composable
// ============================================================

export function useTableProxy(options: UseTableProxyOptions): UseTableProxyReturn {
  const {
    proxyConfig,
    currentPage,
    localPageSize,
    sortStates,
    filterStates,
    setData,
    setTotal,
    onLoaded,
  } = options;

  const proxyLoading = ref(false);
  const proxyTotal = ref(0);
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * 请求序号：每次发起 +1，`await` 之后比对，用于丢弃「已被更新的请求取代」的旧响应。
   *
   * 没有它时，慢的旧请求会覆盖新请求的结果（用户翻到第 3 页，第 2 页的响应后到 →
   * 界面停在第 2 页的数据上）。卸载时也靠 +1 让在途请求失效。
   */
  let requestSeq = 0;

  async function loadData() {
    const config = proxyConfig.value;
    if (!config) return;

    const seq = ++requestSeq;

    const params: ProxyQueryParams = {
      page: currentPage.value,
      pageSize: localPageSize.value,
      sorts: sortStates.value,
      filters: filterStates.value,
    };

    proxyLoading.value = true;
    try {
      const response = await config.ajax.query(params);
      // 已被更新的请求取代 → 整批丢弃，不写数据也不写 total
      if (seq !== requestSeq) return;

      const resolvedData = resolveField(response, config.response?.list, []) as TableRow[];
      const resolvedTotal = resolveField(response, config.response?.total, 0);

      // Set data into the table's internal storage
      setData(resolvedData);
      proxyTotal.value = resolvedTotal;
      setTotal(resolvedTotal);
      onLoaded?.(resolvedData, resolvedTotal);
    } catch (error) {
      // 旧请求的失败不该刷屏（它已被取代，用户看不到那次结果）
      if (seq !== requestSeq) return;
      console.error("[YdTable Proxy] query failed:", error);
    } finally {
      // ⚠️ finally 里也必须判 seq：否则被丢弃的旧请求会关掉**新请求**的 loading
      // （旧请求先返回时界面会闪一下「加载完成」，而新请求其实还在飞）
      if (seq === requestSeq) proxyLoading.value = false;
    }
  }

  function debouncedLoad() {
    const delay = proxyConfig.value?.debounce ?? 0;
    if (debounceTimer) clearTimeout(debounceTimer);
    if (delay > 0) {
      debounceTimer = setTimeout(loadData, delay);
    } else {
      void loadData();
    }
  }

  // Auto-query on page / page-size / sort / filter changes.
  //
  // ⚠️ `currentPage` 与 `localPageSize` 必须合并成**一个** watcher：
  // `use-table-data-pipeline` 的 `handlePageSizeChange` 会先写 `localPageSize`
  // 再**同步**写 `currentPage = 1`。拆成两个 watcher 时，同一 tick 会各触发一次，
  // 发出两次**参数完全相同**的请求。合并后 Vue 的批处理只回调一次。
  watch([currentPage, localPageSize], debouncedLoad);
  watch(sortStates, debouncedLoad, { deep: true });
  watch(filterStates, debouncedLoad, { deep: true });

  // Auto-load on mount
  onMounted(() => {
    if (proxyConfig.value?.autoLoad) {
      void loadData();
    }
  });

  // 卸载清理：清掉待触发的防抖计时器；并让在途请求的结果失效（seq 不再匹配），
  // 避免往已销毁组件的状态里写数据。
  onUnmounted(() => {
    if (debounceTimer) clearTimeout(debounceTimer);
    requestSeq++;
  });

  return {
    proxyLoading,
    proxyTotal,
    loadData,
  };
}
