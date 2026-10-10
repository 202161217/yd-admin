/**
 * useTableCellEditing — Cell / row editing state management for YdTable
 *
 * Tracks which cell is being edited, modified-cell markers, inserted-row markers,
 * and provides save / cancel / row-edit lifecycle methods.
 *
 * 写回定位（本文件最容易出错的地方）：
 * - 非树形模式：优先按「显式 rowKey」在 internalData 中查同键行；取不到显式 key
 *   时退化为**按对象引用**定位。绝不允许拿 `undefined` 去比对 —— 那会让所有行
 *   互相匹配，编辑任意一行都会写到第 0 行。
 * - 树形模式：displayData 是扁平化后的**副本**（`useTableTree` 会 spread 出新对象
 *   并附上 `_tree*` 字段），既不在顶层数组里、也不能按引用匹配，必须按 rowField
 *   在嵌套结构里递归定位，并沿路径重建新数组。重建时以**命中的原节点**为基底，
 *   避免把 `_tree*` 内部字段写进数据、也避免泄漏到 `edit` 事件载荷里。
 */

import { ref, toRaw, triggerRef } from "vue";
import type { Ref } from "vue";
import type {
  Column,
  EditConfig,
  ModifiedRecord,
  TreeConfig,
} from "../components/data-display/table/types";
import type { TableRow } from "../types";

// ============================================================
// Row identity helpers
// ============================================================

/** rowKey 字段缺失时，行 key 的兜底前缀（按行在数据数组中的下标生成） */
export const ROW_KEY_FALLBACK_PREFIX = "__row_";

/**
 * 取行上的「显式」唯一标识：只读 `rowKey` 字段；树形模式下再读 `rowField`。
 *
 * 取不到时返回 `undefined`，**调用方必须自行决定兜底策略**。
 * 用于写回定位 —— 这里绝不能返回一个「大家都一样」的值。
 */
export function pickExplicitKey(
  row: Record<string, unknown>,
  rowKey: string | undefined,
  treeConfig?: TreeConfig,
): string | number | undefined {
  const direct = rowKey ? row[rowKey] : undefined;
  if (direct !== undefined && direct !== null && direct !== "") {
    return direct as string | number;
  }
  if (treeConfig) {
    const rowField = treeConfig.rowField ?? "id";
    const treeVal = row[rowField];
    if (treeVal !== undefined && treeVal !== null && treeVal !== "") {
      return treeVal as string | number;
    }
  }
  return undefined;
}

/**
 * 行在 UI 上使用的稳定 key（`:key` / 高亮 / 拖拽 / 展开共用）。
 *
 * 与 `pickExplicitKey` 的区别：本函数**必须**返回一个可用值，因此最后会回落到
 * 「行在 `source` 中的下标」。
 *
 * ⚠️ 所有使用方（`table.vue` 的 `getRowKey`、本文件的 `modifiedCells` 标记）
 * 必须共用同一个实现，否则标记 key 与查找 key 漂移，高亮会静默失效。
 */
export function resolveRowKey(
  row: Record<string, unknown>,
  rowKey: string | undefined,
  treeConfig: TreeConfig | undefined,
  source: Record<string, unknown>[],
): string | number {
  const explicit = pickExplicitKey(row, rowKey, treeConfig);
  if (explicit !== undefined) return explicit;
  const idx = source.indexOf(row);
  return idx === -1 ? `${ROW_KEY_FALLBACK_PREFIX}unknown` : `${ROW_KEY_FALLBACK_PREFIX}${idx}`;
}

/** 树形定位：按 key 在嵌套结构中找出「根到目标节点」的下标链 */
function findTreePath(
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
function getAtPath(nodes: TableRow[], path: number[], childrenField: string): TableRow | null {
  let current: TableRow | undefined = nodes[path[0]!];
  for (let i = 1; i < path.length; i++) {
    if (!current) return null;
    const children = (current[childrenField] as TableRow[] | undefined) ?? [];
    current = children[path[i]!];
  }
  return current ?? null;
}

/** 按下标链返回「末级节点被替换掉」的新数组（不改原数组） */
function replaceAtPath(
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

// ============================================================
// Types
// ============================================================

interface UseTableCellEditingOptions {
  /** Getter for internal mutable data (shallowRef) */
  getInternalData: () => TableRow[];
  /** Setter for internal mutable data */
  setInternalData: (rows: TableRow[]) => void;
  /** Row key field name */
  rowKey: string;
  /** Getter for current display data */
  getDisplayData: () => TableRow[];
  /** Getter for leaf columns */
  getLeafColumns: () => Column[];
  /** Getter for tree config（有值 = 写回走嵌套路径） */
  getTreeConfig?: () => TreeConfig | undefined;
  /** Edit config from props */
  editConfig?: EditConfig;
}

interface UseTableCellEditingReturn {
  /** Currently editing cell (null = none) */
  editingCell: Ref<{ rowIndex: number; columnKey: string } | null>;
  /** Currently editing row (null = none) */
  editingRow: Ref<{ rowIndex: number } | null>;
  /** Set of "rowKey:columnKey" strings for modified cells（用于高亮查找） */
  modifiedCells: Ref<Set<string>>;
  /** 变更明细：与 modifiedCells 同键，带 oldValue / value / 整行 */
  modifiedRecords: Ref<Map<string, ModifiedRecord>>;
  /** Set of row keys for inserted rows */
  insertedRows: Ref<Set<string | number>>;
  /** Save cell edit */
  handleEditSave: (row: TableRow, column: Column, newValue: unknown) => void;
  /** Cancel cell edit */
  handleEditCancel: () => void;
  /** Clear all modified-cell markers */
  clearModifiedCells: () => void;
  /** Start row-level edit */
  startRowEdit: (rowIndex: number) => void;
  /** Cancel row-level edit */
  cancelRowEdit: () => void;
  /** Save row-level edit */
  saveRowEdit: () => void;
  /** Mark a row as inserted */
  markInserted: (row: TableRow) => void;
}

// ============================================================
// Composable
// ============================================================

export function useTableCellEditing(
  options: UseTableCellEditingOptions,
  emit: {
    (e: "edit", row: TableRow, column: Column, value: unknown, oldValue: unknown): void;
    (e: "edit-start", row: TableRow, column: Column): void;
    (e: "edit-end", row: TableRow, column: Column): void;
  },
): UseTableCellEditingReturn {
  const editingCell = ref<{ rowIndex: number; columnKey: string } | null>(null);
  const editingRow = ref<{ rowIndex: number } | null>(null);
  const modifiedCells = ref<Set<string>>(new Set());
  const modifiedRecords = ref<Map<string, ModifiedRecord>>(new Map());
  const insertedRows = ref<Set<string | number>>(new Set());

  function getTreeConfig(): TreeConfig | undefined {
    return options.getTreeConfig?.();
  }

  /** 行在 UI 上的 key（与 table.vue 的 getRowKey 同源） */
  function getRowKeyStr(row: TableRow): string | number {
    return resolveRowKey(row, options.rowKey, getTreeConfig(), options.getInternalData());
  }

  /**
   * 非树形写回定位：先按显式 key，再按对象引用。
   * 返回 -1 表示定位失败（此时不改数据，但仍照常抛 `edit` 事件）。
   */
  function locateIndex(data: TableRow[], row: TableRow): number {
    const treeCfg = getTreeConfig();
    const key = pickExplicitKey(row, options.rowKey, treeCfg);
    if (key !== undefined) {
      const byKey = data.findIndex((r) => pickExplicitKey(r, options.rowKey, treeCfg) === key);
      if (byKey !== -1) return byKey;
    }
    return data.findIndex((r) => r === row);
  }

  function markInserted(row: TableRow) {
    insertedRows.value.add(getRowKeyStr(row));
    triggerRef(insertedRows);
  }

  function handleEditSave(row: TableRow, column: Column, newValue: unknown) {
    const oldValue = row[column.key];
    if (oldValue === newValue) {
      editingCell.value = null;
      emit("edit-end", row, column);
      return;
    }

    const data = options.getInternalData();
    const treeCfg = getTreeConfig();
    const childrenField = treeCfg?.childrenField ?? "children";
    const rowField = treeCfg?.rowField ?? "id";

    let committedRow: TableRow | null = null;
    let nextData: TableRow[] | null = null;

    if (treeCfg) {
      // 树形：displayData 是扁平副本，必须按 rowField 递归定位并沿路径重建
      const key = pickExplicitKey(row, options.rowKey, treeCfg);
      const path = key === undefined ? null : findTreePath(data, key, childrenField, rowField);
      const target = path ? getAtPath(data, path, childrenField) : null;
      if (path && target) {
        // 以命中的原节点为基底，避免把 `_treeLevel` 等内部字段写进数据
        committedRow = { ...toRaw(target), [column.key]: newValue };
        nextData = replaceAtPath(data, path, committedRow, childrenField);
      }
    } else {
      const idx = locateIndex(data, row);
      if (idx !== -1) {
        committedRow = { ...toRaw(data[idx]!), [column.key]: newValue };
        nextData = [...data];
        nextData[idx] = committedRow;
      }
    }

    if (committedRow && nextData) options.setInternalData(nextData);

    // 定位失败时（例如 rowKey 既不存在、又无法按引用匹配）仍要抛出事件，
    // 让父组件有机会自行接管写回；但绝不猜一行去写。
    const emittedRow: TableRow = committedRow ?? { ...toRaw(row), [column.key]: newValue };

    if (options.editConfig?.showUpdateStatus !== false) {
      // ⚠️ 标记 key 用**编辑前的行** + **编辑前的 data** 计算：
      // 编辑后行对象已被替换，用新对象算下标兜底会与 table-body 侧不一致。
      const markerRowKey = getRowKeyStr(row);
      const markerKey = `${markerRowKey}:${column.key}`;
      modifiedCells.value.add(markerKey);
      modifiedRecords.value.set(markerKey, {
        rowKey: markerRowKey,
        columnKey: column.key,
        oldValue,
        value: newValue,
        row: emittedRow,
      });
      triggerRef(modifiedCells);
      triggerRef(modifiedRecords);
    }

    emit("edit", emittedRow, column, newValue, oldValue);
    editingCell.value = null;
    emit("edit-end", emittedRow, column);
    options.editConfig?.afterEdit?.({ row: emittedRow, column, value: newValue, oldValue });
  }

  function handleEditCancel() {
    editingCell.value = null;
  }

  function clearModifiedCells() {
    modifiedCells.value = new Set();
    modifiedRecords.value = new Map();
  }

  function startRowEdit(rowIndex: number) {
    editingRow.value = { rowIndex };
    emit("edit-start", options.getDisplayData()[rowIndex]!, options.getLeafColumns()[0]!);
  }

  function cancelRowEdit() {
    editingRow.value = null;
  }

  function saveRowEdit() {
    if (!editingRow.value) return;
    const row = options.getDisplayData()[editingRow.value.rowIndex]!;
    emit("edit-end", row, options.getLeafColumns()[0]!);
    editingRow.value = null;
  }

  return {
    editingCell,
    editingRow,
    modifiedCells,
    modifiedRecords,
    insertedRows,
    handleEditSave,
    handleEditCancel,
    clearModifiedCells,
    startRowEdit,
    cancelRowEdit,
    saveRowEdit,
    markInserted,
  };
}
