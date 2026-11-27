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

  /**
   * Excel / Sheets 复制含空单元格的区域时，空格子在剪贴板里就是空串（或纯空白）。
   * 裸 `Number(raw)` 会把它们读成 **0** —— 粘贴 3×3 区域时中间空白的数字格
   * 把目标行原有的 2 静默改成 0，用户看到的是「数字被清零」而没有任何提示。
   * 与 `table-body.vue` 的 `resolveEditorValue` 同口径：空 → null（列可被清空）。
   */
  test("blank cells in a number column become null, not 0", () => {
    const { api, editingCell, handleEditSave } = makeOptions();
    editingCell.value = { rowIndex: 0, columnKey: "a" };
    // 第 2 行第 2 列（数字列 b）为空
    api.handleTablePaste(pasteEvent("1\t2\n3\t"));
    const bCalls = handleEditSave.mock.calls.filter((c) => c[1].key === "b");
    expect(bCalls).toHaveLength(2);
    expect(bCalls[0]![2]).toBe(2);
    expect(bCalls[1]![2]).toBeNull();
  });

  test("whitespace-only number cell also becomes null", () => {
    const { api, editingCell, handleEditSave } = makeOptions();
    editingCell.value = { rowIndex: 0, columnKey: "b" };
    api.handleTablePaste(pasteEvent(" "));
    expect(handleEditSave).toHaveBeenCalledWith(
      { key: "r0", a: "x", b: 1 },
      expect.anything(),
      null,
    );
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

/**
 * RFC 4180 引号规则 —— 与**导出侧**是同一规范的两半。
 *
 * Excel / Sheets / Numbers 复制含换行或制表符的单元格时会用双引号包裹：
 * `"line1\nline2"\tx`。朴素按 `\n` / `\t` 切会得到 3 行 4 格 —— 多行文本溢出到
 * 错误的行、后续数据整体错位，单元格里还残留引号。`formatCSVCell` 已在写入侧
 * 按 §2.6 包裹，读出侧不认引号则「导出再粘回」的往返是断的。
 */
describe("useTableClipboard — RFC 4180 引号解析", () => {
  /** 两列文本列，三行，便于观察跨行错位 */
  function threeRows() {
    const editingCell = ref<{ rowIndex: number; columnKey: string } | null>(null);
    const visibleLeafColumns = computed<Column[]>(() => [
      { title: "A", key: "a", editor: "input" },
      { title: "B", key: "b", editor: "input" },
    ]);
    const displayData = computed(() => [{ key: "r0" }, { key: "r1" }, { key: "r2" }]);
    const handleEditSave = vi.fn();
    const api = useTableClipboard({ editingCell, visibleLeafColumns, displayData, handleEditSave });
    editingCell.value = { rowIndex: 0, columnKey: "a" };
    return { api, handleEditSave };
  }

  const pasted = (h: ReturnType<typeof threeRows>) =>
    h.handleEditSave.mock.calls.map((c) => [c[0].key, c[1].key, c[2]]);

  test("引号内的换行不是记录分隔符", () => {
    const h = threeRows();
    h.api.handleTablePaste(pasteEvent('"line1\nline2"\tx'));
    // 一行两格，第一格保留完整的两行文本（引号已剥掉）
    expect(pasted(h)).toEqual([
      ["r0", "a", "line1\nline2"],
      ["r0", "b", "x"],
    ]);
  });

  test("引号内的制表符不是列分隔符", () => {
    const h = threeRows();
    h.api.handleTablePaste(pasteEvent('"a\tb"\tc'));
    expect(pasted(h)).toEqual([
      ["r0", "a", "a\tb"],
      ["r0", "b", "c"],
    ]);
  });

  test('"" 解码为字面量双引号', () => {
    const h = threeRows();
    h.api.handleTablePaste(pasteEvent('"say ""hi"""\tnext'));
    expect(pasted(h)).toEqual([
      ["r0", "a", 'say "hi"'],
      ["r0", "b", "next"],
    ]);
  });

  test("引号段结束后同一行仍有后续单元格", () => {
    const h = threeRows();
    h.api.handleTablePaste(pasteEvent('"x\ny"\tq\r\np\tr'));
    expect(pasted(h)).toEqual([
      ["r0", "a", "x\ny"],
      ["r0", "b", "q"],
      ["r1", "a", "p"],
      ["r1", "b", "r"],
    ]);
  });

  test("未加引号的普通粘贴行为不变（正对照）", () => {
    const h = threeRows();
    h.api.handleTablePaste(pasteEvent("v1\tw1\r\nv2\tw2"));
    expect(pasted(h)).toEqual([
      ["r0", "a", "v1"],
      ["r0", "b", "w1"],
      ["r1", "a", "v2"],
      ["r1", "b", "w2"],
    ]);
  });

  test("值中间的裸引号按字面量保留（只在单元格开头识别引号段）", () => {
    // 5" 是常见的数据写法；把它当成引号段开头会吞掉后续所有内容
    const h = threeRows();
    h.api.handleTablePaste(pasteEvent('5" screen\tok'));
    expect(pasted(h)).toEqual([
      ["r0", "a", '5" screen'],
      ["r0", "b", "ok"],
    ]);
  });

  test("末尾未闭合的引号段不丢数据", () => {
    const h = threeRows();
    h.api.handleTablePaste(pasteEvent('"unterminated\ntext'));
    expect(pasted(h)).toEqual([["r0", "a", "unterminated\ntext"]]);
  });
});
