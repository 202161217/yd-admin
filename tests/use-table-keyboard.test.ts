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
  test("disabled config ignores all keys", () => {
    const { api } = setup({ config: { enabled: false } });
    api.focusCell(0, "name");
    const e = key("ArrowRight");
    api.handleKeydown(e);
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
    expect(e.defaultPrevented).toBe(false);
  });

  test("arrow keys navigate and are prevented", () => {
    const { api } = setup();
    api.focusCell(0, "name");
    const e = key("ArrowRight");
    api.handleKeydown(e);
    expect(e.defaultPrevented).toBe(true);
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "age" });
  });

  test("Tab moves right, Shift+Tab moves left", () => {
    const { api } = setup();
    api.focusCell(0, "name");
    api.handleKeydown(key("Tab"));
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "age" });
    api.handleKeydown(key("Tab", { shiftKey: true }));
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
  });

  test("Enter starts edit with enterAction edit", () => {
    const onCellEdit = vi.fn();
    const { api } = setup({ config: { enterAction: "edit" }, onCellEdit });
    api.focusCell(0, "name");
    api.handleKeydown(key("Enter"));
    expect(api.editingCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
    expect(onCellEdit).toHaveBeenCalled();
  });

  test("Enter moves down with enterAction next", () => {
    const { api } = setup({ config: { enterAction: "next" } });
    api.focusCell(0, "name");
    api.handleKeydown(key("Enter"));
    expect(api.focusedCell.value).toEqual({ rowIndex: 1, columnKey: "name" });
  });

  test("Escape clears focus", () => {
    const { api } = setup();
    api.focusCell(0, "name");
    api.handleKeydown(key("Escape"));
    expect(api.focusedCell.value).toBeNull();
  });

  test("while editing only Escape/Enter are handled", () => {
    const { api } = setup();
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
