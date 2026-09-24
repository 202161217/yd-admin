/**
 * useTableFixed 测试 — 固定列左右偏移累计、宽度解析与各模式样式生成。
 */
import { describe, test, expect } from "vite-plus/test";
import { useTableFixed } from "../src/composables/use-table-fixed";
import type { Column } from "../src/components/data-display/table/types";

function setup(cols: Column[]) {
  return useTableFixed(
    () => cols,
    (col) => String(col.width ?? 100),
  );
}

describe("useTableFixed — offsets", () => {
  test("computes cumulative left offsets for left-fixed columns", () => {
    const api = setup([
      { title: "seq", key: "seq", fixed: "left", width: 50 },
      { title: "name", key: "name", fixed: "left", width: 120 },
      { title: "age", key: "age" },
    ]);
    expect(api.fixedLeftOffsets.value).toEqual({ seq: 0, name: 50 });
  });

  test("computes cumulative right offsets from the right edge", () => {
    const api = setup([
      { title: "age", key: "age" },
      { title: "ops", key: "ops", fixed: "right", width: 80 },
      { title: "del", key: "del", fixed: "right", width: 60 },
    ]);
    expect(api.fixedRightOffsets.value).toEqual({ ops: 60, del: 0 });
  });

  test("width provider string is parsed to px and invalid widths default to 100", () => {
    const api = useTableFixed(
      () => [{ title: "a", key: "a", fixed: "left", width: "40px" }],
      (col) => String(col.width ?? 100),
    );
    expect(api.fixedLeftOffsets.value.a).toBe(0);
    const api2 = useTableFixed(
      () => [
        { title: "x", key: "x", fixed: "left" },
        { title: "y", key: "y", fixed: "left", width: "nonsense" },
      ],
      (col) => String(col.width ?? 100),
    );
    expect(api2.fixedLeftOffsets.value.y).toBe(100);
  });
});

describe("useTableFixed — getFixedStyle", () => {
  test("returns left/right offsets and undefined otherwise", () => {
    const api = setup([
      { title: "a", key: "a", fixed: "left", width: 50 },
      { title: "b", key: "b", fixed: "right", width: 60 },
      { title: "c", key: "c" },
    ]);
    expect(api.getFixedStyle({ title: "a", key: "a", fixed: "left" })).toEqual({ left: "0px" });
    expect(api.getFixedStyle({ title: "b", key: "b", fixed: "right" })).toEqual({ right: "0px" });
    expect(api.getFixedStyle({ title: "c", key: "c" })).toBeUndefined();
  });
});

describe("useTableFixed — style helpers", () => {
  test("getVirtualHeaderStyle uses width/minWidth with flexShrink and fixed offsets", () => {
    const api = setup([
      { title: "a", key: "a", fixed: "left", width: 100 },
      { title: "b", key: "b" },
    ]);
    expect(api.getVirtualHeaderStyle({ title: "a", key: "a", fixed: "left", width: 100 })).toEqual({
      width: "100px",
      minWidth: "100px",
      flexShrink: "0",
      left: "0px",
    });
    expect(api.getVirtualHeaderStyle({ title: "b", key: "b" })).toEqual({ flex: "1" });
  });

  test("getVirtualCellStyle has no flex when width missing", () => {
    const api = setup([{ title: "a", key: "a", width: 100 }]);
    expect(api.getVirtualCellStyle({ title: "a", key: "a", width: 100 })).toEqual({
      width: "100px",
      minWidth: "100px",
      flexShrink: "0",
    });
    expect(api.getVirtualCellStyle({ title: "b", key: "b" })).toEqual({});
  });

  test("getNormalCellStyle returns undefined without width or fixed", () => {
    const api = setup([{ title: "a", key: "a", width: 100 }]);
    expect(api.getNormalCellStyle({ title: "a", key: "a", width: 100 })).toEqual({
      width: "100px",
      minWidth: "100px",
    });
    expect(api.getNormalCellStyle({ title: "b", key: "b" })).toBeUndefined();
  });

  test("getNormalCellStyle merges fixed offsets with base width", () => {
    const api = setup([{ title: "a", key: "a", fixed: "right", width: 50 }]);
    expect(api.getNormalCellStyle({ title: "a", key: "a", fixed: "right", width: 50 })).toEqual({
      width: "50px",
      minWidth: "50px",
      right: "0px",
    });
  });
});
