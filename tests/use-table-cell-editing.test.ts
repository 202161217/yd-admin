/**
 * useTableCellEditing 测试 — 单元格/行编辑状态、修改标记、插入标记与生命周期事件。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";
import { useTableCellEditing } from "../src/composables/use-table-cell-editing";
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
      getLeafColumns: () => COLS,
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
