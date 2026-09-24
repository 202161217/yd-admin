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

  /** Initialize expand state from defaultExpandAll */
  function initExpandState() {
    if (resolvedConfig.value.defaultExpandAll) {
      expandAll();
    }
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
