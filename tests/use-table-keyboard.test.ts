/**
 * useTableKeyboard 测试 — 键盘导航、编辑生命周期与事件分发。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";
import { useTableKeyboard } from "../src/composables/use-table-keyboard";
import type { KeyboardConfig, Column } from "../src/components/data-display/table/types";

const COLS: Column[] = [
  { title: "name", key: "name" },
  { title: "age", key: "age" },
  { title: "#", key: "seq", type: "seq" },
  { title: "R", key: "radio", type: "radio" },
];

const DATA: Array<Record<string, unknown>> = [
  { id: 1, name: "A", age: 10 },
  { id: 2, name: "B", age: 20 },
];

function setup(
  overrides: {
    config?: KeyboardConfig;
    onCellEnter?: () => void;
    onCellEdit?: () => void;
    onCellCancel?: () => void;
    isCellEditable?: (rowIndex: number, columnKey: string) => boolean;
  } = {},
) {
  const keyboardConfig = ref<KeyboardConfig | undefined>(overrides.config);
  const api = useTableKeyboard(
    keyboardConfig,
    () => COLS,
    () => DATA as never,
    {
      onCellEnter: overrides.onCellEnter,
      onCellEdit: overrides.onCellEdit,
      onCellCancel: overrides.onCellCancel,
      isCellEditable: overrides.isCellEditable,
    },
  );
  return { api, keyboardConfig };
}

function key(key: string, extra: { shiftKey?: boolean } = {}): KeyboardEvent {
  return new KeyboardEvent("keydown", { key, cancelable: true, bubbles: true, ...extra });
}

describe("useTableKeyboard — focus movement", () => {
  test("focusCell sets focus within bounds and skips special columns", () => {
    const { api } = setup();
    api.focusCell(0, "seq");
    expect(api.focusedCell.value).toBeNull();
    api.focusCell(0, "name");
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
  });

  test("focusCell ignores out-of-range rows/columns", () => {
    const { api } = setup();
    api.focusCell(99, "name");
    expect(api.focusedCell.value).toBeNull();
    api.focusCell(0, "missing");
    expect(api.focusedCell.value).toBeNull();
  });

  test("moveFocusRight/Left navigates within editable columns", () => {
    const { api } = setup();
    api.focusCell(0, "name");
    api.moveFocusRight();
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "age" });
    api.moveFocusRight();
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "age" });
    api.moveFocusLeft();
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
  });

  test("loop wraps horizontally to next/previous row", () => {
    const { api } = setup({ config: { loop: true } });
    api.focusCell(0, "age");
    api.moveFocusRight();
    expect(api.focusedCell.value).toEqual({ rowIndex: 1, columnKey: "name" });
    api.focusCell(0, "name");
    api.moveFocusLeft();
    expect(api.focusedCell.value).toEqual({ rowIndex: 1, columnKey: "age" });
  });

  test("moveFocusDown/Up navigates rows", () => {
    const { api } = setup();
    api.focusCell(0, "name");
    api.moveFocusDown();
    expect(api.focusedCell.value).toEqual({ rowIndex: 1, columnKey: "name" });
    api.moveFocusUp();
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
  });

  test("loop wraps vertically to first/last row", () => {
    const { api } = setup({ config: { loop: true } });
    api.focusCell(1, "name");
    api.moveFocusDown();
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
    api.moveFocusUp();
    expect(api.focusedCell.value).toEqual({ rowIndex: 1, columnKey: "name" });
  });
});

describe("useTableKeyboard — edit lifecycle", () => {
  test("startEdit opens the focused cell and notifies onCellEdit", () => {
    const onCellEdit = vi.fn();
    const { api } = setup({ onCellEdit });
    api.focusCell(0, "name");
    api.startEdit();
    expect(api.editingCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
    expect(onCellEdit).toHaveBeenCalledWith(0, "name");
  });

  test("startEdit respects isCellEditable", () => {
    const onCellEdit = vi.fn();
    const { api } = setup({ onCellEdit, isCellEditable: () => false });
    api.focusCell(0, "name");
    api.startEdit();
    expect(api.editingCell.value).toBeNull();
    expect(onCellEdit).not.toHaveBeenCalled();
  });

  test("cancelEdit clears editing and notifies onCellCancel", () => {
    const onCellCancel = vi.fn();
    const { api } = setup({ onCellCancel });
    api.focusCell(0, "name");
    api.startEdit();
    api.cancelEdit();
    expect(api.editingCell.value).toBeNull();
    expect(onCellCancel).toHaveBeenCalled();
  });

  test("completeEdit moves down when enterAction is next", () => {
    const { api } = setup({ config: { enterAction: "next" } });
    api.focusCell(0, "name");
    api.startEdit();
    api.completeEdit();
    expect(api.editingCell.value).toBeNull();
    expect(api.focusedCell.value).toEqual({ rowIndex: 1, columnKey: "name" });
  });

  test("clearFocus resets both states", () => {
    const { api } = setup();
    api.focusCell(0, "name");
    api.startEdit();
    api.clearFocus();
    expect(api.focusedCell.value).toBeNull();
    expect(api.editingCell.value).toBeNull();
  });
});

describe("useTableKeyboard — handleKeydown", () => {
  test("enabled 是 opt-in：不配 config 时所有键都放行", () => {
    const { api } = setup();
    expect(api.isEnabled()).toBe(false);
    api.focusCell(0, "name");
    const e = key("ArrowRight");
    api.handleKeydown(e);
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
    expect(e.defaultPrevented).toBe(false);
  });

  test("disabled config ignores all keys", () => {
    const { api } = setup({ config: { enabled: false } });
    api.focusCell(0, "name");
    const e = key("ArrowRight");
    api.handleKeydown(e);
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
    expect(e.defaultPrevented).toBe(false);
  });

  test("arrow keys navigate and are prevented when enabled", () => {
    const { api } = setup({ config: { enabled: true } });
    api.focusCell(0, "name");
    const e = key("ArrowRight");
    api.handleKeydown(e);
    expect(e.defaultPrevented).toBe(true);
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "age" });
  });

  test("无焦点格时方向键不拦截（不能无理由吞掉滚动）", () => {
    const { api } = setup({ config: { enabled: true } });
    const e = key("ArrowDown");
    api.handleKeydown(e);
    expect(e.defaultPrevented).toBe(false);
    expect(api.focusedCell.value).toBeNull();
  });

  test("无焦点格时 Enter 把焦点落到第一个可编辑单元格", () => {
    const { api } = setup({ config: { enabled: true } });
    const e = key("Enter");
    api.handleKeydown(e);
    expect(e.defaultPrevented).toBe(true);
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
  });

  test("无焦点格时 Enter 优先落到第一个「可编辑」单元格", () => {
    const { api } = setup({
      config: { enabled: true },
      isCellEditable: (_r, k) => k === "age",
    });
    api.handleKeydown(key("Enter"));
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "age" });
  });

  test("Tab 不被拦截（否则表格成键盘陷阱 WCAG 2.1.2）", () => {
    const { api } = setup({ config: { enabled: true } });
    api.focusCell(0, "name");
    const e = key("Tab");
    api.handleKeydown(e);
    expect(e.defaultPrevented).toBe(false);
    // 焦点不因 Tab 移动 —— Tab 的职责是进出表格，不是格内导航
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
  });

  test("事件来自子控件（内联编辑器）时一律放行", () => {
    const { api } = setup({ config: { enabled: true } });
    api.focusCell(0, "name");
    const input = document.createElement("input");
    document.body.appendChild(input);
    const e = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      cancelable: true,
      bubbles: true,
    });
    input.dispatchEvent(e);
    api.handleKeydown(e);
    expect(e.defaultPrevented).toBe(false);
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
    input.remove();
  });

  test("Enter starts edit with enterAction edit", () => {
    const onCellEdit = vi.fn();
    const { api } = setup({ config: { enabled: true, enterAction: "edit" }, onCellEdit });
    api.focusCell(0, "name");
    api.handleKeydown(key("Enter"));
    expect(api.editingCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
    expect(onCellEdit).toHaveBeenCalled();
  });

  test("Enter moves down with enterAction next", () => {
    const { api } = setup({ config: { enabled: true, enterAction: "next" } });
    api.focusCell(0, "name");
    api.handleKeydown(key("Enter"));
    expect(api.focusedCell.value).toEqual({ rowIndex: 1, columnKey: "name" });
  });

  test("Escape clears focus", () => {
    const { api } = setup({ config: { enabled: true } });
    api.focusCell(0, "name");
    api.handleKeydown(key("Escape"));
    expect(api.focusedCell.value).toBeNull();
  });

  test("while editing only Escape/Enter are handled", () => {
    const { api } = setup({ config: { enabled: true } });
    api.focusCell(0, "name");
    api.startEdit();
    const arrow = key("ArrowRight");
    api.handleKeydown(arrow);
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
    expect(arrow.defaultPrevented).toBe(false);
    const esc = key("Escape");
    api.handleKeydown(esc);
    expect(api.editingCell.value).toBeNull();
  });
});

// ── B3-13：列索引缓存的 key + length 双校验 ────────────────────────────────
// 背景：`getEditableColumns()` 原先只按 `getLeafColumns()` 的**引用**失效。
// 调用方若原地增删元素（同引用、长度变），缓存不会重建 → `getColumnIndex`
// 拿着陈旧下标 → 导航落到**已被删掉的列**上（跳错列，且不报错）。
describe("useTableKeyboard — 列索引缓存双校验（B3-13）", () => {
  /** getLeafColumns 返回调用方持有的同一个数组引用（可在测内原地改） */
  function setupMutable() {
    const cols: Column[] = [
      { title: "a", key: "a" },
      { title: "b", key: "b" },
      { title: "c", key: "c" },
    ];
    const data = [{ id: 1 }, { id: 2 }];
    const keyboardConfig = ref<KeyboardConfig | undefined>({ enabled: true });
    const api = useTableKeyboard(
      keyboardConfig,
      () => cols,
      () => data as never,
      {},
    );
    return { api, cols };
  }

  test("原地删掉中间列（同引用）后，向左导航不落到已删除的列上", () => {
    const { api, cols } = setupMutable();
    api.focusCell(0, "a");
    api.moveFocusRight();
    expect(api.focusedCell.value?.columnKey).toBe("b");
    api.moveFocusRight();
    expect(api.focusedCell.value?.columnKey).toBe("c");
    // 原地删除 b：数组引用不变，长度变化
    cols.splice(1, 1);
    api.moveFocusLeft();
    expect(api.focusedCell.value?.columnKey).toBe("a");
  });

  test("原地追加列（同引用）后，向右导航能到新列", () => {
    const { api, cols } = setupMutable();
    api.focusCell(0, "c");
    cols.push({ title: "d", key: "d" });
    api.moveFocusRight();
    expect(api.focusedCell.value?.columnKey).toBe("d");
  });

  test("焦点列被删掉时 getColumnIndex 语义为 -1（重建一次后仍查不到）", () => {
    const { api, cols } = setupMutable();
    api.focusCell(0, "c");
    cols.pop(); // c 消失
    // c 已不存在：向左导航应当原地不动，而不是跳到某个错列
    api.moveFocusLeft();
    expect(api.focusedCell.value?.columnKey).toBe("c");
    // 剩下的列仍可正常导航
    api.focusCell(0, "a");
    api.moveFocusRight();
    expect(api.focusedCell.value?.columnKey).toBe("b");
  });
});
