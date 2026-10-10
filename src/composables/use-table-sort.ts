import { computed, ref } from "vue";
import type { ComputedRef, Ref } from "vue";
import type {
  SortState,
  Column,
  SortMethod,
  SortConfig,
} from "../components/data-display/table/types";
import type { TableRow } from "../types";

/** 默认排序循环顺序；`null` = 取消排序 */
const DEFAULT_SORT_ORDERS: Array<"asc" | "desc" | null> = ["asc", "desc", null];

/** 循环中的首个可排序方向（跳过 `null`；全为 `null` 时回落 `asc`） */
function firstSortOrder(orders: Array<"asc" | "desc" | null>): "asc" | "desc" {
  for (const order of orders) {
    if (order !== null) return order;
  }
  return "asc";
}

/**
 * 在循环顺序里取下一个状态。
 * 当前值不在循环里时从第一项重新开始（保证任何输入都能继续循环）。
 */
function nextSortOrder(
  orders: Array<"asc" | "desc" | null>,
  current: "asc" | "desc" | null,
): "asc" | "desc" | null {
  const index = orders.indexOf(current);
  if (index < 0) return orders[0] ?? null;
  return orders[(index + 1) % orders.length] ?? null;
}

export interface TableSortEmit {
  (e: "sort", key: string, order: "asc" | "desc" | null): void;
  (e: "sort-change", sortStates: SortState[]): void;
}

export interface UseTableSortReturn {
  sortStates: Ref<SortState[]>;
  sortedKeys: ComputedRef<string[]>;
  sortOrders: ComputedRef<Record<string, string>>;
  sortPriorities: ComputedRef<Record<string, number>>;
  sortedData: ComputedRef<TableRow[]>;
  handleSort: (key: string, event?: MouseEvent) => void;
  sortBy: (key: string, order: "asc" | "desc") => void;
  clearSort: () => void;
  isColumnSorted: (key: string) => boolean;
  getSortOrder: (key: string) => "asc" | "desc" | null;
}

export function useTableSort(
  getDataSource: () => TableRow[],
  isRemote: () => boolean,
  emit: TableSortEmit,
  getColumns?: () => Column[],
  /**
   * 排序配置读取器（`sortConfig`）。
   *
   * ⚠️ 必须是 getter 而不是裸对象：setup 里解构裸对象拿到的是**快照**，
   * 父组件之后换掉 `orders` / `multiple` 就看不到了。
   */
  getSortConfig?: () => SortConfig | undefined,
): UseTableSortReturn {
  const sortStates = ref<SortState[]>([]);

  /** 远程排序 = 表级 remote，或 `sortConfig.remote` */
  const isRemoteSort = () => isRemote() || getSortConfig?.()?.remote === true;

  /** 解析生效的排序循环顺序（空数组视为未配置） */
  function resolveSortOrders(): Array<"asc" | "desc" | null> {
    const orders = getSortConfig?.()?.orders;
    return orders && orders.length > 0 ? orders : DEFAULT_SORT_ORDERS;
  }

  const sortedKeys = computed(() => sortStates.value.map((s) => s.key));

  const sortOrders = computed(() => {
    const map: Record<string, string> = {};
    for (const s of sortStates.value) map[s.key] = s.order || "asc";
    return map;
  });

  const sortPriorities = computed(() => {
    const map: Record<string, number> = {};
    for (const s of sortStates.value) map[s.key] = s.priority;
    return map;
  });

  // Find the sortMethod for a column key
  function findColumn(key: string): Column | undefined {
    if (!getColumns) return undefined;
    const columns = getColumns();
    // Search in flat + children
    function find(cols: Column[]): Column | undefined {
      for (const col of cols) {
        if (col.key === key) return col;
        if (col.children?.length) {
          const found = find(col.children);
          if (found) return found;
        }
      }
      return undefined;
    }
    return find(columns);
  }

  function getSortMethodForKey(key: string): SortMethod | undefined {
    return findColumn(key)?.sortMethod;
  }

  /** 该列是否声明了 `multipleSortable`（点击时不清理其它列的排序） */
  function isColumnMultipleSortable(key: string): boolean {
    return findColumn(key)?.multipleSortable === true;
  }

  // Default comparison with locale-aware string handling
  function defaultCompare(a: TableRow, b: TableRow, key: string): number {
    const valA = a[key];
    const valB = b[key];
    if (valA == null && valB == null) return 0;
    if (valA == null) return -1;
    if (valB == null) return 1;
    if (typeof valA === "string" && typeof valB === "string") {
      return valA.localeCompare(valB, undefined, { sensitivity: "base", numeric: true });
    }
    if (valA < valB) return -1;
    if (valA > valB) return 1;
    return 0;
  }

  // Cache for sorted data to avoid unnecessary array copies
  let _cachedDataSource: TableRow[] | null = null;
  let _cachedSortStates: SortState[] | null = null;
  let _cachedSortedData: TableRow[] | null = null;

  const sortedData = computed(() => {
    const dataSource = getDataSource();
    const currentSortStates = sortStates.value;

    // Fast path: check if both data source and sort states are unchanged
    if (
      dataSource === _cachedDataSource &&
      currentSortStates === _cachedSortStates &&
      _cachedSortedData !== null
    ) {
      return _cachedSortedData;
    }

    if (isRemoteSort()) {
      _cachedDataSource = dataSource;
      _cachedSortStates = currentSortStates;
      _cachedSortedData = [...dataSource];
      return _cachedSortedData;
    }

    if (currentSortStates.length === 0) {
      _cachedDataSource = dataSource;
      _cachedSortStates = currentSortStates;
      _cachedSortedData = [...dataSource];
      return _cachedSortedData;
    }

    // 先把每个排序列的自定义 sortMethod 解析一次（每个 key 只查一次列树）。
    // ⚠️ 不能在比较器内调用 `getSortMethodForKey`：它要递归遍历 `columns`，
    // 而比较器会被调用 ~n·log n 次 → 整体退化为 O(n·log n × 列数)。
    const customSortMethods = new Map<string, SortMethod>();
    for (const state of currentSortStates) {
      if (!state.key || state.order === null) continue;
      const customSort = getSortMethodForKey(state.key);
      if (customSort) customSortMethods.set(state.key, customSort);
    }

    const data = [...dataSource];
    data.sort((a, b) => {
      for (const state of currentSortStates) {
        if (!state.key || state.order === null) continue;

        // 查表（O(1)），不再遍历列树
        const customSort = customSortMethods.get(state.key);
        let result: number;
        if (customSort) {
          result = customSort(a, b);
        } else {
          result = defaultCompare(a, b, state.key);
        }

        if (result !== 0) return state.order === "asc" ? result : -result;
      }
      return 0;
    });

    _cachedDataSource = dataSource;
    _cachedSortStates = currentSortStates;
    _cachedSortedData = data;
    return data;
  });

  /**
   * 点击表头推进排序状态。
   *
   * - 多列模式（追加/更新该列，不动其它列）的判定，三者取或：
   *   ① `sortConfig.multiple === true`（表级恒开）；② 该列 `multipleSortable: true`；
   *   ③ 按住 `Shift`。否则为单列模式（**替换**整个排序列表）。
   * - 循环顺序由 `sortConfig.orders` 决定（默认 `["asc", "desc", null]`），
   *   `null` = 取消排序（把该列移出排序列表）。
   */
  function handleSort(key: string, event?: MouseEvent) {
    const isMultiSort =
      getSortConfig?.()?.multiple === true ||
      event?.shiftKey === true ||
      isColumnMultipleSortable(key);
    const orders = resolveSortOrders();
    const existingIndex = sortStates.value.findIndex((s) => s.key === key);

    if (existingIndex < 0) {
      const entry: SortState = {
        key,
        order: firstSortOrder(orders),
        priority: isMultiSort ? sortStates.value.length + 1 : 1,
      };
      sortStates.value = isMultiSort ? [...sortStates.value, entry] : [entry];
    } else {
      const next = nextSortOrder(orders, sortStates.value[existingIndex]!.order);
      sortStates.value =
        next === null
          ? sortStates.value.filter((_, i) => i !== existingIndex)
          : sortStates.value.map((s, i) => (i === existingIndex ? { ...s, order: next } : s));
    }

    sortStates.value = sortStates.value.map((s, i) => ({ ...s, priority: i + 1 }));

    const currentOrder = sortStates.value.find((s) => s.key === key)?.order ?? null;
    emit("sort", key, currentOrder);
    emit("sort-change", sortStates.value);
  }

  function sortBy(key: string, order: "asc" | "desc") {
    sortStates.value = [{ key, order, priority: 1 }];
    emit("sort", key, order);
    emit("sort-change", sortStates.value);
  }

  function clearSort() {
    sortStates.value = [];
    emit("sort-change", []);
  }

  function isColumnSorted(key: string): boolean {
    return sortStates.value.some((s) => s.key === key && s.order !== null);
  }

  function getSortOrder(key: string): "asc" | "desc" | null {
    const state = sortStates.value.find((s) => s.key === key);
    return state?.order || null;
  }

  return {
    sortStates,
    sortedKeys,
    sortOrders,
    sortPriorities,
    sortedData,
    handleSort,
    sortBy,
    clearSort,
    isColumnSorted,
    getSortOrder,
  };
}
