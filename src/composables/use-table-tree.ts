import { ref, computed, type Ref, type ComputedRef } from "vue";
import type { TreeConfig } from "../components/data-display/table/types";
import type { TableRow } from "../types";

export interface UseTableTreeReturn {
  treeConfig: ComputedRef<TreeConfig>;
  expandedKeys: Ref<Set<string | number>>;
  flatData: ComputedRef<TableRow[]>;
  toggleExpand: (row: TableRow) => void;
  expandAll: () => void;
  collapseAll: () => void;
  initExpandState: () => void;
  getIndent: (level: number) => number;
}

export function useTableTree(
  data: Ref<TableRow[]>,
  treeConfig: Ref<TreeConfig | undefined>,
): UseTableTreeReturn {
  const expandedKeys = ref<Set<string | number>>(new Set());

  const resolvedConfig = computed<TreeConfig>(() => ({
    childrenField: "children",
    rowField: "id",
    indent: 20,
    defaultExpandAll: false,
    expandIcon: "expand-right",
    expandIconSize: 14,
    ...treeConfig.value,
  }));

  /** Flatten tree data into a level-aware list using iterative DFS */
  const flatData = computed<TableRow[]>(() => {
    const cfg = resolvedConfig.value;
    const childrenField = cfg.childrenField!;
    const rowField = cfg.rowField!;
    const keys = expandedKeys.value;
    const result: TableRow[] = [];

    // Iterative DFS with explicit stack to avoid stack overflow
    type StackFrame = {
      node: TableRow;
      level: number;
      parentKey: string | number | undefined;
    };
    const stack: StackFrame[] = [];

    // Push root nodes in reverse order so LIFO produces correct forward order
    for (let i = data.value.length - 1; i >= 0; i--) {
      stack.push({ node: data.value[i]!, level: 0, parentKey: undefined });
    }

    while (stack.length > 0) {
      const { node, level, parentKey } = stack.pop()!;
      const key = node[rowField] as string | number;
      const children = (node[childrenField] as TableRow[] | undefined) ?? [];
      const isLeaf = children.length === 0;
      const expanded = keys.has(key);

      result.push({
        ...node,
        _treeLevel: level,
        _treeParentKey: parentKey,
        _treeIsLeaf: isLeaf,
        _treeExpanded: expanded,
      });

      // Push children in reverse order so LIFO produces correct forward order
      if (expanded && !isLeaf) {
        for (let i = children.length - 1; i >= 0; i--) {
          stack.push({ node: children[i]!, level: level + 1, parentKey: key });
        }
      }
    }

    return result;
  });

  function toggleExpand(row: TableRow) {
    const key = row[resolvedConfig.value.rowField!] as string | number;
    const next = new Set(expandedKeys.value);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    expandedKeys.value = next;
  }

  function expandAll() {
    const cfg = resolvedConfig.value;
    const rowField = cfg.rowField!;
    const childrenField = cfg.childrenField!;
    const keys = new Set<string | number>();

    // Iterative DFS to collect all parent keys
    const stack: TableRow[][] = [data.value];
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

    expandedKeys.value = keys;
  }

  function collapseAll() {
    expandedKeys.value = new Set();
  }

  /**
   * `defaultExpandAll` 是否已经落定（只应用一次）。
   *
   * ⚠️ 不能在「数据还空着」时就落定：异步加载的树数据在 `onMounted` 那一刻通常
   * 还是 `[]`，`expandAll()` 会收集到空集合 → 展开态静默为空，之后数据到达也不会
   * 再展开（`defaultExpandAll` 看起来「声明了但不生效」）。
   * 因此改为「**首次拿到非空数据**时才落定」。
   */
  let expandInitialized = false;

  /** Initialize expand state from defaultExpandAll */
  function initExpandState() {
    if (expandInitialized) return;
    // 数据未到达：不落定，等下一次数据变化
    if (data.value.length === 0) return;
    // 未开启 `defaultExpandAll`：同样不落定 —— 保留「之后开启仍可生效」的余地，
    // 且与历史行为一致（历史实现下本函数对 false 恒为空转）。
    if (!resolvedConfig.value.defaultExpandAll) return;
    expandAll();
    expandInitialized = true;
  }

  /** Indent (px) for a given tree level */
  function getIndent(level: number): number {
    return level * (resolvedConfig.value.indent ?? 20);
  }

  return {
    treeConfig: resolvedConfig,
    expandedKeys,
    flatData,
    toggleExpand,
    expandAll,
    collapseAll,
    initExpandState,
    getIndent,
  };
}
