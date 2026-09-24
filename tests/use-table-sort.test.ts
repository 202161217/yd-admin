/**
 * useTableSort composable 测试
 */
import { expect, test, describe, vi } from "vite-plus/test";
import { useTableSort } from "../src/composables/use-table-sort";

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
