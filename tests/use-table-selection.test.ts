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

  test("setSelection installs keys AND emits selection-change（B2-8：写状态必通知）", () => {
    const { api, emit } = setup();
    api.setSelection([2, 3]);
    expect(api.selectedKeys.value).toEqual(new Set([2, 3]));
    expect(emit).toHaveBeenCalledWith("selection-change", [2, 3]);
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

  test("setRadioValue installs a value AND emits radio-change（B2-8）", () => {
    const { api, emit } = setup();
    api.setRadioValue(3);
    expect(api.radioValue.value).toBe(3);
    expect(emit).toHaveBeenCalledWith("radio-change", 3);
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

// ── 行下标语义（`indexOf` → WeakMap 索引优化后必须保持一致）─────────────
// 背景：`isRowDisabled` / `isRowRadioDisabled` 会在模板里逐行调用，
// 原先每次 `getData().indexOf(row)` 使全表退化为 O(n²)。
// 改为一次性建 WeakMap 索引；此处钉死「传给 disabled 回调的下标」与
// `Array.prototype.indexOf` 完全一致（含重复引用取首次、未命中为 -1）。
describe("useTableSelection — 行下标语义", () => {
  test("checkbox disabled 回调收到行在数据中的真实下标", () => {
    const seen: Array<[string, number]> = [];
    const { api } = setup({
      checkboxConfig: {
        disabled: (row, index) => {
          seen.push([String(row.id), index]);
          return index === 1;
        },
      },
    });
    expect(api.isRowDisabled(DATA[1]!)).toBe(true);
    expect(api.isRowDisabled(DATA[0]!)).toBe(false);
    expect(api.isRowDisabled(DATA[2]!)).toBe(false);
    expect(seen).toContainEqual(["1", 0]);
    expect(seen).toContainEqual(["2", 1]);
    expect(seen).toContainEqual(["3", 2]);
  });

  test("radio disabled 回调同样收到真实下标", () => {
    const { api } = setup({ radioConfig: { disabled: (_row, index) => index === 2 } });
    expect(api.isRowRadioDisabled(DATA[2]!)).toBe(true);
    expect(api.isRowRadioDisabled(DATA[0]!)).toBe(false);
    expect(api.isRowRadioDisabled(DATA[1]!)).toBe(false);
  });

  test("同一行对象重复出现时取首次下标（与 indexOf 一致）", () => {
    const dup: TableRow = { id: 9, name: "dup" };
    // ⚠️ 重复引用刻意放在下标 1 与 3（而非 0）——若实现退化成「恒返回 0」
    // 这类错误，期望值 1 会让用例转红；放在 0 则与错误值重合，探针失效。
    const data: TableRow[] = [{ id: 1, name: "A" }, dup, { id: 2, name: "B" }, dup];
    const seen: number[] = [];
    const api = useTableSelection(
      {
        getData: () => data,
        rowKey: "id",
        checkboxConfig: {
          disabled: (_row, index) => {
            seen.push(index);
            return false;
          },
        },
      },
      vi.fn() as never,
    );
    api.isRowDisabled(dup);
    // 首次出现下标为 1（`indexOf` 语义），不是 0、不是 3
    expect(seen).toEqual([1]);
  });

  test("数据中不存在的行按 -1 语义处理（不会被误判为禁用）", () => {
    // 谓词「凡存在于数据中的行都禁用」：只有真实下标 ≥ 0 才命中。
    // 若实现退化成「恒返回 0」，幽灵行会被误判为禁用 → 用例转红。
    const { api } = setup({ checkboxConfig: { disabled: (_row, index) => index >= 0 } });
    expect(api.isRowDisabled({ id: 999, name: "ghost" })).toBe(false);
    // 正对照：数据中真实存在的行仍按 `index >= 0` 命中禁用
    expect(api.isRowDisabled(DATA[0]!)).toBe(true);
  });
});

describe("useTableSelection — B2-8 受控写入必发事件 + 幂等", () => {
  test("setSelection 发 selection-change（与 clear/toggle 同口径）", () => {
    const emit = vi.fn();
    const data = [{ id: 1 }, { id: 2 }];
    const api = useTableSelection(
      {
        getData: () => data,
        rowKey: "id",
        checkboxConfig: () => undefined,
        radioConfig: () => undefined,
      },
      emit as never,
    );
    api.setSelection([1, 2]);
    expect(api.getSelectedRows()).toHaveLength(2);
    expect(emit).toHaveBeenCalledWith("selection-change", [1, 2]);
  });

  test("setSelection 内容相同则早退（防止受控回写循环）", () => {
    const emit = vi.fn();
    const data = [{ id: 1 }, { id: 2 }];
    const api = useTableSelection(
      {
        getData: () => data,
        rowKey: "id",
        checkboxConfig: () => undefined,
        radioConfig: () => undefined,
      },
      emit as never,
    );
    api.setSelection([1]);
    emit.mockClear();
    api.setSelection([1]); // 同内容新数组
    expect(emit).not.toHaveBeenCalled();
  });

  test("setRadioValue 发 radio-change 且同值早退", () => {
    const emit = vi.fn();
    const data = [{ id: 1 }, { id: 2 }];
    const api = useTableSelection(
      {
        getData: () => data,
        rowKey: "id",
        checkboxConfig: () => undefined,
        radioConfig: () => undefined,
      },
      emit as never,
    );
    api.setRadioValue(2);
    expect(api.isRowRadioSelected(data[1]!)).toBe(true);
    expect(emit).toHaveBeenCalledWith("radio-change", 2);
    emit.mockClear();
    api.setRadioValue(2);
    expect(emit).not.toHaveBeenCalled();
  });
});
