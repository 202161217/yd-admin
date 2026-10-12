/**
 * 树形数据的「按下标链定位 / 重建」工具（内部模块，不从包根导出）。
 *
 * 树形模式下 `displayData` 是**扁平化后的副本**：行既不在顶层数组里、也不能按引用匹配，
 * 因此凡是要回写嵌套数据的地方（单元格编辑、懒加载注入子节点）都必须
 * 「按 `rowField` 递归定位 → 沿路径重建新数组」。
 *
 * ⚠️ 重建一律**不可变**（返回新数组、新节点），且以**命中的原节点**为基底 ——
 * 这样才不会把 `_tree*` 等内部字段写进用户数据。
 */
import type { TableRow } from "../types";

/** 按 key 在嵌套结构中找出「根到目标节点」的下标链；找不到返回 `null` */
export function findTreePath(
  nodes: TableRow[],
  key: string | number,
  childrenField: string,
  rowField: string,
): number[] | null {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (!node) continue;
    if (node[rowField] === key) return [i];
    const children = node[childrenField];
    if (Array.isArray(children) && children.length > 0) {
      const sub = findTreePath(children as TableRow[], key, childrenField, rowField);
      if (sub) return [i, ...sub];
    }
  }
  return null;
}

/** 按下标链取出节点 */
export function getAtPath(
  nodes: TableRow[],
  path: number[],
  childrenField: string,
): TableRow | null {
  let current: TableRow | undefined = nodes[path[0]!];
  for (let i = 1; i < path.length; i++) {
    if (!current) return null;
    const children = (current[childrenField] as TableRow[] | undefined) ?? [];
    current = children[path[i]!];
  }
  return current ?? null;
}

/** 按下标链返回「末级节点被替换掉」的新数组（不改原数组） */
export function replaceAtPath(
  nodes: TableRow[],
  path: number[],
  newRow: TableRow,
  childrenField: string,
): TableRow[] {
  const head = path[0]!;
  const rest = path.slice(1);
  const out = [...nodes];
  if (rest.length === 0) {
    out[head] = newRow;
    return out;
  }
  const node = out[head]!;
  const children = (node[childrenField] as TableRow[] | undefined) ?? [];
  out[head] = { ...node, [childrenField]: replaceAtPath(children, rest, newRow, childrenField) };
  return out;
}
