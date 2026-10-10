/**
 * useTableSort composable 测试
 */
import { expect, test, describe, vi } from "vite-plus/test";
import { useTableSort } from "../src/composables/use-table-sort";
import type { SortConfig } from "../src/components/data-display/table/types";

function createMockEmit() {
  return vi.fn();
}

describe("useTableSort", () => {
  const data = [
    { name: "Charlie", age: 30 },
    { name: "Alice", age: 25 },
    { name: "Bob", age: 35 },
  ];

  function setup(overrides?: { data?: typeof data; remote?: boolean }) {
    const emitFn = createMockEmit();
    const emit: any = (e: string, ...args: unknown[]) => emitFn(e, ...args);
    const getData = () => overrides?.data ?? data;
    const isRemote = () => overrides?.remote ?? false;

    const sort = useTableSort(getData, isRemote, emit);
    return { sort, emitFn };
  }

  test("returns empty sortStates initially", () => {
    const { sort } = setup();
    expect(sort.sortStates.value).toEqual([]);
  });

  test("handleSort sets asc on first click", () => {
    const { sort } = setup();
    sort.handleSort("name");
    expect(sort.sortStates.value).toEqual([{ key: "name", order: "asc", priority: 1 }]);
  });

  test("handleSort cycles to desc on second click", () => {
    const { sort } = setup();
    sort.handleSort("name");
    sort.handleSort("name");
    expect(sort.sortStates.value).toEqual([{ key: "name", order: "desc", priority: 1 }]);
  });

  test("handleSort removes state on third click", () => {
    const { sort } = setup();
    sort.handleSort("name");
    sort.handleSort("name");
    sort.handleSort("name");
    expect(sort.sortStates.value).toEqual([]);
  });

  test("sortedData sorts ascending by name", () => {
    const { sort } = setup();
    sort.handleSort("name");
    const names = sort.sortedData.value.map((r) => r.name);
    expect(names).toEqual(["Alice", "Bob", "Charlie"]);
  });

  test("sortedData sorts descending by name", () => {
    const { sort } = setup();
    sort.handleSort("name");
    sort.handleSort("name");
    const names = sort.sortedData.value.map((r) => r.name);
    expect(names).toEqual(["Charlie", "Bob", "Alice"]);
  });

  test("sortedData returns original data when no sort is active", () => {
    const { sort } = setup();
    const names = sort.sortedData.value.map((r) => r.name);
    expect(names).toEqual(["Charlie", "Alice", "Bob"]);
  });

  test("sortBy sets a specific sort order", () => {
    const { sort } = setup();
    sort.sortBy("age", "desc");
    expect(sort.sortStates.value).toEqual([{ key: "age", order: "desc", priority: 1 }]);
    const ages = sort.sortedData.value.map((r) => r.age);
    expect(ages).toEqual([35, 30, 25]);
  });

  test("clearSort resets sort states", () => {
    const { sort } = setup();
    sort.handleSort("name");
    sort.clearSort();
    expect(sort.sortStates.value).toEqual([]);
  });

  test("clearSort emits sort-change with empty array", () => {
    const { sort, emitFn } = setup();
    sort.clearSort();
    expect(emitFn).toHaveBeenCalledWith("sort-change", []);
  });

  test("isColumnSorted returns true for sorted column", () => {
    const { sort } = setup();
    sort.handleSort("name");
    expect(sort.isColumnSorted("name")).toBe(true);
    expect(sort.isColumnSorted("age")).toBe(false);
  });

  test("getSortOrder returns current order", () => {
    const { sort } = setup();
    sort.handleSort("age");
    expect(sort.getSortOrder("age")).toBe("asc");
  });

  test("getSortOrder returns null for unsorted column", () => {
    const { sort } = setup();
    expect(sort.getSortOrder("name")).toBeNull();
  });

  test("handleSort emits sort and sort-change events", () => {
    const { sort, emitFn } = setup();
    sort.handleSort("name");
    expect(emitFn).toHaveBeenCalledWith("sort", "name", "asc");
    expect(emitFn).toHaveBeenCalledWith("sort-change", sort.sortStates.value);
  });

  test("multi-sort via shift key adds column", () => {
    const { sort } = setup();
    sort.handleSort("name");
    sort.handleSort("age", { shiftKey: true } as MouseEvent);
    expect(sort.sortStates.value.length).toBe(2);
    expect(sort.sortStates.value[0].key).toBe("name");
    expect(sort.sortStates.value[1].key).toBe("age");
  });

  test("sortedData uses custom sortMethod when provided", () => {
    const customData = [{ id: "10" }, { id: "2" }, { id: "100" }];
    const customSort = (a: Record<string, unknown>, b: Record<string, unknown>) =>
      Number(a.id) - Number(b.id);

    const columns = [{ key: "id", title: "ID", sortMethod: customSort }];
    const emitFn = createMockEmit();
    const emit: any = (e: string, ...args: unknown[]) => emitFn(e, ...args);

    const sort = useTableSort(
      () => customData,
      () => false,
      emit,
      () => columns,
    );
    sort.handleSort("id");
    const ids = sort.sortedData.value.map((r) => r.id);
    expect(ids).toEqual(["2", "10", "100"]);
  });

  test("sortedKeys computed reflects current sort keys", () => {
    const { sort } = setup();
    expect(sort.sortedKeys.value).toEqual([]);
    sort.handleSort("name");
    expect(sort.sortedKeys.value).toEqual(["name"]);
  });

  test("sortOrders computed reflects current orders", () => {
    const { sort } = setup();
    sort.handleSort("name");
    expect(sort.sortOrders.value).toEqual({ name: "asc" });
  });

  test("does not sort data in remote mode", () => {
    const { sort } = setup({ remote: true });
    sort.handleSort("name");
    const names = sort.sortedData.value.map((r) => r.name);
    expect(names).toEqual(["Charlie", "Alice", "Bob"]);
  });

  test("handles null values in default comparison", () => {
    const nullData = [{ name: "Alice" }, { name: null }, { name: "Bob" }];
    const emitFn = createMockEmit();
    const emit: any = (e: string, ...args: unknown[]) => emitFn(e, ...args);
    const sort = useTableSort(
      () => nullData,
      () => false,
      emit,
    );
    sort.handleSort("name");
    const names = sort.sortedData.value.map((r) => r.name);
    expect(names).toEqual([null, "Alice", "Bob"]);
  });
});

// ── P1-b：sortConfig（orders / multiple / remote）─────────────────────
// 契约：默认行为完全不变（orders 默认 ["asc","desc",null]，多列需按 Shift）。
describe("useTableSort — sortConfig", () => {
  const data = [
    { name: "Charlie", age: 30 },
    { name: "Alice", age: 25 },
    { name: "Bob", age: 35 },
  ];

  function setupCfg(sortConfig?: SortConfig) {
    const emitFn = createMockEmit();
    const emit: any = (e: string, ...args: unknown[]) => emitFn(e, ...args);
    const sort = useTableSort(
      () => data,
      () => false,
      emit,
      undefined,
      () => sortConfig,
    );
    return { sort, emitFn };
  }

  test("multiple:true 时不按 Shift 也能叠加多列排序", () => {
    const { sort } = setupCfg({ multiple: true });
    sort.handleSort("name");
    sort.handleSort("age");
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["name", "age"]);
    expect(sort.sortStates.value.map((s) => s.priority)).toEqual([1, 2]);
  });

  test("负对照：未配置 multiple 时第二列替换第一列（既有行为不变）", () => {
    const { sort } = setupCfg();
    sort.handleSort("name");
    sort.handleSort("age");
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["age"]);
  });

  test("multiple:true 时点击已排序列仍按 orders 循环（不追加重复列）", () => {
    const { sort } = setupCfg({ multiple: true });
    sort.handleSort("name");
    sort.handleSort("age");
    sort.handleSort("name");
    expect(sort.sortStates.value.map((s) => `${s.key}:${s.order}`)).toEqual([
      "name:desc",
      "age:asc",
    ]);
  });

  test("orders 不含 null 时循环回第一项，永不进入未排序", () => {
    const { sort } = setupCfg({ orders: ["desc", "asc"] });
    sort.handleSort("name");
    expect(sort.getSortOrder("name")).toBe("desc");
    sort.handleSort("name");
    expect(sort.getSortOrder("name")).toBe("asc");
    sort.handleSort("name");
    expect(sort.getSortOrder("name")).toBe("desc");
    expect(sort.sortStates.value).toHaveLength(1);
  });

  test("orders 显式含 null 时与默认一致（asc→desc→取消）", () => {
    const { sort } = setupCfg({ orders: ["asc", "desc", null] });
    sort.handleSort("name");
    expect(sort.getSortOrder("name")).toBe("asc");
    sort.handleSort("name");
    expect(sort.getSortOrder("name")).toBe("desc");
    sort.handleSort("name");
    expect(sort.sortStates.value).toEqual([]);
  });

  test("orders 以 null 开头时首点落到第一个非 null 顺序", () => {
    const { sort } = setupCfg({ orders: [null, "desc"] });
    sort.handleSort("name");
    expect(sort.getSortOrder("name")).toBe("desc");
  });

  test("orders 为空数组时回落到默认顺序", () => {
    const { sort } = setupCfg({ orders: [] });
    sort.handleSort("name");
    expect(sort.getSortOrder("name")).toBe("asc");
    sort.handleSort("name");
    sort.handleSort("name");
    expect(sort.sortStates.value).toEqual([]);
  });

  test("remote:true 只派发事件，不做本地排序", () => {
    const { sort, emitFn } = setupCfg({ remote: true });
    sort.handleSort("name");
    expect(sort.sortedData.value.map((r) => r.name)).toEqual(["Charlie", "Alice", "Bob"]);
    expect(emitFn).toHaveBeenCalledWith("sort", "name", "asc");
    expect(emitFn).toHaveBeenCalledWith("sort-change", sort.sortStates.value);
  });

  test("负对照：未配置 remote 时仍做本地排序", () => {
    const { sort } = setupCfg();
    sort.handleSort("name");
    expect(sort.sortedData.value.map((r) => r.name)).toEqual(["Alice", "Bob", "Charlie"]);
  });
});

// ── Column.multipleSortable：列级「不清理其它列」开关 ────────────────────
// 背景：该字段此前只存在于 docs / demo / README，`Column` 类型里没有、也从未接线
// —— 文档承诺了但功能不存在。此处钉死它现在真的生效。
describe("useTableSort — Column.multipleSortable", () => {
  const data = [{ name: "Charlie" }, { name: "Alice" }, { name: "Bob" }];

  function setupCols(columns: Array<Record<string, unknown>>) {
    const emitFn = createMockEmit();
    const emit: any = (e: string, ...args: unknown[]) => emitFn(e, ...args);
    const sort = useTableSort(
      () => data,
      () => false,
      emit,
      () => columns as never,
    );
    return { sort, emitFn };
  }

  test("声明 multipleSortable 的列点击时不清理其它列", () => {
    const { sort } = setupCols([{ key: "age", title: "Age", multipleSortable: true }]);
    sort.handleSort("name"); // name 未声明 → 单列模式（替换）
    sort.handleSort("age"); // age 声明了 → 多列模式（追加）
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["name", "age"]);
  });

  test("负对照：未声明的列点击仍替换（默认行为不变）", () => {
    const { sort } = setupCols([{ key: "age", title: "Age" }]);
    sort.handleSort("name");
    sort.handleSort("age");
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["age"]);
  });
});
