/**
 * useTableClipboard 测试 — 表格粘贴：起点定位、多行/多列展开、数字转换、边界裁剪。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { computed, ref } from "vue";
import { useTableClipboard } from "../src/composables/use-table-clipboard";
import type { Column } from "../src/components/data-display/table/types";

function makeOptions(overrides: Partial<Record<string, unknown>> = {}) {
  const editingCell = ref<{ rowIndex: number; columnKey: string } | null>(null);
  const visibleLeafColumns = computed<Column[]>(() => [
    { title: "A", key: "a", editor: "input" },
    { title: "B", key: "b", editor: "number" },
    { title: "C", key: "c" },
  ]);
  const displayData = computed(() => [
    { key: "r0", a: "x", b: 1 },
    { key: "r1", a: "y", b: 2 },
    { key: "r2", a: "z", b: 3 },
  ]);
  const handleEditSave = vi.fn();
  const api = useTableClipboard({ editingCell, visibleLeafColumns, displayData, handleEditSave });
  return { editingCell, visibleLeafColumns, displayData, handleEditSave, api, ...overrides };
}

function pasteEvent(text: string): ClipboardEvent {
  return {
    clipboardData: { getData: () => text },
  } as unknown as ClipboardEvent;
}

describe("useTableClipboard", () => {
  test("no-op when no cell is being edited", () => {
    const { api, handleEditSave } = makeOptions();
    api.handleTablePaste(pasteEvent("hello"));
    expect(handleEditSave).not.toHaveBeenCalled();
  });

  test("no-op on empty clipboard text", () => {
    const { api, editingCell, handleEditSave } = makeOptions();
    editingCell.value = { rowIndex: 0, columnKey: "a" };
    api.handleTablePaste(pasteEvent(""));
    expect(handleEditSave).not.toHaveBeenCalled();
  });

  test("no-op when the editing column is unknown", () => {
    const { api, editingCell, handleEditSave } = makeOptions();
    editingCell.value = { rowIndex: 0, columnKey: "zzz" };
    api.handleTablePaste(pasteEvent("v1"));
    expect(handleEditSave).not.toHaveBeenCalled();
  });

  test("pastes single value into an editable input cell", () => {
    const { api, editingCell, handleEditSave } = makeOptions();
    editingCell.value = { rowIndex: 1, columnKey: "a" };
    api.handleTablePaste(pasteEvent("新值"));
    expect(handleEditSave).toHaveBeenCalledWith(
      { key: "r1", a: "y", b: 2 },
      { title: "A", key: "a", editor: "input" },
      "新值",
    );
  });

  test("converts pasted values for number editors", () => {
    const { api, editingCell, handleEditSave } = makeOptions();
    editingCell.value = { rowIndex: 0, columnKey: "b" };
    api.handleTablePaste(pasteEvent("42"));
    expect(handleEditSave).toHaveBeenCalledWith(
      { key: "r0", a: "x", b: 1 },
      { title: "B", key: "b", editor: "number" },
      42,
    );
  });

  test("skips non-numeric values in number editors", () => {
    const { api, editingCell, handleEditSave } = makeOptions();
    editingCell.value = { rowIndex: 0, columnKey: "b" };
    api.handleTablePaste(pasteEvent("NaN文字"));
    expect(handleEditSave).not.toHaveBeenCalled();
  });

  test("pastes a multi-row / multi-column block from the editing cell", () => {
    const { api, editingCell, handleEditSave } = makeOptions();
    editingCell.value = { rowIndex: 0, columnKey: "a" };
    api.handleTablePaste(pasteEvent("1\t2\n3\t4"));
    const calls = handleEditSave.mock.calls;
    expect(calls).toHaveLength(4);
    expect(calls[0]![2]).toBe("1");
    expect(calls[1]![2]).toBe(2);
    expect(calls[2]![2]).toBe("3");
    expect(calls[3]![2]).toBe(4);
    expect(calls.map((c) => c[0].key)).toEqual(["r0", "r0", "r1", "r1"]);
  });

  test("skips cells without an editor column", () => {
    const { api, editingCell, handleEditSave } = makeOptions();
    editingCell.value = { rowIndex: 0, columnKey: "a" };
    // 列 c 无 editor → 值 9 被跳过
    api.handleTablePaste(pasteEvent("v\t7\t9"));
    expect(handleEditSave).toHaveBeenCalledTimes(2);
  });

  test("clips paste when rows exceed the display data length", () => {
    const { api, editingCell, handleEditSave } = makeOptions();
    editingCell.value = { rowIndex: 1, columnKey: "a" };
    api.handleTablePaste(pasteEvent("r1\nr2\nr3\nr4"));
    expect(handleEditSave.mock.calls.map((c) => c[0].key)).toEqual(["r1", "r2"]);
  });

  test("clips paste when columns exceed the leaf column count", () => {
    const editingCell = ref<{ rowIndex: number; columnKey: string } | null>(null);
    const visibleLeafColumns = computed<Column[]>(() => [
      { title: "A", key: "a", editor: "input" },
      { title: "B", key: "b", editor: "input" },
      { title: "C", key: "c", editor: "input" },
    ]);
    const displayData = computed(() => [{ key: "r0" }]);
    const handleEditSave = vi.fn();
    const api = useTableClipboard({ editingCell, visibleLeafColumns, displayData, handleEditSave });
    editingCell.value = { rowIndex: 0, columnKey: "a" };
    api.handleTablePaste(pasteEvent("1\t2\t3\t4"));
    // 从列 a 开始，最多覆盖 a/b/c，第 4 列被裁剪
    expect(handleEditSave.mock.calls.map((c) => c[1].key)).toEqual(["a", "b", "c"]);
  });

  test("ignores trailing empty lines", () => {
    const { api, editingCell, handleEditSave } = makeOptions();
    editingCell.value = { rowIndex: 0, columnKey: "a" };
    api.handleTablePaste(pasteEvent("v1\n\n"));
    expect(handleEditSave).toHaveBeenCalledTimes(1);
  });

  test("CRLF rows do not leave a trailing \\r in pasted values (B3-8)", () => {
    const editingCell = ref<{ rowIndex: number; columnKey: string } | null>(null);
    const visibleLeafColumns = computed<Column[]>(() => [
      { title: "A", key: "a", editor: "input" },
      { title: "B", key: "b", editor: "input" },
    ]);
    const displayData = computed(() => [{ key: "r0" }, { key: "r1" }]);
    const handleEditSave = vi.fn();
    const api = useTableClipboard({ editingCell, visibleLeafColumns, displayData, handleEditSave });
    editingCell.value = { rowIndex: 0, columnKey: "a" };
    // Windows / Excel 的 TSV 剪贴板用 CRLF 分隔行
    api.handleTablePaste(pasteEvent("v1\tv2\r\nv3\tv4"));
    const calls = handleEditSave.mock.calls;
    expect(calls.map((c) => c[0].key)).toEqual(["r0", "r0", "r1", "r1"]);
    expect(calls.map((c) => c[2])).toEqual(["v1", "v2", "v3", "v4"]);
  });

  test("a middle empty row stops the paste instead of shifting rows up (B3-8)", () => {
    const { api, editingCell, handleEditSave } = makeOptions();
    editingCell.value = { rowIndex: 0, columnKey: "a" };
    // 中间空行：不能靠 filter 剔除（那会让 v2 落到 r1，与用户粘贴的位置错位）
    api.handleTablePaste(pasteEvent("v1\n\nv2"));
    const calls = handleEditSave.mock.calls;
    expect(calls).toHaveLength(1);
    expect(calls[0]![0].key).toBe("r0");
    expect(calls[0]![2]).toBe("v1");
  });

  test("CRLF block with a trailing CRLF pastes exactly the real rows (B3-8)", () => {
    const editingCell = ref<{ rowIndex: number; columnKey: string } | null>(null);
    const visibleLeafColumns = computed<Column[]>(() => [
      { title: "A", key: "a", editor: "input" },
    ]);
    const displayData = computed(() => [{ key: "r0" }, { key: "r1" }]);
    const handleEditSave = vi.fn();
    const api = useTableClipboard({ editingCell, visibleLeafColumns, displayData, handleEditSave });
    editingCell.value = { rowIndex: 0, columnKey: "a" };
    api.handleTablePaste(pasteEvent("v1\r\nv2\r\n"));
    expect(handleEditSave.mock.calls.map((c) => [c[0].key, c[2]])).toEqual([
      ["r0", "v1"],
      ["r1", "v2"],
    ]);
  });
});
