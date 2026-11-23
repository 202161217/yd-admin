import { computed, ref, watch } from "vue";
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
  /**
   * 表级 `sortMethod` 读取器 —— 列级 `Column.sortMethod` 的**兜底**。
   *
   * 解析顺序：列的 `sortMethod` → 本读取器 → 内置 `defaultCompare`。
   * ⚠️ 必须是 getter：父组件运行时换函数要能立刻生效（裸值会固化成快照）。
   */
  getGlobalSortMethod?: () => SortMethod | undefined,
): UseTableSortReturn {
  const sortStates = ref<SortState[]>([]);

  /** 远程排序 = 表级 remote，或 `sortConfig.remote` */
  const isRemoteSort = () => isRemote() || getSortConfig?.()?.remote === true;

  /** 解析生效的排序循环顺序（空数组视为未配置） */
  function resolveSortOrders(): Array<"asc" | "desc" | null> {
    const orders = getSortConfig?.()?.orders;
    return orders && orders.length > 0 ? orders : DEFAULT_SORT_ORDERS;
  }

  /**
   * 多列排序的**优先级时序**是否按「点击先后」。
   *
   * `chronological !== false`（含未配置）→ 按点击先后 = **本仓历史行为**；
   * `false` → 按列在表格中的左右顺序（对齐 vxe-table 的默认值）。
   * ⚠️ 判据用 `!== false`（「默认开」惯例），不用真值判断。
   */
  function resolveChronological(): boolean {
    return getSortConfig?.()?.chronological !== false;
  }

  /**
   * 点击先后（key 序列）。
   *
   * ⚠️ 必须有它：`chronological: false` 会把 `sortStates` 排成「列顺序」，
   * 此时**点击先后这个信息就从数组顺序里丢失了** —— 运行时把 `chronological` 翻回
   * `true` 就没法还原。故点击先后单独存一份。
   */
  const clickSeq = ref<string[]>([]);

  /** 排不进的 key 一律垫底（`Infinity - Infinity = NaN` 会让比较器失效，故用大整数） */
  const UNRANKED = Number.MAX_SAFE_INTEGER;

  /** 列在表格中的**左右顺序**（DFS 前序）→ key → 序号。取不到列树时返回空表。 */
  function columnIndexMap(): Map<string, number> {
    const map = new Map<string, number>();
    if (!getColumns) return map;
    let i = 0;
    const walk = (cols: Column[]) => {
      for (const col of cols) {
        if (col.key !== undefined && col.key !== null && col.key !== "") {
          map.set(String(col.key), i++);
        }
        if (col.children?.length) walk(col.children);
      }
    };
    walk(getColumns());
    return map;
  }

  /**
   * 把状态排成**生效顺序**并重排 `priority`。
   *
   * - `chronological !== false`（默认）→ 按 `clickSeq`（点击先后，= 历史行为）；
   * - `false` → 按列在表格中的左右顺序。
   *
   * ⚠️ 顺序与 `priority` **都没变时返回同一引用** —— `sortedData` 的 fast-path 靠
   * `sortStates` 的引用相等短路，每次返回新数组会让它恒失效（O1 的既有约束）。
   */
  function applySortOrder(states: SortState[]): SortState[] {
    if (states.length <= 1) {
      return states.length === 1 && states[0]!.priority !== 1
        ? [{ ...states[0]!, priority: 1 }]
        : states;
    }
    const chrono = resolveChronological();
    const colIdx = chrono ? null : columnIndexMap();
    const seq = clickSeq.value;
    const rank = (key: string): number => {
      if (chrono) {
        const i = seq.indexOf(key);
        return i < 0 ? UNRANKED : i;
      }
      return colIdx!.get(key) ?? UNRANKED;
    };
    const ordered = [...states].sort((a, b) => rank(a.key) - rank(b.key));
    const unchanged = ordered.every((s, i) => s === states[i] && s.priority === i + 1);
    if (unchanged) return states;
    return ordered.map((s, i) => (s.priority === i + 1 ? s : { ...s, priority: i + 1 }));
  }

  /**
   * 列左右顺序的**签名**（DFS 前序的 key 序列，用 `|` 连接）。
   *
   * ⚠️ 为什么需要它：`chronological: false` 的优先级取自「列的左右顺序」，
   * 而列顺序**会被拖拽重排**（`column-reorder` 由父组件受控重排 `columns`）。
   * 没有这条 watch，重排后优先级会**停在旧列序上**，要等下一次点击才生效 ——
   * 正是本仓最忌讳的「声明了但不生效」。
   *
   * ⚠️ 为什么用**签名**而不是 `getColumns()` 的引用：父组件若**原地**重排
   * （`splice` / `sort` / 换元素），数组引用不变 → 直接 watch 引用会**漏掉**。
   */
  const columnOrderSignature = computed(() => [...columnIndexMap().keys()].join("|"));

  /**
   * 运行时切换 `chronological`（或**列左右顺序变化**）→ 立即按新口径重排既有排序状态。
   *
   * ⚠️ 没有它，`chronological` 只在**下一次点击**才生效，而优先级角标（`sortPriorities`）
   * 与实际排序顺序会不一致 —— 正是本仓最忌讳的「声明了但不生效」。
   *
   * ⚠️ 列序变化这条在 `chronological !== false` 下是**无害的**：`applySortOrder`
   * 按点击先后取序、根本不读列，顺序与名次都没变时返回**同一引用** → 不触发重渲染。
   */
  watch([() => getSortConfig?.()?.chronological, columnOrderSignature], () => {
    sortStates.value = applySortOrder(sortStates.value);
  });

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

  /**
   * 解析某列的排序比较方法：**列级 `Column.sortMethod` 优先，表级 `sortMethod` 兜底**。
   *
   * ⚠️ 调用方（`sortedData` 的预解析循环）只允许**每个 key 调用一次** ——
   * 它内部要遍历列树；放进比较器会退化成 O(n·log n × 列数)。
   */
  function getSortMethodForKey(key: string): SortMethod | undefined {
    return findColumn(key)?.sortMethod ?? getGlobalSortMethod?.();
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
  let _cachedRemote = false;
  let _cachedMethods: Array<[string, SortMethod | undefined]> = [];
  let _cachedSortedData: TableRow[] | null = null;

  const sortedData = computed(() => {
    const dataSource = getDataSource();
    const currentSortStates = sortStates.value;
    const remote = isRemoteSort();

    /**
     * ⚠️ 比较器必须在缓存判定**之前**解析，并作为缓存键的一部分。
     *
     * 旧实现只比对 `dataSource` 与 `sortStates` 两个引用，于是有两件事同时失效：
     * ① 父组件运行时替换列的 `sortMethod`（或表级 `sortMethod`）后，排序状态没变、
     *    数据也没变 ⇒ 命中快速路径返回**旧顺序**，表格看起来「换了方法不生效」；
     * ② computed 在快速路径上从不读取 `getColumns()`，列变化连重算都不触发。
     * 实测：把 `asc` 的 `sortMethod` 换成 `desc` 后仍返回 `a,b,c`。
     *
     * 每个 key 只解析一次（要递归遍历列树），结果同时供缓存比对与比较器查表使用。
     */
    const resolvedMethods: Array<[string, SortMethod | undefined]> = [];
    for (const state of currentSortStates) {
      if (!state.key || state.order === null) continue;
      resolvedMethods.push([state.key, getSortMethodForKey(state.key)]);
    }

    const sameMethods =
      resolvedMethods.length === _cachedMethods.length &&
      resolvedMethods.every(
        ([key, method], i) => _cachedMethods[i]?.[0] === key && _cachedMethods[i]?.[1] === method,
      );

    // Fast path: data, sort states, resolved comparators and remote flag all unchanged
    if (
      dataSource === _cachedDataSource &&
      currentSortStates === _cachedSortStates &&
      remote === _cachedRemote &&
      sameMethods &&
      _cachedSortedData !== null
    ) {
      return _cachedSortedData;
    }

    _cachedDataSource = dataSource;
    _cachedSortStates = currentSortStates;
    _cachedRemote = remote;
    _cachedMethods = resolvedMethods;

    if (remote) {
      _cachedSortedData = [...dataSource];
      return _cachedSortedData;
    }

    if (currentSortStates.length === 0) {
      _cachedSortedData = [...dataSource];
      return _cachedSortedData;
    }

    const customSortMethods = new Map<string, SortMethod>();
    for (const [key, method] of resolvedMethods) {
      if (method) customSortMethods.set(key, method);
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
   * - 多列时的**优先级时序**由 `sortConfig.chronological` 决定（默认按点击先后，
   *   `false` 时按列的左右顺序），统一交给 `applySortOrder` 落地。
   */
  function handleSort(key: string, event?: MouseEvent) {
    const isMultiSort =
      getSortConfig?.()?.multiple === true ||
      event?.shiftKey === true ||
      isColumnMultipleSortable(key);
    const orders = resolveSortOrders();
    const existingIndex = sortStates.value.findIndex((s) => s.key === key);

    if (existingIndex < 0) {
      // ⚠️ **先写 `clickSeq` 再调 `applySortOrder`** —— 后者正是按点击先后取序。
      //    单列模式直接覆盖（不是 push）：否则上一轮的残留 key 会把名次算歪。
      clickSeq.value = isMultiSort ? [...clickSeq.value.filter((k) => k !== key), key] : [key];
      const entry: SortState = { key, order: firstSortOrder(orders), priority: 1 };
      sortStates.value = isMultiSort ? [...sortStates.value, entry] : [entry];
    } else {
      const next = nextSortOrder(orders, sortStates.value[existingIndex]!.order);
      if (next === null) {
        clickSeq.value = clickSeq.value.filter((k) => k !== key);
        sortStates.value = sortStates.value.filter((_, i) => i !== existingIndex);
      } else {
        // 已排序列只换方向：**不动它在点击序里的名次**（否则每点一次方向就掉到末位）。
        if (!clickSeq.value.includes(key)) clickSeq.value = [...clickSeq.value, key];
        sortStates.value = sortStates.value.map((s, i) =>
          i === existingIndex ? { ...s, order: next } : s,
        );
      }
    }

    // 数组顺序即**生效顺序**（`sortedData` 按数组顺序逐列比较），`priority` 只是角标。
    // 两者都由 `applySortOrder` 统一重排，避免「角标 1、实际第 2 顺位」这种不一致。
    sortStates.value = applySortOrder(sortStates.value);

    const currentOrder = sortStates.value.find((s) => s.key === key)?.order ?? null;
    emit("sort", key, currentOrder);
    emit("sort-change", sortStates.value);
  }

  function sortBy(key: string, order: "asc" | "desc") {
    clickSeq.value = [key];
    sortStates.value = applySortOrder([{ key, order, priority: 1 }]);
    emit("sort", key, order);
    emit("sort-change", sortStates.value);
  }

  function clearSort() {
    clickSeq.value = [];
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
