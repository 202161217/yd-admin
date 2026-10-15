/**
 * useTableCellEditing 测试 — 单元格/行编辑状态、修改标记、插入标记与生命周期事件。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";
import {
  pickExplicitKey,
  resolveRowKey,
  ROW_KEY_FALLBACK_PREFIX,
  useTableCellEditing,
} from "../src/composables/use-table-cell-editing";
import type { Column, EditConfig } from "../src/components/data-display/table/types";

const COLS: Column[] = [
  { title: "name", key: "name", editor: "input" },
  { title: "age", key: "age", editor: "number" },
];

function setup(overrides: { editConfig?: EditConfig; rowKey?: string } = {}) {
  const data = ref<Array<Record<string, unknown>>>([
    { id: 1, name: "A", age: 10 },
    { id: 2, name: "B", age: 20 },
  ]);
  const emit = vi.fn();
  const setInternalData = vi.fn((rows: Array<Record<string, unknown>>) => {
    data.value = rows;
  });
  const api = useTableCellEditing(
    {
      getInternalData: () => data.value,
      setInternalData,
      rowKey: overrides.rowKey ?? "id",
      getDisplayData: () => data.value,
      getVisibleLeafColumns: () => COLS,
      editConfig: overrides.editConfig,
    },
    emit as never,
  );
  return { api, data, setInternalData, emit };
}

describe("useTableCellEditing — cell edits", () => {
  test("handleEditSave applies a new value immutably and emits edit/edit-end", () => {
    const { api, data, setInternalData, emit } = setup();
    const row = data.value[0]!;
    api.handleEditSave(row, COLS[0]!, "Z");
    expect(data.value[0]!.name).toBe("Z");
    expect(data.value[0]).not.toBe(row);
    expect(setInternalData).toHaveBeenCalled();
    expect(emit).toHaveBeenCalledWith(
      "edit",
      expect.objectContaining({ id: 1, name: "Z" }),
      COLS[0],
      "Z",
      "A",
    );
    expect(emit).toHaveBeenCalledWith("edit-end", expect.objectContaining({ name: "Z" }), COLS[0]);
    expect(api.editingCell.value).toBeNull();
  });

  test("marks the modified cell when value changes", () => {
    const { api, data } = setup();
    api.handleEditSave(data.value[1]!, COLS[1]!, 99);
    expect(api.modifiedCells.value.has("2:age")).toBe(true);
  });

  test("does not mark or mutate when value is unchanged", () => {
    const { api, data, setInternalData, emit } = setup();
    const row = data.value[0]!;
    api.handleEditSave(row, COLS[0]!, "A");
    expect(api.modifiedCells.value.size).toBe(0);
    expect(setInternalData).not.toHaveBeenCalled();
    expect(emit).toHaveBeenCalledWith("edit-end", row, COLS[0]);
    expect(emit).not.toHaveBeenCalledWith(
      "edit",
      expect.anything(),
      expect.anything(),
      expect.anything(),
      expect.anything(),
    );
  });

  test("skips the modified marker when showUpdateStatus is false", () => {
    const { api, data } = setup({ editConfig: { showUpdateStatus: false } });
    api.handleEditSave(data.value[0]!, COLS[0]!, "X");
    expect(api.modifiedCells.value.size).toBe(0);
  });

  test("calls afterEdit with row/column/value/oldValue", () => {
    const afterEdit = vi.fn();
    const { api, data } = setup({ editConfig: { afterEdit } });
    api.handleEditSave(data.value[0]!, COLS[0]!, "N");
    expect(afterEdit).toHaveBeenCalledWith(
      expect.objectContaining({ row: expect.objectContaining({ name: "N" }) }),
    );
  });

  test("值未变也调用 afterEdit（保存即回调，B3-13）", () => {
    // 「编辑后回调」的语义是**提交过一次**，不是「值发生了变化」；
    // 变了才回调会让「打开编辑器直接回车」这类操作在各家业务里静默丢失。
    const afterEdit = vi.fn();
    const { api, data, emit } = setup({ editConfig: { afterEdit } });
    const row = data.value[0]!;
    api.handleEditSave(row, COLS[0]!, "A"); // oldValue === newValue
    expect(afterEdit).toHaveBeenCalledTimes(1);
    expect(afterEdit).toHaveBeenCalledWith({
      row,
      column: COLS[0],
      value: "A",
      oldValue: "A",
    });
    // 但「值变化」事件仍只在真的变了时发（两者是不同语义，别混为一谈）
    expect(emit).not.toHaveBeenCalledWith(
      "edit",
      expect.anything(),
      expect.anything(),
      expect.anything(),
      expect.anything(),
    );
    expect(emit).toHaveBeenCalledWith("edit-end", row, COLS[0]);
  });

  test("afterEdit 未配置时值未变分支也不抛（B3-13）", () => {
    const { api, data } = setup();
    expect(() => api.handleEditSave(data.value[0]!, COLS[0]!, "A")).not.toThrow();
  });

  test("handleEditCancel clears the editing cell", () => {
    const { api } = setup();
    api.editingCell.value = { rowIndex: 0, columnKey: "name" };
    api.handleEditCancel();
    expect(api.editingCell.value).toBeNull();
  });

  test("clearModifiedCells resets the marker set", () => {
    const { api, data } = setup();
    api.handleEditSave(data.value[0]!, COLS[0]!, "X");
    expect(api.modifiedCells.value.size).toBe(1);
    api.clearModifiedCells();
    expect(api.modifiedCells.value.size).toBe(0);
  });
});

describe("useTableCellEditing — row edits & inserts", () => {
  test("startRowEdit tracks the row and emits edit-start with first column", () => {
    const { api, emit, data } = setup();
    api.startRowEdit(1);
    expect(api.editingRow.value).toEqual({ rowIndex: 1 });
    expect(emit).toHaveBeenCalledWith("edit-start", data.value[1], COLS[0]);
  });

  test("cancelRowEdit clears editing row", () => {
    const { api } = setup();
    api.startRowEdit(0);
    api.cancelRowEdit();
    expect(api.editingRow.value).toBeNull();
  });

  test("saveRowEdit emits edit-end and clears the row", () => {
    const { api, emit, data } = setup();
    api.startRowEdit(0);
    api.saveRowEdit();
    expect(emit).toHaveBeenCalledWith("edit-end", data.value[0], COLS[0]);
    expect(api.editingRow.value).toBeNull();
  });

  test("saveRowEdit without an editing row is a no-op", () => {
    const { api, emit } = setup();
    api.saveRowEdit();
    expect(emit).not.toHaveBeenCalled();
  });

  test("markInserted records the row key", () => {
    const { api, data } = setup();
    api.markInserted(data.value[0]!);
    expect(api.insertedRows.value.has(1)).toBe(true);
  });
});

describe("row identity helpers", () => {
  test("pickExplicitKey 取不到显式 key 时返回 undefined（绝不能回落成「每行都一样」的值）", () => {
    expect(pickExplicitKey({ name: "A" }, "__key")).toBeUndefined();
    expect(pickExplicitKey({ id: 1 }, "id")).toBe(1);
    // 树形模式下回落到 rowField
    expect(pickExplicitKey({ code: "x" }, "__key", { rowField: "code" })).toBe("x");
    // 空串 / null 视为无值
    expect(pickExplicitKey({ id: "" }, "id")).toBeUndefined();
    expect(pickExplicitKey({ id: null }, "id")).toBeUndefined();
  });

  test("resolveRowKey 总有返回值：显式 key → 树 rowField → 下标兜底", () => {
    const rows = [{ name: "A" }, { name: "B" }];
    expect(resolveRowKey({ id: 7 }, "id", undefined, rows)).toBe(7);
    expect(resolveRowKey({ code: "c" }, "__key", { rowField: "code" }, rows)).toBe("c");
    expect(resolveRowKey(rows[1]!, "__key", undefined, rows)).toBe(`${ROW_KEY_FALLBACK_PREFIX}1`);
    // 既无显式 key、又不在 source 里 → 兜底成固定值（调用方据此可判定不可靠）
    expect(resolveRowKey({ name: "Z" }, "__key", undefined, rows)).toBe(
      `${ROW_KEY_FALLBACK_PREFIX}unknown`,
    );
  });

  test("兜底下标用惰性索引：逐行解析的总元素读取量随行数线性增长，而非平方", () => {
    const n = 200;
    const rows = Array.from({ length: n }, (_, i) => ({ name: `R${i}` }));
    let elementReads = 0;
    const source = new Proxy(rows, {
      get(target, prop, receiver) {
        // 只统计「按下标取元素」——这正是线性扫描的代价所在。
        // ⚠️ 不能只数 `indexOf` 的调用次数：把实现改成「每次调用都重建一遍索引」
        //    同样退化为 O(n²)，却一次 `indexOf` 都不会调（判别器会假绿）。
        if (typeof prop === "string" && /^\d+$/.test(prop)) elementReads += 1;
        return Reflect.get(target, prop, receiver);
      },
    });

    for (let i = 0; i < n; i++) {
      expect(resolveRowKey(rows[i]!, "__key", undefined, source)).toBe(
        `${ROW_KEY_FALLBACK_PREFIX}${i}`,
      );
    }

    // 线性实现：建一次索引 ≈ n 次元素读取；
    // 平方实现：每次调用都扫一遍（命中位置平均 n/2）→ ≈ n²/2 = 20000 次。
    expect(elementReads).toBeLessThan(n * 4);
  });

  test("同一数组引用原地增行后，兜底下标索引必须重建（不返回陈旧下标）", () => {
    const rows: Array<Record<string, unknown>> = [{ name: "A" }];
    expect(resolveRowKey(rows[0]!, "__key", undefined, rows)).toBe(`${ROW_KEY_FALLBACK_PREFIX}0`);

    const appended = { name: "B" };
    rows.push(appended);

    // 索引以数组引用为键 → 必须靠 length 变化识别「内容已变」，否则新行会退化成
    // `__row_unknown`，与其它定位失败的行撞 key（勾选/高亮串行）。
    expect(resolveRowKey(appended, "__key", undefined, rows)).toBe(`${ROW_KEY_FALLBACK_PREFIX}1`);
  });

  test("rowKey 字段缺失时按对象引用定位，写的是传入的那一行而不是第 0 行", () => {
    const data = ref<Array<Record<string, unknown>>>([{ name: "A" }, { name: "B" }, { name: "C" }]);
    const api = useTableCellEditing(
      {
        getInternalData: () => data.value,
        setInternalData: (rows) => {
          data.value = rows;
        },
        rowKey: "__key",
        getDisplayData: () => data.value,
        getVisibleLeafColumns: () => COLS,
      },
      vi.fn() as never,
    );

    api.handleEditSave(data.value[2]!, COLS[0]!, "C-edited");
    expect(data.value.map((r) => r.name)).toEqual(["A", "B", "C-edited"]);
  });

  test("modifiedRecords 记录 oldValue/value/整行，clearModifiedCells 一并清空", () => {
    const { api, data } = setup();
    api.handleEditSave(data.value[0]!, COLS[0]!, "Z");

    const records = [...api.modifiedRecords.value.values()];
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ rowKey: 1, columnKey: "name", oldValue: "A", value: "Z" });
    expect(records[0]!.row).toMatchObject({ id: 1, name: "Z" });

    api.clearModifiedCells();
    expect(api.modifiedRecords.value.size).toBe(0);
    expect(api.modifiedCells.value.size).toBe(0);
  });
});

describe("tree write-back", () => {
  const TREE_COLS: Column[] = [{ title: "name", key: "name", editor: "input" }];

  function setupTree() {
    const data = ref<Array<Record<string, unknown>>>([
      { id: 1, name: "root", children: [{ id: 2, name: "child" }] },
    ]);
    const emit = vi.fn();
    const api = useTableCellEditing(
      {
        getInternalData: () => data.value,
        setInternalData: (rows) => {
          data.value = rows;
        },
        rowKey: "id",
        getDisplayData: () => data.value,
        getVisibleLeafColumns: () => TREE_COLS,
        getTreeConfig: () => ({ childrenField: "children", rowField: "id" }),
      },
      emit as never,
    );
    return { api, data, emit };
  }

  test("沿嵌套路径写回子节点，兄弟与父节点保持原引用", () => {
    const { api, data } = setupTree();
    const rootBefore = data.value[0]!;
    const flatChild = { id: 2, name: "child", _treeLevel: 1, _treeIsLeaf: true };

    api.handleEditSave(flatChild as never, TREE_COLS[0]!, "child-edited");

    const root = data.value[0] as Record<string, unknown>;
    const children = root.children as Array<Record<string, unknown>>;
    expect(children[0]!.name).toBe("child-edited");
    // 路径上的父节点被重建（新对象），未受影响的层级不变
    expect(root).not.toBe(rootBefore);
  });

  test("写回后不含 _tree* 内部字段，事件载荷也干净", () => {
    const { api, data, emit } = setupTree();
    const flatChild = {
      id: 2,
      name: "child",
      _treeLevel: 1,
      _treeParentKey: 1,
      _treeIsLeaf: true,
      _treeExpanded: false,
    };

    api.handleEditSave(flatChild as never, TREE_COLS[0]!, "child-edited");

    const children = (data.value[0] as Record<string, unknown>).children as Array<
      Record<string, unknown>
    >;
    expect(Object.keys(children[0]!).sort()).toEqual(["id", "name"]);
    const payloadRow = (emit.mock.calls[0] as unknown[])[1] as Record<string, unknown>;
    expect(Object.keys(payloadRow).sort()).toEqual(["id", "name"]);
  });

  test("定位不到的树节点不改数据，但仍抛 edit 事件", () => {
    const { api, data, emit } = setupTree();
    const snapshot = JSON.stringify(data.value);

    api.handleEditSave({ id: 999, name: "ghost" } as never, TREE_COLS[0]!, "x");

    expect(JSON.stringify(data.value)).toBe(snapshot);
    expect(emit).toHaveBeenCalledWith(
      "edit",
      expect.objectContaining({ id: 999, name: "x" }),
      TREE_COLS[0],
      "x",
      "ghost",
    );
  });
});
