/**
 * useTableDataPipeline — Data computation pipeline for YdTable
 *
 * Chains sort → filter → pagination (or tree flat → display),
 * producing `filteredData`, `total`, `totalPages`, and `displayData`.
 */

import { computed, ref, watch } from "vue";
import type { ComputedRef, Ref } from "vue";
import type { FilterState, FilterMethod, TreeConfig } from "../components/data-display/table/types";
import type { TableRow } from "../types";
import {
  hasDateRangeConstraint,
  matchDateFilter,
  resolveDateRange,
  stringifyCellValue,
} from "./table-date-value.js";
import type { ResolvedDateRange } from "./table-date-value.js";

// ============================================================
// Types
// ============================================================

/**
 * 为每个 `filterMethod` 函数分配一个稳定的自增 id，用作筛选结果缓存键的一部分。
 *
 * ⚠️ 不能直接把函数拼进缓存键：`String(fn)` 恒为 `"function () { ... }"` 之类，
 * 不同函数会互相撞车，导致「换了 filterMethod 却命中旧缓存」。
 * WeakMap 不持有强引用，函数被回收后 id 一并释放。
 */
let filterMethodSeq = 0;
const filterMethodIds = new WeakMap<object, number>();

function filterMethodToken(fn: FilterMethod | undefined): string {
  if (!fn) return "-";
  let id = filterMethodIds.get(fn);
  if (id === undefined) {
    id = ++filterMethodSeq;
    filterMethodIds.set(fn, id);
  }
  return `#${id}`;
}

/**
 * 嵌套树（`transform: false`）的**深度筛选**。
 *
 * 保留规则（对齐 vxe-table `XEUtils.searchTree` + `original`、默认 `isEvery: false`）：
 * - 节点**自身命中** → 整棵子树原样保留，且返回**原对象**（零拷贝）；
 * - 自身未命中、但**有后代命中** → 保留，并挂上剪枝后的子数组（**浅拷贝**，不改用户数据）；
 * - 其余 → 丢弃。
 *
 * ⚠️ 与「浅层筛选」的差别**只在判定深度**：浅层只看根节点，本函数看每一层。
 * ⚠️ 用**显式栈后序遍历**而非递归：树深由用户数据决定，递归在深链上会爆栈
 *    （与 `useTableTree.flatData` / `collectAllParentKeys` 同一取舍）。
 */
function filterNestedDeep(
  nodes: TableRow[],
  match: (row: TableRow) => boolean,
  childrenField: string,
): TableRow[] {
  type Frame = {
    /** 本帧负责的节点（根帧为 `null`） */
    node: TableRow | null;
    /** 父节点收集保留结果用的数组 */
    parentOut: TableRow[] | null;
    list: TableRow[];
    i: number;
    out: TableRow[];
  };

  const result: TableRow[] = [];
  const stack: Frame[] = [{ node: null, parentOut: null, list: nodes, i: 0, out: result }];

  while (stack.length > 0) {
    const frame = stack[stack.length - 1]!;
    if (frame.i >= frame.list.length) {
      stack.pop();
      // 收尾：子层处理完毕，决定父节点去留（根帧无需收尾）
      if (frame.node !== null && frame.out.length > 0) {
        frame.parentOut!.push({ ...frame.node, [childrenField]: frame.out });
      }
      continue;
    }

    const node = frame.list[frame.i++]!;
    if (match(node)) {
      // 命中 → 整棵子树保留（原对象）
      frame.out.push(node);
      continue;
    }
    const children = node[childrenField] as TableRow[] | undefined;
    if (!children || children.length === 0) continue;
    stack.push({ node, parentOut: frame.out, list: children, i: 0, out: [] });
  }

  return result;
}

/**
 * 扁平树（`transform: true`）的**深度筛选**。
 *
 * 行之间靠 `rowField` / `parentField` 串成树。保留规则与嵌套版一致：
 * 自身命中 → 保留；有后代命中 → 作为**路径**保留；自身命中 → **整棵子树**保留。
 *
 * 全程只读（父链 / 子链都走 Map 索引），不修改用户数据；输出**保持输入顺序**，
 * 由后续的 `buildTreeFromFlat` 按 `parentField` 重建树。
 *
 * ⚠️ 两个 visited 集合（`keep.has` / `seen`）兼作**破环**：`parentField` 成环时
 *    （`buildTreeFromFlat` 同样要处理）不会死循环。
 */
function filterFlatDeep(
  rows: TableRow[],
  match: (row: TableRow) => boolean,
  rowField: string,
  parentField: string,
): TableRow[] {
  const keyOf = (row: TableRow) => row[rowField] as string | number;
  const parentKeyOf = (row: TableRow) => row[parentField] as string | number | undefined | null;

  const byKey = new Map<string | number, TableRow>();
  for (const row of rows) byKey.set(keyOf(row), row);

  const selfMatch = new Set<string | number>();
  for (const row of rows) if (match(row)) selfMatch.add(keyOf(row));
  if (selfMatch.size === 0) return [];

  // ① 命中节点的**整棵子树**保留（与嵌套版「命中即保子树」同源）
  const childrenOf = new Map<string | number, (string | number)[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const pk = parentKeyOf(row);
    if (pk === undefined || pk === null || pk === key) continue; // 自引用不成边
    let list = childrenOf.get(pk);
    if (!list) {
      list = [];
      childrenOf.set(pk, list);
    }
    list.push(key);
  }
  const keep = new Set<string | number>(selfMatch);
  const queue: (string | number)[] = [...selfMatch];
  while (queue.length > 0) {
    const k = queue.pop()!;
    for (const child of childrenOf.get(k) ?? []) {
      if (keep.has(child)) continue;
      keep.add(child);
      queue.push(child);
    }
  }

  // ② 命中节点的**祖先链**保留（路径）。`keep.has(pk)` 时可直接停下：
  //    该祖先已被标记 ⇒ 它自身的祖先链必然也已标记（它要么自身命中，
  //    要么是某个命中节点的后代 ⇒ 其祖先全在 keep 内）。
  for (const k of selfMatch) {
    let pk = byKey.has(k) ? parentKeyOf(byKey.get(k)!) : undefined;
    const seen = new Set<string | number>();
    while (pk !== undefined && pk !== null) {
      if (seen.has(pk)) break;
      seen.add(pk);
      if (keep.has(pk)) break;
      keep.add(pk);
      const parentRow = byKey.get(pk);
      if (!parentRow) break;
      pk = parentKeyOf(parentRow);
    }
  }

  return rows.filter((row) => keep.has(keyOf(row)));
}

interface UseTableDataPipelineOptions {
  /** Shared internal mutable data ref (owned by the caller) */
  internalData: Ref<TableRow[]>;
  /** Remote mode flag */
  remote: ComputedRef<boolean>;
  /** Pagination enabled flag */
  pagination: ComputedRef<boolean>;
  /** Page size prop value */
  pageSize: number;
  /** Tree config (truthy = tree mode, no pagination)；`filterDeep` 决定筛选是否深入子层 */
  treeConfig: ComputedRef<TreeConfig | undefined>;
  /** Flattened tree data (from useTableTree) */
  treeFlatData: ComputedRef<TableRow[]>;
  /** Sorted data from sort composable */
  sortedData: ComputedRef<TableRow[]>;
  /** Filter states from filter composable */
  filterStates: ComputedRef<Record<string, FilterState>>;
  /**
   * 解析某个列 key 的自定义筛选方法（列级 `Column.filterMethod` 优先，表级兜底）。
   * 返回 `undefined` 表示该列没有自定义方法，走内置匹配。
   */
  getFilterMethod?: (key: string) => FilterMethod | undefined;
  /**
   * Remote total **引用**（不是快照）。
   *
   * ⚠️ 传 `someComputed.value` 会在 setup 时把值冻结成普通 number：远程请求返回后
   * `props.total` / `proxyTotal` 再变，`total` / `totalPages` 也不会重算 → 分页器
   * 页数停在初始值、`handlePageChange` 用陈旧 `totalPages` 拦截合法翻页。
   */
  remoteTotal: Ref<number>;
  /** External currentPage ref (optional - if provided, enables external control) */
  externalCurrentPage?: Ref<number>;
  /** External pageSize ref (optional - if provided, enables external control) */
  externalPageSize?: Ref<number>;
}

export interface UseTableDataPipelineReturn {
  /** Filtered data (after sort, before pagination) */
  filteredData: ComputedRef<TableRow[]>;
  /** Total row count (filtered or remote) */
  total: ComputedRef<number>;
  /** Total pages */
  totalPages: ComputedRef<number>;
  /** Final display data (after pagination) */
  displayData: ComputedRef<TableRow[]>;
  /** Current page (1-indexed) */
  currentPage: Ref<number>;
  /** Local page size (may change via size changer) */
  localPageSize: Ref<number>;
  /** Pagination handler */
  handlePageChange: (page: number) => void;
  /** Page size change handler */
  handlePageSizeChange: (size: number) => void;
}

// ============================================================
// Composable
// ============================================================

export function useTableDataPipeline(
  options: UseTableDataPipelineOptions,
  emitUpdate: (e: "update:currentPage", page: number) => void,
  emitPageSizeUpdate: (e: "update:currentPageSize", size: number) => void,
): UseTableDataPipelineReturn {
  // Use external refs if provided, otherwise create internal refs
  const currentPage = options.externalCurrentPage ?? ref(1);
  const localPageSize = options.externalPageSize ?? ref(options.pageSize);

  // ==================== Filtered Data ====================

  /**
   * 筛选结果缓存。
   *
   * ⚠️ 这是**语义要求**而非微优化：保证 `filteredData.value` 的数组**引用**在
   * 「筛选键 + 排序结果身份」不变时不变 —— 消费方有
   * `watch(filteredData, () => treeCtx.initExpandState())`，而 `watch` 默认按 `Object.is`
   * 比较，重算返回新数组会让树的展开状态反复重置。
   *
   * ⚠️ 写入在 `computed` getter 内是**有意**的：闭包变量每实例一份（无跨实例 / 跨 SSR 泄漏）、
   * `computed` 求值同步（无并发交错）、缓存只保证「相同输入 → 同一引用」不参与语义判断。
   * 论证与判别器测试见 `REFERENCE.md` / `tests/use-table-data-pipeline.test.ts`。
   */
  let _lastFilterKey = "";
  let _lastSortedData: TableRow[] | null = null;
  let _cachedFilteredData: TableRow[] | null = null;

  const filteredData = computed(() => {
    if (options.remote.value) return options.sortedData.value;

    const activeFilters = Object.values(options.filterStates.value).filter((f) => {
      if (f.type === "select") return f.selectedValues && f.selectedValues.length > 0;
      if (f.type === "number") {
        if (f.min !== undefined || f.max !== undefined) return true;
        return f.value !== undefined && f.value !== "";
      }
      if (f.type === "text") return f.value !== undefined && f.value !== "";
      // ⚠️ 日期筛选只认 `dateRange`，且判定必须与匹配器**同源**（共用
      //    `hasDateRangeConstraint`）。若这里仍按 `value` 判定，会出现
      //    「闸门说激活、而匹配器不读 `value`」的错位：空转一整轮逐行扫描却过滤不掉任何行。
      if (f.type === "date") return hasDateRangeConstraint(f.dateRange);
      return false;
    });

    if (activeFilters.length === 0) {
      const newData = options.sortedData.value;
      _lastFilterKey = "";
      _lastSortedData = newData;
      if (_cachedFilteredData !== newData) {
        _cachedFilteredData = newData;
      }
      return newData;
    }

    // 解析每个激活筛选列的自定义方法（列级优先 / 表级兜底）。
    // ⚠️ 每个 filter 只解析一次：下面的行扫描会逐行调用 `matchesFilter`，
    //    若在扫描内部重新解析，会退化成 O(行数 × 列树遍历)。
    const methodByKey = new Map<string, FilterMethod>();
    for (const f of activeFilters) {
      const method = options.getFilterMethod?.(f.key);
      if (method) methodByKey.set(f.key, method);
    }

    // ⚠️ 树形筛选口径必须进缓存键：`filterDeep` / `transform` / 三个字段名
    //    都改变「哪些行保留」的结果，只改它们而不改筛选值会命中旧缓存
    //    （与下面 filterMethod 身份令牌、dateRange 同类）。
    const treeCfg = options.treeConfig.value;
    const deepKey =
      treeCfg?.filterDeep === true
        ? `deep:${treeCfg.transform === true ? "flat" : "nested"}:${treeCfg.childrenField ?? "children"}:${treeCfg.rowField ?? "id"}:${treeCfg.parentField ?? "parentId"}`
        : "deep:off";

    // Create stable cache key from active filter values
    // ⚠️ 必须带上 filterMethod 的**身份令牌**：筛选值不变但方法换了函数引用时，
    //    若键里没有方法身份，会命中旧缓存返回上一次的结果。
    // ⚠️ 整段用 `JSON.stringify` 结构化序列化，**不用 `:` / `|` 拼接**：
    //    分隔符会被筛选值本身包含而撞键（如 key=`a` value=`b:contains` 与
    //    key=`a:b` value=`contains` 拼出同一字符串）→ 命中旧缓存、静默返回上一次结果。
    //    既有 dateRange 分支本就是 JSON.stringify，这里把全部类型统一成同一口径。
    const filterKey = `${deepKey}|${JSON.stringify(
      activeFilters.map((f) => {
        const token = filterMethodToken(methodByKey.get(f.key));
        if (f.type === "select") return [f.key, "select", f.selectedValues ?? [], token];
        if (f.type === "number") {
          return [f.key, "number", f.min ?? null, f.max ?? null, f.value ?? null, token];
        }
        if (f.type === "date") return [f.key, "date", f.dateRange ?? null, token];
        return [f.key, f.type, f.value ?? null, f.operator || "contains", token];
      }),
    )}`;

    const currentSortedData = options.sortedData.value;

    // Fast path: check if filter key and sorted data are unchanged
    if (
      filterKey === _lastFilterKey &&
      currentSortedData === _lastSortedData &&
      _cachedFilteredData !== null
    ) {
      return _cachedFilteredData;
    }

    // 日期边界**每个筛选列只解析一次**（与上面的 `methodByKey` 同理，且必须在
    // fast-path 之后 —— 缓存命中时不该白解析）。逐行扫描里再解析会退化成
    // O(行数 × 边界数) 次正则 + `Date` 构造 + `toLocalDayKey` 字符串拼接。
    const dateRangeByKey = new Map<string, ResolvedDateRange>();
    for (const f of activeFilters) {
      if (f.type === "date") dateRangeByKey.set(f.key, resolveDateRange(f.dateRange));
    }

    // Per-row scan predicate. Replicates the original per-filter semantics for the
    // non-select types (text substring / number range / date calendar-day range),
    // unless the column has a custom `filterMethod` — which short-circuits everything.
    const matchesFilter = (row: TableRow, filter: FilterState): boolean => {
      // 自定义方法最高优先级：存在即整体短路该列的内置匹配
      const custom = methodByKey.get(filter.key);
      if (custom) return custom(row[filter.key], row) === true;

      const cellValue = row[filter.key];
      // ⚠️ 字符串化 / 数值转换**只在对应分支内**做：本谓词逐行调用，放在开头无条件求值会让
      //    「只启用 number / date 筛选」时每行白做一次 `String()`（对象则 `JSON.stringify`）。
      //    可失败的断言见 `tests/table-data-pipeline-hotpath.test.ts`。

      if (filter.type === "number") {
        const numValue = cellValue != null ? Number(cellValue) : NaN;
        if (filter.min !== undefined && (isNaN(numValue) || numValue < filter.min)) return false;
        if (filter.max !== undefined && (isNaN(numValue) || numValue > filter.max)) return false;
        if (
          filter.value !== undefined &&
          filter.value !== "" &&
          filter.min === undefined &&
          filter.max === undefined
        ) {
          const filterNum = Number(filter.value);
          if (isNaN(numValue) || numValue !== filterNum) return false;
        }
        return true;
      }
      if (filter.type === "text") {
        const strValue = stringifyCellValue(cellValue);
        const filterStr = String(filter.value).toLowerCase();
        const operator = filter.operator || "contains";
        switch (operator) {
          case "contains":
            return strValue.toLowerCase().includes(filterStr);
          case "equals":
            return strValue.toLowerCase() === filterStr;
          case "startsWith":
            return strValue.toLowerCase().startsWith(filterStr);
          case "endsWith":
            return strValue.toLowerCase().endsWith(filterStr);
          default:
            return true;
        }
      }
      if (filter.type === "date") {
        // 日期语义比较（本地日历日 / 毫秒）收敛在 table-date-value.ts；
        // 不再做 `strValue.includes(String(filter.value))` —— 那会因字面格式
        // 不同而失配（`2026-1-1` vs `2026-01-01`），又会因 `"1"` 这类值假命中。
        // 边界已在扫描前按列解析好（`dateRangeByKey`），此处不再解析。
        return matchDateFilter(cellValue, dateRangeByKey.get(filter.key)!);
      }
      return true;
    };

    // ── 深度筛选（树模式 + `TreeConfig.filterDeep`）────────────────────────
    // ⚠️ 必须在这里短路，且**在 select 倒排索引之前**：倒排索引只覆盖「扁平行集合」，
    //    而深度筛选要按父子关系判定保留 —— 索引对它没有意义，先建就是白建。
    // ⚠️ 谓词必须与下面的扁平行扫描**同源**（同一个 `matchesFilter`）：两处各写一份
    //    会出现「深度筛选留下 A、浅层扫描留下 B」的口径漂移。
    if (treeCfg?.filterDeep === true) {
      const rowMatches = (row: TableRow) => activeFilters.every((f) => matchesFilter(row, f));
      const deepResult =
        treeCfg.transform === true
          ? filterFlatDeep(
              currentSortedData,
              rowMatches,
              treeCfg.rowField ?? "id",
              treeCfg.parentField ?? "parentId",
            )
          : filterNestedDeep(currentSortedData, rowMatches, treeCfg.childrenField ?? "children");
      _lastFilterKey = filterKey;
      _lastSortedData = currentSortedData;
      _cachedFilteredData = deepResult;
      return deepResult;
    }

    // Split active filters:
    // - `select` **且没有自定义方法** = 精确值集合匹配，可用倒排索引加速；
    // - 其余（number/text/date，以及任何带 filterMethod 的列，含 select 类型）
    //   必须逐行扫描 —— 自定义方法语义由用户函数决定，索引化会改变行为。
    const isIndexableSelect = (f: FilterState) =>
      f.type === "select" &&
      !!f.selectedValues &&
      f.selectedValues.length > 0 &&
      !methodByKey.has(f.key);

    const selectFilters = activeFilters.filter(isIndexableSelect);
    const scanFilters = activeFilters.filter((f) => !isIndexableSelect(f));
    const hasScan = scanFilters.length > 0;
    const rowCount = currentSortedData.length;

    // ---------------------------------------------------------
    // Inverted index (select only): 列 -> 值 -> 命中「行下标」集合
    //
    // 索引把 currentSortedData 的「行下标」映射到该行在对应列上的单元格值。
    // 因为下标是相对 currentSortedData 的位置，一旦 data / 输入源变化导致
    // sortedData 产生全新数组引用，本 computed 会重跑，因此这里总会重建索引；
    // 而当 fast-path 缓存命中（引用未变）时直接返回缓存结果，不会用到过期索引。
    // 索引键用 Map 的 SameValueZero 比较，与原先 Set.has 的成员比较语义完全一致。
    // ---------------------------------------------------------
    const selectIndex = new Map<string, Map<string | number, Set<number>>>();
    if (selectFilters.length > 0) {
      for (const f of selectFilters) {
        if (!selectIndex.has(f.key)) selectIndex.set(f.key, new Map());
      }
      for (let pos = 0; pos < rowCount; pos++) {
        const row = currentSortedData[pos];
        if (row === undefined) continue;
        for (const f of selectFilters) {
          const valueMap = selectIndex.get(f.key)!;
          let positions = valueMap.get(row[f.key] as string | number);
          if (!positions) {
            positions = new Set<number>();
            valueMap.set(row[f.key] as string | number, positions);
          }
          positions.add(pos);
        }
      }
    }

    // Each select filter → the set of row positions matching ANY selected value
    // (union across values), i.e. the same OR-within-a-filter semantics as before.
    const selectPositionSets: Set<number>[] = [];
    for (const f of selectFilters) {
      const valueMap = selectIndex.get(f.key)!;
      const positions = new Set<number>();
      for (const v of f.selectedValues!) {
        const hits = valueMap.get(v);
        if (hits) for (const p of hits) positions.add(p);
      }
      selectPositionSets.push(positions);
    }

    const intersectSets = (a: Set<number>, b: Set<number>): Set<number> => {
      const out = new Set<number>();
      const [small, big] = a.size <= b.size ? [a, b] : [b, a];
      for (const v of small) if (big.has(v)) out.add(v);
      return out;
    };

    let result: TableRow[];

    if (selectFilters.length === 0) {
      // No indexable select filters → fall back to the original scan over every row.
      result = currentSortedData.filter((row) => scanFilters.every((f) => matchesFilter(row, f)));
    } else {
      // Combined candidate = rows passing ALL select filters (AND across filters,
      // union within each filter). Order preserved by scanning positions ascending.
      let candidate: Set<number> = selectPositionSets[0]!;
      for (let i = 1; i < selectPositionSets.length; i++) {
        candidate = intersectSets(candidate, selectPositionSets[i]!);
      }

      if (!hasScan) {
        // All active filters are select → pure set membership, no per-row scan.
        result = [];
        for (let pos = 0; pos < rowCount; pos++) {
          const row = currentSortedData[pos];
          if (row !== undefined && candidate.has(pos)) result.push(row);
        }
      } else {
        // Mixed → intersect select candidates with per-row scan checks.
        result = [];
        for (let pos = 0; pos < rowCount; pos++) {
          if (!candidate.has(pos)) continue;
          const row = currentSortedData[pos];
          if (row === undefined) continue;
          if (scanFilters.every((f) => matchesFilter(row, f))) result.push(row);
        }
      }
    }

    _lastFilterKey = filterKey;
    _lastSortedData = currentSortedData;
    _cachedFilteredData = result;
    return result;
  });

  // ==================== Total / Pagination ====================

  /**
   * 有效页长：异常输入（0 / 负数 / NaN / 小数）一律钳制为 ≥1 的整数。
   *
   * ⚠️ 这不是「把 0 当缺省回落默认值」：页长 0 时 `totalPages` 会算出 NaN、
   *    `slice(start, start + 0)` 恒返回空数组 → 整表静默空白。除数为 0 无定义，
   *    钳制是 domain 约束。
   */
  const effectivePageSize = computed(() => {
    const size = localPageSize.value;
    if (!Number.isFinite(size) || size < 1) return 1;
    return Math.floor(size);
  });

  const total = computed(() => {
    if (options.remote.value) return options.remoteTotal.value;
    return filteredData.value.length;
  });

  const totalPages = computed(() => Math.max(1, Math.ceil(total.value / effectivePageSize.value)));

  const displayData = computed(() => {
    if (options.treeConfig.value) return options.treeFlatData.value;
    if (options.remote.value) return filteredData.value;
    if (!options.pagination.value) return filteredData.value;
    // ⚠️ 页码越界时夹到最后一页再切片：受控模式下父组件可能给出超出范围的
    //    currentPage，直接切会得到一张静默空表（只夹切片，不改受控状态）。
    const lastPage = Math.max(1, totalPages.value);
    const page = Math.min(Math.max(1, currentPage.value), lastPage);
    const start = (page - 1) * effectivePageSize.value;
    return filteredData.value.slice(start, start + effectivePageSize.value);
  });

  // 当前页越界回收（**仅非受控**）：筛选 / 删行 / 改页长后 totalPages 变小，
  // currentPage 可能停在超出范围的页上 → 静默空表。
  // 受控时（externalCurrentPage 存在）由父组件决定页码，内部不写。
  //
  // ⚠️ watch 源必须是**廉价信号**（页码 / 页长 / 排序结果 / 筛选状态 / 远程总数），
  //    不能直接 watch `filteredData` 或 `totalPages`：`watch` 在**创建时即求值数据源**，
  //     那会把整轮筛选扫描提前到 setup 期间跑掉 —— 曾因此一次打破两个惰性守卫
  //     （`table-date-filter-resolve-once` 的「未读就不解析日期边界」、
  //       `table-data-pipeline-hotpath` 的「clear 后再读才计数」）。
  //     回调里再读 `totalPages`（惰性）即可，命中缓存时不重复扫描。
  watch(
    [
      currentPage,
      localPageSize,
      () => options.sortedData.value,
      () => options.filterStates.value,
      () => options.remoteTotal.value,
    ],
    () => {
      if (options.externalCurrentPage) return;
      const lastPage = Math.max(1, totalPages.value);
      if (currentPage.value > lastPage) {
        currentPage.value = lastPage;
        emitUpdate("update:currentPage", lastPage);
      }
    },
    { flush: "post" },
  );

  // ==================== Page Handlers ====================

  function handlePageChange(page: number) {
    if (page < 1 || page > totalPages.value) return;
    currentPage.value = page;
    emitUpdate("update:currentPage", page);
  }

  function handlePageSizeChange(newPageSize: number) {
    // 与 effectivePageSize 同口径钳制，避免把 0/负数写进状态
    const size = Number.isFinite(newPageSize) && newPageSize >= 1 ? Math.floor(newPageSize) : 1;
    localPageSize.value = size;
    currentPage.value = 1;
    emitPageSizeUpdate("update:currentPageSize", size);
    emitUpdate("update:currentPage", 1);
  }

  return {
    filteredData,
    total,
    totalPages,
    displayData,
    currentPage,
    localPageSize,
    handlePageChange,
    handlePageSizeChange,
  };
}
