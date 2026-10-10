/**
 * useTableFixed 测试 — 固定列左右偏移累计、宽度解析与各模式样式生成。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { useTableFixed } from "../src/composables/use-table-fixed";
import type { Column } from "../src/components/data-display/table/types";

function setup(cols: Column[]) {
  return useTableFixed(
    () => cols,
    (col) => String(col.width ?? 100),
  );
}

/**
 * 与真实接线一致的宽度提供者（`useTableColumnResize.getColumnWidth` 的等价物）：
 * 数字 → `"NNpx"`，字符串 → 原样透传（因此可能是 `"50%"` / `"auto"`），缺省 → `"100px"`。
 */
function setupReal(cols: Column[]) {
  return useTableFixed(
    () => cols,
    (col) =>
      col.width == null ? "100px" : typeof col.width === "number" ? `${col.width}px` : col.width,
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

// ===========================================================================
// O4：固定列的偏移只能由「可解析为像素」的宽度累加。
// 百分比 / auto / rem / calc() 在无 DOM 测量时无法得知真实像素宽，
// 旧实现用 `parseFloat(width.replace("px",""))` 把它们当成「同数字的 px」
// （"50%" → 50、"1.5rem" → 1.5），导致左侧固定列的 left 偏移整体错位。
// 现语义：不可解析 → 回落 100px（与「宽度缺省」一致）+ 开发期提示一次。
// 唯一可观察量 = 偏移累加值；区分点落在**非首个**固定列上（首列恒为 0）。
// ===========================================================================
describe("useTableFixed — O4 非 px 宽度语义", () => {
  test("百分比宽度不再被当作同数字的 px：偏移按回落值累加", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const api = setupReal([
        { title: "a", key: "a", fixed: "left", width: 100 },
        { title: "b", key: "b", fixed: "left", width: "50%" },
        { title: "c", key: "c", fixed: "left", width: 60 },
      ]);
      // 旧行为（"50%" 当 50px）：{ a: 0, b: 100, c: 150 }
      expect(api.fixedLeftOffsets.value).toEqual({ a: 0, b: 100, c: 200 });

      const right = setupReal([
        { title: "x", key: "x", fixed: "right", width: 60 },
        { title: "y", key: "y", fixed: "right", width: "25%" },
      ]);
      // 旧行为（"25%" 当 25px）：{ x: 25, y: 0 }
      expect(right.fixedRightOffsets.value).toEqual({ x: 100, y: 0 });

      // 宽度本身仍原样透传给样式：浏览器能正常渲染百分比，只是偏移是近似值
      expect(
        api.getVirtualHeaderStyle({ title: "b", key: "b", fixed: "left", width: "50%" }),
      ).toEqual({ width: "50%", minWidth: "50%", flexShrink: "0", left: "100px" });
    } finally {
      warn.mockRestore();
    }
  });

  test("auto / rem / calc() / 垃圾串统一回落 100px，且不再产生 NaN 偏移", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const api = setupReal([
        { title: "a", key: "a", fixed: "left", width: "auto" },
        { title: "b", key: "b", fixed: "left", width: "1.5rem" },
        { title: "c", key: "c", fixed: "left", width: "calc(100% - 20px)" },
        { title: "d", key: "d", fixed: "left", width: "nonsense" },
      ]);
      // 旧行为：{ a: 0, b: 100, c: 101.5, d: 201.5 }（1.5rem 被当成 1.5px）
      expect(api.fixedLeftOffsets.value).toEqual({ a: 0, b: 100, c: 200, d: 300 });
    } finally {
      warn.mockRestore();
    }
  });

  test("非有限数字经提供者序列化后（NaNpx / Infinitypx）回落 100px，不再污染后续累加", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      // 真实提供者会把数字拼成 `"${n}px"`，故 NaN / Infinity 到这里已是字符串
      const api = setupReal([
        { title: "a", key: "a", fixed: "left", width: 120 },
        { title: "b", key: "b", fixed: "left", width: Number.NaN },
        { title: "c", key: "c", fixed: "left", width: Number.POSITIVE_INFINITY },
        { title: "d", key: "d", fixed: "left", width: 60 },
      ]);
      // 旧行为：{ a: 0, b: 120, c: 220, d: Infinity }（Infinity 进入累加后污染其后所有列）
      expect(api.fixedLeftOffsets.value).toEqual({ a: 0, b: 120, c: 220, d: 320 });
    } finally {
      warn.mockRestore();
    }
  });

  test("合法 px 取值（大小写 / 首尾空白 / 无单位数字）仍按数值解析", () => {
    const api = setupReal([
      { title: "a", key: "a", fixed: "left", width: "120px" },
      { title: "b", key: "b", fixed: "left", width: "120PX" },
      { title: "c", key: "c", fixed: "left", width: " 120px " },
      { title: "d", key: "d", fixed: "left", width: "120" },
    ]);
    expect(api.fixedLeftOffsets.value).toEqual({ a: 0, b: 120, c: 240, d: 360 });
  });

  test("宽度缺省仍回落 100px", () => {
    const api = setupReal([
      { title: "a", key: "a", fixed: "left" },
      { title: "b", key: "b", fixed: "left" },
    ]);
    expect(api.fixedLeftOffsets.value).toEqual({ a: 0, b: 100 });
  });

  test("不可解析取值只告警一次（多实例去重），可解析取值不告警", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      // 正对照：本用例专用取值，避免与同文件其它用例的去重集合互相干扰
      setupReal([{ title: "a", key: "a", fixed: "left", width: "77vw" }]).fixedLeftOffsets.value;
      setupReal([{ title: "a", key: "a", fixed: "left", width: "77vw" }]).fixedLeftOffsets.value;
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]?.[0])).toContain("77vw");

      // 负对照：可解析取值不产生任何告警
      warn.mockClear();
      setupReal([{ title: "b", key: "b", fixed: "left", width: "120px" }]).fixedLeftOffsets.value;
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });
});
