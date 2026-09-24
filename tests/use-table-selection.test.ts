/**
 * useTableSelection 测试 — 复选框多选、全选/半选、单选模式及禁用拦截逻辑。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { useTableSelection } from "../src/composables/use-table-selection";
import type { TableRow } from "../src/types";

const DATA: TableRow[] = [
  { id: 1, name: "A" },
  { id: 2, name: "B" },
  { id: 3, name: "C" },
];

function setup(
  overrides: {
    checkboxConfig?: Parameters<typeof useTableSelection>[0]["checkboxConfig"];
    radioConfig?: Parameters<typeof useTableSelection>[0]["radioConfig"];
  } = {},
) {
  const emit = vi.fn();
  const api = useTableSelection(
    {
      getData: () => DATA,
      rowKey: "id",
      checkboxConfig: overrides.checkboxConfig,
      radioConfig: overrides.radioConfig,
    },
    emit as never,
  );
  return { api, emit };
}

describe("useTableSelection — checkbox multi-select", () => {
  test("toggleRowSelection adds then removes a key and emits", () => {
    const { api, emit } = setup();
    api.toggleRowSelection(DATA[0]!);
    expect(api.selectedKeys.value.has(1)).toBe(true);
    expect(emit).toHaveBeenCalledWith("selection-change", [1]);
    api.toggleRowSelection(DATA[0]!);
    expect(api.selectedKeys.value.size).toBe(0);
    expect(emit).toHaveBeenCalledWith("selection-change", []);
  });

  test("disabled rows are excluded from checkableKeys and cannot toggle", () => {
    const { api, emit } = setup({ checkboxConfig: { disabled: (row) => row.id === 2 } });
    expect(api.checkableKeys.value).toEqual([1, 3]);
    api.toggleRowSelection(DATA[1]!);
    expect(api.selectedKeys.value.size).toBe(0);
    expect(emit).not.toHaveBeenCalled();
  });

  test("beforeCheck can block selection", () => {
    const { api } = setup({ checkboxConfig: { beforeCheck: () => false } });
    api.toggleRowSelection(DATA[0]!);
    expect(api.selectedKeys.value.size).toBe(0);
  });

  test("isAllChecked / isIndeterminate reflect partial and full selection", () => {
    const { api } = setup();
    expect(api.isAllChecked.value).toBe(false);
    expect(api.isIndeterminate.value).toBe(false);
    api.toggleRowSelection(DATA[0]!);
    expect(api.isAllChecked.value).toBe(false);
    expect(api.isIndeterminate.value).toBe(true);
    api.toggleAllSelection();
    expect(api.isAllChecked.value).toBe(true);
    expect(api.isIndeterminate.value).toBe(false);
  });

  test("toggleAllSelection selects and clears all checkable rows", () => {
    const { api, emit } = setup();
    expect(api.isAllChecked.value).toBe(false); // 预热计算，模拟表头已渲染全选状态
    api.toggleAllSelection();
    expect(api.selectedKeys.value).toEqual(new Set([1, 2, 3]));
    expect(emit).toHaveBeenCalledWith("select-all", true);
    api.toggleAllSelection();
    expect(api.selectedKeys.value.size).toBe(0);
    expect(emit).toHaveBeenCalledWith("select-all", false);
  });

  test("toggleAllSelection skips disabled rows", () => {
    const { api } = setup({ checkboxConfig: { disabled: (row) => row.id === 2 } });
    api.toggleAllSelection();
    expect(api.selectedKeys.value).toEqual(new Set([1, 3]));
  });

  test("clearSelection empties the set and emits empty change", () => {
    const { api, emit } = setup();
    api.toggleAllSelection();
    api.clearSelection();
    expect(api.selectedKeys.value.size).toBe(0);
    expect(emit).toHaveBeenLastCalledWith("selection-change", []);
  });

  test("setSelection installs keys without emitting", () => {
    const { api, emit } = setup();
    api.setSelection([2, 3]);
    expect(api.selectedKeys.value).toEqual(new Set([2, 3]));
    expect(emit).not.toHaveBeenCalled();
  });

  test("getSelectedRows and isRowSelected", () => {
    const { api } = setup();
    api.setSelection([1, 3]);
    expect(api.getSelectedRows()).toEqual([DATA[0], DATA[2]]);
    expect(api.isRowSelected(DATA[1]!)).toBe(false);
    expect(api.isRowSelected(DATA[2]!)).toBe(true);
  });

  test("isRowDisabled reflects checkbox disabled config", () => {
    const { api } = setup({ checkboxConfig: { disabled: (row) => row.id === 2 } });
    expect(api.isRowDisabled(DATA[1]!)).toBe(true);
    expect(api.isRowDisabled(DATA[0]!)).toBe(false);
    expect(api.isRowDisabled).toBeDefined();
  });
});

describe("useTableSelection — radio single-select", () => {
  test("toggleRadio sets the key and emits", () => {
    const { api, emit } = setup();
    api.toggleRadio(DATA[1]!);
    expect(api.radioValue.value).toBe(2);
    expect(emit).toHaveBeenCalledWith("radio-change", 2);
  });

  test("disabled rows cannot be radio-selected", () => {
    const { api, emit } = setup({ radioConfig: { disabled: (row) => row.id === 2 } });
    api.toggleRadio(DATA[1]!);
    expect(api.radioValue.value).toBeNull();
    expect(emit).not.toHaveBeenCalled();
  });

  test("clearRadio resets the value and emits null", () => {
    const { api, emit } = setup();
    api.toggleRadio(DATA[0]!);
    api.clearRadio();
    expect(api.radioValue.value).toBeNull();
    expect(emit).toHaveBeenLastCalledWith("radio-change", null);
  });

  test("setRadioValue installs a value without emitting", () => {
    const { api, emit } = setup();
    api.setRadioValue(3);
    expect(api.radioValue.value).toBe(3);
    expect(emit).not.toHaveBeenCalled();
  });

  test("isRowRadioSelected and isRowRadioDisabled", () => {
    const { api } = setup({ radioConfig: { disabled: (row) => row.id === 3 } });
    api.setRadioValue(2);
    expect(api.isRowRadioSelected(DATA[1]!)).toBe(true);
    expect(api.isRowRadioSelected(DATA[0]!)).toBe(false);
    expect(api.isRowRadioDisabled(DATA[2]!)).toBe(true);
    expect(api.isRowRadioDisabled(DATA[0]!)).toBe(false);
  });
});
