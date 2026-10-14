import { ref, computed, type Ref, type ComputedRef } from "vue";
import type { TreeConfig, TreeExpandChangeParams } from "../components/data-display/table/types";
import type { TableRow } from "../types";

/** `tree-expand-change` 派发器（组件注入，同 `useTableExpand` 的 emit 参数范式） */
export type TreeExpandEmit = (e: "tree-expand-change", params: TreeExpandChangeParams) => void;

/** 懒加载取到子节点后的写回回调（由组件实现：把 children 挂到 parent 上） */
export type TreeLoadChildrenHandler = (parent: TableRow, children: TableRow[]) => void;

export interface UseTableTreeReturn {
  treeConfig: ComputedRef<TreeConfig>;
  /** **生效**的展开集：受控取 prop，非受控取内部状态 */
  expandedKeys: ComputedRef<Set<string | number>>;
  /** 是否受控（`treeConfig.expandRowKeys !== undefined`） */
  isExpandControlled: ComputedRef<boolean>;
  flatData: ComputedRef<TableRow[]>;
  toggleExpand: (row: TableRow) => void;
  expandAll: () => void;
  collapseAll: () => void;
  initExpandState: () => void;
}

/**
 * 扁平数据 → 树（`treeConfig.transform`）。不改用户数据（节点是浅拷贝）。
 * 容错：无父字段 / 父不存在 / 自引用 → 根；父链成环 → 断一条边（否则展开后 DFS 死循环）。
 */
function buildTreeFromFlat(
  rows: TableRow[],
  rowField: string,
  parentField: string,
  childrenField: string,
): TableRow[] {
  const entries: { node: TableRow; parentKey: unknown }[] = [];
  const keyToNode = new Map<string | number, TableRow>();
  /** 父链（破环时会被改写：被断的边置 `undefined` → 该节点提升为根） */
  const parentOf = new Map<string | number, string | number | undefined>();

  for (const row of rows) {
    const key = row[rowField] as string | number;
    const node: TableRow = { ...row, [childrenField]: [] };
    keyToNode.set(key, node);
    parentOf.set(key, row[parentField] as string | number | undefined);
    entries.push({ node, parentKey: row[parentField] });
  }

  // 破环：三色标记（1 = 本次路径上，2 = 已确认无环），每个环只断一条边。
  const state = new Map<string | number, 1 | 2>();
  for (const { node } of entries) {
    const start = node[rowField] as string | number;
    if (state.get(start) === 2) continue;
    const path: (string | number)[] = [];
    let cur: string | number | undefined = start;
    while (cur !== undefined && cur !== null) {
      const st = state.get(cur);
      if (st === 2) break;
      if (st === 1) {
        parentOf.set(cur, undefined);
        break;
      }
      state.set(cur, 1);
      path.push(cur);
      cur = parentOf.get(cur);
    }
    for (const k of path) state.set(k, 2);
  }

  const roots: TableRow[] = [];
  for (const e of entries) {
    const pk = parentOf.get(e.node[rowField] as string | number);
    const parent = pk === undefined || pk === null ? undefined : keyToNode.get(pk);
    if (!parent || parent === e.node) roots.push(e.node);
    else (parent[childrenField] as TableRow[]).push(e.node);
  }
  return roots;
}

export function useTableTree(
  data: Ref<TableRow[]>,
  treeConfig: Ref<TreeConfig | undefined>,
  emit: TreeExpandEmit,
  /** 懒加载取到子节点后的写回回调；不传 = 不支持懒加载（`lazy` 只影响叶子判定） */
  onLoadChildren?: TreeLoadChildrenHandler,
): UseTableTreeReturn {
  /** 非受控模式的展开状态来源；受控模式下**从不写入** */
  const internalExpandedKeys = ref<Set<string | number>>(new Set());

  /** 懒加载进行中的行 key（并发去重 + 供模板显示 loading） */
  const loadingKeys = ref<Set<string | number>>(new Set());

  /**
   * 懒加载失败只警告一次 —— **按实例去重**。
   *
   * ⚠️ 去重标记必须是**实例级**状态：模块级单例会让「页面 A 的表格加载失败过一次」
   * 之后，页面 B 的同名告警**永远不再出现**（第一个实例把标个烧掉了），
   * 而两个表格的失败是两件独立的事。
   */
  let warnedLoadFailed = false;
  function warnLoadFailed(error?: unknown) {
    if (warnedLoadFailed) return;
    warnedLoadFailed = true;
    console.warn(
      "[YdTable] treeConfig.loadMethod 未返回数组或执行失败，该节点的子节点未加载。",
      error ?? "",
    );
  }

  const resolvedConfig = computed<TreeConfig>(() => ({
    childrenField: "children",
    rowField: "id",
    indent: 20,
    defaultExpandAll: false,
    expandIcon: "expand-right",
    expandIconSize: 14,
    parentField: "parentId",
    showLine: false,
    ...treeConfig.value,
  }));
  // ⚠️ 判据必须 `!== undefined`：显式传 `[]` = 「受控且全折叠」，与「没传」（非受控）是两种语义，
  //    真值判断会把 `[]` 误判成「没传」。
  const isExpandControlled = computed(() => resolvedConfig.value.expandRowKeys !== undefined);

  /**
   * 树根集合：`transform` 关闭即原始数据（零拷贝），开启时按 `parentField` 构建。
   * ⚠️ `flatData` 与 `collectAllParentKeys` 必须共用它 —— 只改渲染会让 `expandAll()`
   * 收集的 key 与真正渲染的树对不上。
   */
  const treeRoots = computed<TableRow[]>(() => {
    const cfg = resolvedConfig.value;
    if (!cfg.transform) return data.value;
    return buildTreeFromFlat(
      data.value,
      cfg.rowField!,
      cfg.parentField ?? "parentId",
      cfg.childrenField!,
    );
  });

  /** 生效展开集（computed 有备忘 → 不会每次访问都新建 Set） */
  const expandedKeys = computed<Set<string | number>>(() =>
    isExpandControlled.value
      ? new Set(resolvedConfig.value.expandRowKeys ?? [])
      : internalExpandedKeys.value,
  );

  /** Flatten tree data into a level-aware list using iterative DFS */
  const flatData = computed<TableRow[]>(() => {
    const cfg = resolvedConfig.value;
    const childrenField = cfg.childrenField!;
    const rowField = cfg.rowField!;
    const keys = expandedKeys.value;
    const roots = treeRoots.value;
    const lazy = resolvedConfig.value.lazy === true;
    const showLine = cfg.showLine === true;
    const loading = loadingKeys.value;
    const result: TableRow[] = [];

    // Iterative DFS with explicit stack to avoid stack overflow
    type StackFrame = {
      node: TableRow;
      level: number;
      parentKey: string | number | undefined;
      /** 连接线标记（长度 = `level`）：逐层「该层祖先是否还有后续兄弟」 */
      lineFlags: boolean[];
    };
    const stack: StackFrame[] = [];

    // Push root nodes in reverse order so LIFO produces correct forward order
    for (let i = roots.length - 1; i >= 0; i--) {
      stack.push({ node: roots[i]!, level: 0, parentKey: undefined, lineFlags: [] });
    }

    while (stack.length > 0) {
      const { node, level, parentKey, lineFlags } = stack.pop()!;
      const key = node[rowField] as string | number;
      const rawChildren = node[childrenField] as TableRow[] | undefined;
      const children = rawChildren ?? [];
      // 懒加载下 `childrenField` 为 `undefined` = 「尚未加载」→ **不是叶子**（要留住展开图标）；
      // 已加载的空数组 `[]` 才是叶子。关闭懒加载时 `undefined` 照旧按叶子处理（历史行为）。
      const isLeaf = rawChildren !== undefined ? children.length === 0 : !lazy;
      const expanded = keys.has(key);

      const row: TableRow = {
        ...node,
        _treeLevel: level,
        _treeParentKey: parentKey,
        _treeIsLeaf: isLeaf,
        _treeExpanded: expanded,
      };
      // ⚠️ 只在开启懒加载时挂 `_treeLoading`：非懒加载路径的输出保持原样，
      //    避免给既有用例的「整行深比较」带来无谓的字段变化。
      if (lazy) row._treeLoading = loading.has(key);
      // 同理：连接线标记只在 `showLine` 时挂。
      if (showLine) row._treeLineFlags = lineFlags;
      result.push(row);

      // Push children in reverse order so LIFO produces correct forward order
      if (expanded && !isLeaf) {
        for (let i = children.length - 1; i >= 0; i--) {
          // 子节点的标记 = 父的标记 ++ 「自己是否还有后续兄弟」（末位即本行的 ├ / └ 依据）
          const childFlags = [...lineFlags, i < children.length - 1];
          stack.push({
            node: children[i]!,
            level: level + 1,
            parentKey: key,
            lineFlags: childFlags,
          });
        }
      }
    }

    return result;
  });

  /**
   * 收集所有非叶子节点的 key（迭代 DFS，避免递归爆栈）。
   * ⚠️ 懒加载下**未加载**的节点不在结果里 —— `expandAll()` 只能展开已加载的节点。
   */
  function collectAllParentKeys(): Set<string | number> {
    const cfg = resolvedConfig.value;
    const rowField = cfg.rowField!;
    const childrenField = cfg.childrenField!;
    const keys = new Set<string | number>();

    const stack: TableRow[][] = [treeRoots.value];
    while (stack.length > 0) {
      const nodes = stack.pop()!;
      for (const node of nodes) {
        const key = node[rowField] as string | number;
        const children = (node[childrenField] as TableRow[] | undefined) ?? [];
        if (children.length > 0) {
          keys.add(key);
          stack.push(children);
        }
      }
    }

    return keys;
  }

  /**
   * 懒加载：展开一个**尚未加载**的节点时取子节点并写回。
   *
   * - 已加载（`childrenField` 是数组，含 `[]`）→ 直接返回，不重复请求；
   * - 同一节点并发点击 → `loadingKeys` 去重，只发一次请求；
   * - 失败 / 非数组 → 只警告一次，节点按「无子节点」处理（不抛、不阻塞展开）。
   *
   * ⚠️ 与展开状态**正交**：受控模式下 `toggleExpand` 只派发事件，但取数照常进行
   * （父组件可能随后把该 key 写进 `expandRowKeys`）。
   */
  function loadLazyChildren(key: string | number, row: TableRow) {
    const cfg = resolvedConfig.value;
    if (cfg.lazy !== true || !cfg.loadMethod || !onLoadChildren) return;
    if (row[cfg.childrenField!] !== undefined) return;
    if (loadingKeys.value.has(key)) return;

    loadingKeys.value = new Set(loadingKeys.value).add(key);
    Promise.resolve()
      .then(() => cfg.loadMethod!(row))
      .then((children) => {
        if (Array.isArray(children)) onLoadChildren(row, children);
        else warnLoadFailed();
      })
      .catch((error: unknown) => warnLoadFailed(error))
      .finally(() => {
        const next = new Set(loadingKeys.value);
        next.delete(key);
        loadingKeys.value = next;
      });
  }

  function toggleExpand(row: TableRow) {
    const key = row[resolvedConfig.value.rowField!] as string | number;
    loadLazyChildren(key, row);
    const next = new Set(expandedKeys.value);
    const willExpand = !next.has(key);
    if (willExpand) {
      next.add(key);
    } else {
      next.delete(key);
    }
    // 受控：只上报，不写内部状态
    if (!isExpandControlled.value) internalExpandedKeys.value = next;
    emit("tree-expand-change", { row, expanded: willExpand, expandedKeys: [...next] });
  }

  function expandAll() {
    const keys = collectAllParentKeys();
    if (!isExpandControlled.value) internalExpandedKeys.value = keys;
    emit("tree-expand-change", { row: null, expanded: true, expandedKeys: [...keys] });
  }

  function collapseAll() {
    if (!isExpandControlled.value) internalExpandedKeys.value = new Set();
    emit("tree-expand-change", { row: null, expanded: false, expandedKeys: [] });
  }

  /**
   * `defaultExpandAll` 落定（只应用一次）。
   *
   * ⚠️ 数据还空着时不落定：异步树的 `data` 在挂载时是 `[]`，展开全部会收集到空集合 →
   * 之后数据到达也不再展开（「声明了但不生效」）。
   * ⚠️ 受控时直接返回：展开集由 `expandRowKeys` 唯一决定，`defaultExpandAll` 参与即「两个来源打架」。
   */
  let expandInitialized = false;

  /** Initialize expand state from defaultExpandAll */
  function initExpandState() {
    if (expandInitialized) return;
    // 数据未到达：不落定，等下一次数据变化
    if (treeRoots.value.length === 0) return;
    // 受控模式：展开集只由 `expandRowKeys` 决定
    if (isExpandControlled.value) return;
    // 未开启 `defaultExpandAll`：同样不落定 —— 保留「之后开启仍可生效」的余地
    if (!resolvedConfig.value.defaultExpandAll) return;
    // ⚠️ 直接写内部状态而**不**走 `expandAll()`：初始化不是用户操作，不应派发事件。
    internalExpandedKeys.value = collectAllParentKeys();
    expandInitialized = true;
  }

  return {
    treeConfig: resolvedConfig,
    expandedKeys,
    isExpandControlled,
    flatData,
    toggleExpand,
    expandAll,
    collapseAll,
    initExpandState,
  };
}
