/**
 * 通用树工具函数
 * Tree utility functions
 *
 * 统一项目中分散的树遍历/查找/展开逻辑
 * 所有树操作函数的 childrenKey 默认为 "children"
 */

// ========== 查找 ==========

/**
 * Build a Map<key, node> for O(1) lookups.
 * Call once and cache the result when performing multiple lookups on the same tree.
 * @param nodes 节点数组
 * @param childrenKey 子节点字段名（默认 "children"）
 */
export function buildNodeMap<T extends { key?: string; children?: T[] }>(
  nodes: T[],
  childrenKey: keyof T = "children",
): Map<string, T> {
  const map = new Map<string, T>();
  const stack: T[] = [...nodes];
  while (stack.length > 0) {
    const node = stack.pop()!;
    if (node.key != null) map.set(node.key, node);
    const children = node[childrenKey] as T[] | undefined;
    if (children && children.length > 0) {
      for (let i = children.length - 1; i >= 0; i--) {
        stack.push(children[i]!);
      }
    }
  }
  return map;
}

/**
 * 迭代查找树节点（深度优先）
 * @param nodes 节点数组
 * @param key 查找的目标 key
 * @param childrenKey 子节点字段名（默认 "children"）
 */
export function findNode<T extends { key?: string; children?: T[] }>(
  nodes: T[],
  key: string,
  childrenKey: keyof T = "children",
): T | undefined {
  const stack: T[] = [...nodes];
  while (stack.length > 0) {
    const node = stack.pop()!;
    if (node.key === key) return node;
    const children = node[childrenKey] as T[] | undefined;
    if (children && children.length > 0) {
      for (let i = children.length - 1; i >= 0; i--) {
        stack.push(children[i]!);
      }
    }
  }
  return undefined;
}

/**
 * 迭代查找树节点，返回节点的完整路径（包含父节点）
 * Uses a parentMap to avoid per-node array allocation — O(n) time, O(n) space
 * instead of O(n×depth) from array spreading at each level.
 * @param nodes 节点数组
 * @param key 查找的目标 key
 * @param childrenKey 子节点字段名
 * @returns 从根到目标节点的路径数组
 */
export function findNodePath<T extends { key?: string; children?: T[] }>(
  nodes: T[],
  key: string,
  childrenKey: keyof T = "children",
): T[] {
  // Build parent map + node map in a single pass
  const parentMap = new Map<string, string>();
  const nodeMap = new Map<string, T>();
  const stack: T[] = [...nodes];
  let found: T | undefined;

  while (stack.length > 0) {
    const node = stack.pop()!;
    if (node.key != null) {
      nodeMap.set(node.key, node);
      if (node.key === key) {
        found = node;
        // Don't break — continue to build complete parent map for other lookups
      }
    }
    const children = node[childrenKey] as T[] | undefined;
    if (children && children.length > 0) {
      for (let i = children.length - 1; i >= 0; i--) {
        const child = children[i]!;
        if (child.key != null && node.key != null) {
          parentMap.set(child.key, node.key);
        }
        stack.push(child);
      }
    }
  }

  if (!found || found.key == null) return [];

  // Reconstruct path by walking up the parent map.
  // `""` 是合法 key（与 buildNodeMap / buildParentMap 的口径一致），
  // 真值判据 `while (current)` 会在空串祖先处截断，返回残缺路径。
  const path: T[] = [];
  let current: string | undefined = found.key;
  while (current !== undefined) {
    const node = nodeMap.get(current);
    if (!node) break;
    path.push(node);
    current = parentMap.get(current);
  }
  path.reverse();
  return path;
}

// ========== 扁平化 ==========

/**
 * 将树结构展平为前序遍历的扁平列表（迭代式 DFS）。
 * 展开的子节点紧跟在父节点之后，未展开的节点只输出自身。
 *
 * @param nodes 根节点数组
 * @param expandedKeys 已展开节点的 key 集合
 * @param level 当前层级（默认 0）
 * @returns 带 level 属性的扁平节点数组
 */
export function flattenTree<T extends { key: string; children?: T[] }>(
  nodes: T[],
  expandedKeys: Set<string>,
  level: number = 0,
): (T & { level: number })[] {
  const result: (T & { level: number })[] = [];
  const stack: { node: T; level: number }[] = [];
  // 逆序 push → LIFO pop 产出正序
  for (let i = nodes.length - 1; i >= 0; i--) {
    stack.push({ node: nodes[i]!, level });
  }
  while (stack.length > 0) {
    const { node, level: lv } = stack.pop()!;
    result.push({ ...node, level: lv });
    if (node.children && expandedKeys.has(node.key)) {
      for (let i = node.children.length - 1; i >= 0; i--) {
        stack.push({ node: node.children[i]!, level: lv + 1 });
      }
    }
  }
  return result;
}

// ========== 收集 ==========

/**
 * Build a Map<childKey, parentKey> for O(1) parent lookups.
 * @param nodes 节点数组
 * @param childrenKey 子节点字段名（默认 "children"）
 */
export function buildParentMap<T extends { key?: string; children?: T[] }>(
  nodes: T[],
  childrenKey: keyof T = "children",
): Map<string, string> {
  const map = new Map<string, string>();
  type StackItem = { node: T; parentKey: string | null };
  const stack: StackItem[] = nodes.map((n) => ({ node: n, parentKey: null }));
  while (stack.length > 0) {
    const { node, parentKey } = stack.pop()!;
    if (node.key != null && parentKey != null) {
      map.set(node.key, parentKey);
    }
    const children = node[childrenKey] as T[] | undefined;
    if (children && children.length > 0) {
      for (let i = children.length - 1; i >= 0; i--) {
        stack.push({ node: children[i]!, parentKey: node.key ?? null });
      }
    }
  }
  return map;
}
