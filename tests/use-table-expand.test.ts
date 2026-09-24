/**
 * useTableExpand 测试 — 展开状态集、单行切换、全展开/折叠与事件发射。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { useTableExpand } from "../src/composables/use-table-expand";

function makeData(): Array<Record<string, unknown>> {
  return [
    { key: "r0", name: "A" },
    { key: "r1", name: "B" },
  ];
}

function setup(overrides: { expandable?: boolean; data?: Array<Record<string, unknown>> } = {}) {
  const data = overrides.data ?? makeData();
  const getDisplayData = () => data;
  const getRowKey = (row: Record<string, unknown>) => row.key as string;
  const emit = vi.fn();
  const api = useTableExpand(
    { getDisplayData, getRowKey, expandable: overrides.expandable ?? true },
    emit as never,
  );
  return { api, data, emit };
}

describe("useTableExpand", () => {
  test("starts empty and isAllExpanded is false", () => {
    const { api } = setup();
    expect(api.expandedRows.value.size).toBe(0);
    expect(api.isAllExpanded.value).toBe(false);
  });

  test("isAllExpanded is false when not expandable or empty", () => {
    const empty = setup({ data: [] });
    expect(empty.api.isAllExpanded.value).toBe(false);
    const disabled = setup({ expandable: false });
    expect(disabled.api.isAllExpanded.value).toBe(false);
  });

  test("toggleExpand adds and removes a key and emits expand", () => {
    const { api, emit } = setup();
    api.toggleExpand(0);
    expect(api.expandedRows.value.has("r0")).toBe(true);
    expect(emit).toHaveBeenCalledWith("expand", { key: "r0", name: "A" }, 0);
    expect(api.isAllExpanded.value).toBe(false);
    api.toggleExpand(0);
    expect(api.expandedRows.value.has("r0")).toBe(false);
    expect(emit).toHaveBeenCalledTimes(2);
  });

  test("toggleExpand out of range is a no-op", () => {
    const { api, emit } = setup();
    api.toggleExpand(99);
    expect(api.expandedRows.value.size).toBe(0);
    expect(emit).not.toHaveBeenCalled();
  });

  test("isAllExpanded becomes true when all rows are expanded", () => {
    const { api } = setup();
    api.toggleExpand(0);
    expect(api.isAllExpanded.value).toBe(false);
    api.toggleExpand(1);
    expect(api.isAllExpanded.value).toBe(true);
  });

  test("toggleExpandAll expands all rows", () => {
    const { api } = setup();
    api.toggleExpandAll();
    expect(api.expandedRows.value).toEqual(new Set(["r0", "r1"]));
    expect(api.isAllExpanded.value).toBe(true);
  });

  test("toggleExpandAll collapses when already all expanded", () => {
    const { api } = setup();
    api.toggleExpandAll();
    api.toggleExpandAll();
    expect(api.expandedRows.value.size).toBe(0);
    expect(api.isAllExpanded.value).toBe(false);
  });

  test("toggleExpandAll on empty data leaves the set empty", () => {
    const { api } = setup({ data: [] });
    api.toggleExpandAll();
    expect(api.expandedRows.value.size).toBe(0);
  });

  test("expanded set uses row keys from getRowKey", () => {
    const data = [{ id: 7 }, { id: 8 }];
    const getDisplayData = () => data;
    const getRowKey = (row: Record<string, unknown>) => row.id as number;
    const emit = vi.fn();
    const api = useTableExpand({ getDisplayData, getRowKey, expandable: true }, emit as never);
    api.toggleExpand(1);
    expect(api.expandedRows.value.has(8)).toBe(true);
    expect(api.isAllExpanded.value).toBe(false);
  });
});
