import { computed, type Ref } from "vue";
import { flattenTree } from "../utils/tree-utils";

/**
 * useTreeData 的内部树节点模型。
 *
 * @remarks 与 `src/types/data.ts` 的 `TreeNode<T>` 同名不同义、**刻意不收口**：
 * 这里把 key 锁定为 string 并携带 `level`，是拍平/过滤算法的内部约束；
 * 若别名到通用版（key: string | number）会放宽 useTreeData 的公开签名，
 * 迫使内部 Set<string> 全部放宽。
 */
export interface TreeNode {
  key: string;
  title: string;
  children?: TreeNode[];
  disabled?: boolean;
  isLeaf?: boolean;
  level?: number;
}

export interface FlatNode extends TreeNode {
  level: number;
}

export function useTreeData(
  treeData: Ref<TreeNode[]>,
  expandedKeys: Ref<string[]>,
  searchText: Ref<string>,
  filterable: Ref<boolean>,
) {
  const flatNodes = computed(() => flattenTree(treeData.value, new Set(expandedKeys.value)));

  function filterNodes(nodes: TreeNode[], query: string): TreeNode[] {
    const result: TreeNode[] = [];
    for (const node of nodes) {
      // `title` 在类型上是必填 string，但 JS 消费者与后端回填的数据常常缺字段；
      // 裸 `.toLowerCase()` 抛 TypeError（Vue 吞进 errorHandler），
      // 实测树搜索后**整棵候选树消失**。同族 `use-search.ts` 的 `node.label?.toLowerCase()` 同口径。
      const titleMatch = String(node.title ?? "")
        .toLowerCase()
        .includes(query);
      const children = node.children ? filterNodes(node.children, query) : [];
      if (titleMatch || children.length > 0) {
        result.push({
          ...node,
          children: children.length > 0 ? children : node.children,
        });
      }
    }
    return result;
  }

  /**
   * Collect all ancestor keys from a filtered tree so that flattenTree
   * expands every parent that contains a matching descendant.
   */
  function collectAncestorKeys(nodes: TreeNode[]): Set<string> {
    const keys = new Set<string>();
    function walk(nodeList: TreeNode[]) {
      for (const node of nodeList) {
        // If this node has children in the filtered result, it must be expanded
        if (node.children && node.children.length > 0) {
          keys.add(node.key);
          walk(node.children);
        }
      }
    }
    walk(nodes);
    return keys;
  }

  const filteredNodes = computed(() => {
    if (!filterable.value || !searchText.value) return flatNodes.value;
    const query = searchText.value.toLowerCase();
    const filtered = filterNodes(treeData.value, query);
    // Merge user-expanded keys with ancestor keys from filtered results
    // so that all matching nodes are visible in the flat list
    const searchExpandedKeys = new Set([...expandedKeys.value, ...collectAncestorKeys(filtered)]);
    return flattenTree(filtered, searchExpandedKeys);
  });

  function hasChildren(node: TreeNode): boolean {
    return !!(node.children && node.children.length > 0) && node.isLeaf !== true;
  }

  return {
    flatNodes,
    filteredNodes,
    hasChildren,
  };
}
