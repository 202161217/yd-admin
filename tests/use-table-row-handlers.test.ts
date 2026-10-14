/**
 * useTableRowHandlers 测试 — 行/单元格点击、编辑触发、自动保存与行拖拽。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";
import { useTableRowHandlers } from "../src/composables/use-table-row-handlers";
import type { Column, EditConfig } from "../src/components/data-display/table/types";

const COLS: Column[] = [
  { title: "name", key: "name", editor: "input" },
  { title: "age", key: "age" },
];

function setup(
  overrides: {
    editConfig?: EditConfig;
    rowDrag?: { onDragEnd?: (p: Record<string, unknown>) => unknown };
  } = {},
) {
  const data = [
    { key: "r0", name: "A", age: 1 },
    { key: "r1", name: "B", age: 2 },
  ];
  const editingCell = ref<{ rowIndex: number; columnKey: string } | null>(null);
  const emit = vi.fn();
  const handleEditSave = vi.fn();
  const setInternalData = vi.fn();
  const api = useTableRowHandlers(
    {
      getDisplayData: () => data,
      getLeafColumns: () => COLS,
      getInternalData: () => data,
      setInternalData,
      editingCell,
      editConfig: overrides.editConfig,
      rowDrag: overrides.rowDrag as never,
      handleEditSave,
    },
    emit as never,
  );
  return { api, data, emit, editingCell, handleEditSave, setInternalData };
}

describe("useTableRowHandlers", () => {
  test("handleRowClick emits row-click", () => {
    const { api, emit, data } = setup();
    api.handleRowClick(data[0]!);
    expect(emit).toHaveBeenCalledWith("row-click", data[0]);
  });

  test("handleCellClick emits cell-click without edit config", () => {
    const { api, emit, data } = setup();
    api.handleCellClick(data[0]!, COLS[0]!, 0);
    expect(emit).toHaveBeenCalledWith("cell-click", data[0], COLS[0], 0);
    expect(emit).not.toHaveBeenCalledWith("edit-start", expect.anything(), expect.anything());
  });

  test("handleCellClick triggers edit on click trigger", () => {
    const { api, editingCell, emit, data } = setup({ editConfig: { trigger: "click" } });
    api.handleCellClick(data[0]!, COLS[0]!, 1);
    expect(editingCell.value).toEqual({ rowIndex: 1, columnKey: "name" });
    expect(emit).toHaveBeenCalledWith("edit-start", data[0], COLS[0]);
  });

  test("activeMethod returning false blocks edit", () => {
    const activeMethod = vi.fn(() => false);
    const { api, editingCell, emit, data } = setup({
      editConfig: { trigger: "click", activeMethod },
    });
    api.handleCellClick(data[0]!, COLS[0]!, 0);
    expect(activeMethod).toHaveBeenCalledWith({ row: data[0], column: COLS[0] });
    expect(editingCell.value).toBeNull();
    expect(emit).not.toHaveBeenCalledWith("edit-start", expect.anything(), expect.anything());
  });

  test("beforeEdit returning false blocks edit", () => {
    const beforeEdit = vi.fn(() => false);
    const { api, editingCell, data } = setup({
      editConfig: { trigger: "click", beforeEdit },
    });
    api.handleCellClick(data[0]!, COLS[0]!, 0);
    expect(beforeEdit).toHaveBeenCalled();
    expect(editingCell.value).toBeNull();
  });

  test("non-editor column does not trigger edit on click", () => {
    const { api, editingCell, data } = setup({ editConfig: { trigger: "click" } });
    api.handleCellClick(data[0]!, COLS[1]!, 0);
    expect(editingCell.value).toBeNull();
  });

  test("clicking another cell saves the pending edit (autoClear)", () => {
    const { api, handleEditSave, data } = setup({ editConfig: { trigger: "click" } });
    api.handleCellClick(data[0]!, COLS[0]!, 0);
    data[0]!.name = "edited";
    api.handleCellClick(data[1]!, COLS[1]!, 1);
    expect(handleEditSave).toHaveBeenCalledWith(data[0], COLS[0], "edited");
  });

  test("autoClear:false keeps the previous edit open", () => {
    const { api, handleEditSave, data } = setup({
      editConfig: { trigger: "click", autoClear: false },
    });
    api.handleCellClick(data[0]!, COLS[0]!, 0);
    api.handleCellClick(data[1]!, COLS[1]!, 1);
    expect(handleEditSave).not.toHaveBeenCalled();
  });

  test("cell-click 先于收尾上一段编辑，收尾又先于新格 edit-start（B3-13）", () => {
    // 顺序契约：emit(cell-click) → closeActiveEdit() → edit-start。
    // 先发 click：用户这次点击是「因」，必须先可观测；若 closeActiveEdit 里的
    // 落库/回调抛错，点击事件也已经送达，不会整段交互被吞掉。
    const { api, emit, handleEditSave, data } = setup({ editConfig: { trigger: "click" } });
    // 第一处编辑：name 列（有 editor）
    api.handleCellClick(data[0]!, COLS[0]!, 0);
    data[0]!.name = "edited";
    // 点击另一行的 name 列
    api.handleCellClick(data[1]!, COLS[0]!, 1);
    const events = emit.mock.calls.map((c) => c[0]);
    const clickSeq = emit.mock.invocationCallOrder[events.lastIndexOf("cell-click")]!;
    const startSeq = emit.mock.invocationCallOrder[events.lastIndexOf("edit-start")]!;
    const saveSeq = handleEditSave.mock.invocationCallOrder[0]!;
    expect(clickSeq).toBeLessThan(saveSeq);
    expect(saveSeq).toBeLessThan(startSeq);
  });

  test("handleCellDblClick triggers edit on dblclick trigger", () => {
    const { api, editingCell, emit, data } = setup({ editConfig: { trigger: "dblclick" } });
    api.handleCellDblClick(data[0]!, COLS[0]!, 0);
    expect(editingCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
    expect(emit).toHaveBeenCalledWith("cell-dblclick", data[0], COLS[0], 0);
    expect(emit).toHaveBeenCalledWith("edit-start", data[0], COLS[0]);
  });

  test("click trigger ignores dblclick and vice versa", () => {
    const click = setup({ editConfig: { trigger: "click" } });
    click.api.handleCellDblClick(click.data[0]!, COLS[0]!, 0);
    expect(click.editingCell.value).toBeNull();
    const dbl = setup({ editConfig: { trigger: "dblclick" } });
    dbl.api.handleCellClick(dbl.data[0]!, COLS[0]!, 0);
    expect(dbl.editingCell.value).toBeNull();
  });

  test("handleRowDragEnd applies onDragEnd result and emits", () => {
    const onDragEnd = vi.fn(() => [{ key: "new" }]);
    const { api, setInternalData, emit } = setup({ rowDrag: { onDragEnd } });
    const params = { dragRow: { key: "r0" }, dropRow: { key: "r1" }, newIndex: 1, oldIndex: 0 };
    api.handleRowDragEnd(params);
    expect(onDragEnd).toHaveBeenCalledWith({
      dragRow: { key: "r0" },
      dropRow: { key: "r1" },
      newIndex: 1,
      oldIndex: 0,
      data: [
        { key: "r0", name: "A", age: 1 },
        { key: "r1", name: "B", age: 2 },
      ],
    });
    expect(setInternalData).toHaveBeenCalledWith([{ key: "new" }]);
    expect(emit).toHaveBeenCalledWith("row-drag-end", params);
  });

  test("onDragEnd returning false aborts without applying or emitting", () => {
    const onDragEnd = vi.fn(() => false);
    const { api, setInternalData, emit } = setup({ rowDrag: { onDragEnd } });
    const params = { dragRow: { key: "r0" }, dropRow: { key: "r1" }, newIndex: 1, oldIndex: 0 };
    api.handleRowDragEnd(params);
    expect(setInternalData).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  test("handleRowDragEnd without rowDrag config just emits", () => {
    const { api, emit } = setup();
    const params = { dragRow: { key: "r0" }, dropRow: { key: "r1" }, newIndex: 1, oldIndex: 0 };
    api.handleRowDragEnd(params);
    expect(emit).toHaveBeenCalledWith("row-drag-end", params);
  });
});
