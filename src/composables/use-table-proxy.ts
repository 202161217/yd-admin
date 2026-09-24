/**
 * useTableProxy — Server-side data fetching for YdTable
 *
 * Handles automatic AJAX lifecycle: page/sort/filter changes trigger queries.
 * Maps response fields, manages loading state, supports autoLoad and debounce.
 */
import { ref, watch, onMounted, type Ref, type ComputedRef } from "vue";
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
  const { proxyConfig, currentPage, localPageSize, sortStates, filterStates, setData, setTotal } =
    options;

  const proxyLoading = ref(false);
  const proxyTotal = ref(0);
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  async function loadData() {
    const config = proxyConfig.value;
    if (!config) return;

    const params: ProxyQueryParams = {
      page: currentPage.value,
      pageSize: localPageSize.value,
      sorts: sortStates.value,
      filters: filterStates.value,
    };

    proxyLoading.value = true;
    try {
      const response = await config.ajax.query(params);
      const resolvedData = resolveField(response, config.response?.list, []) as TableRow[];
      const resolvedTotal = resolveField(response, config.response?.total, 0);

      // Set data into the table's internal storage
      setData(resolvedData);
      proxyTotal.value = resolvedTotal;
      setTotal(resolvedTotal);
    } catch (error) {
      console.error("[YdTable Proxy] query failed:", error);
    } finally {
      proxyLoading.value = false;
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

  // Auto-query on page/sort/filter changes
  watch(currentPage, debouncedLoad);
  watch(localPageSize, () => {
    // Reset to page 1 when page size changes (data pipeline handles this,
    // but we need to trigger the query after the pipeline resets the page)
    void loadData();
  });
  watch(sortStates, debouncedLoad, { deep: true });
  watch(filterStates, debouncedLoad, { deep: true });

  // Auto-load on mount
  onMounted(() => {
    if (proxyConfig.value?.autoLoad) {
      void loadData();
    }
  });

  return {
    proxyLoading,
    proxyTotal,
    loadData,
  };
}
