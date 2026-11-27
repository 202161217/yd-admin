/**
 * table-date-value 测试 — 日期筛选值的解析与比较（O7）。
 *
 * 核心不变式：`YYYY-M-D` 形态一律按**本地时区**构造（不是 UTC），
 * 且边界不含时间部分时按**本地日历日**比较、含边界日。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import {
  stringifyCellValue,
  parseDateLikeToTime,
  hasTimePart,
  toLocalDayKey,
  hasDateRangeConstraint,
  resolveDateRange,
  matchDateFilter,
} from "../src/composables/table-date-value";
import type { DateFilterRange } from "../src/composables/table-date-value";

/**
 * 生产代码是**两步**：`resolveDateRange`（每列一次）+ `matchDateFilter`（逐行）。
 * 本文件的匹配类断言关心的是「语义」，故用这个便捷包装合并两步；
 * 「解析只做一次」这一约束由 `tests/table-date-filter-resolve-once.test.ts` 单独钉死。
 */
function match(cellValue: unknown, range?: DateFilterRange): boolean {
  return matchDateFilter(cellValue, resolveDateRange(range));
}

describe("stringifyCellValue", () => {
  test("null / undefined → 空串", () => {
    expect(stringifyCellValue(null)).toBe("");
    expect(stringifyCellValue(undefined)).toBe("");
  });

  test("对象走 JSON.stringify", () => {
    expect(stringifyCellValue({ a: 1 })).toBe('{"a":1}');
  });

  /**
   * 单元格值来自消费者的 `data`，类型是 `unknown` —— ORM 实体、API 响应里带
   * 自引用（`node.parent.children[0] === node` 这类树结构）是常见形态。
   * `JSON.stringify` 对循环引用抛 `TypeError`，而本函数在**数据管道的逐行谓词**里
   * 被调用（`use-table-data-pipeline` 的 text 分支），抛点即表格渲染期 ——
   * 整张表白屏，而不是单个单元格显示异常。
   *
   * 与 `tool-call` / `agent-workflow` / `tool-ui` 的同族函数保持同一契约：
   * 序列化失败时返回可读的兜底文本，绝不抛。
   */
  test("循环引用对象不能抛错（与其它 stringify 辅助同契约）", () => {
    const cyclic: Record<string, unknown> = { name: "n" };
    cyclic.self = cyclic;
    expect(() => stringifyCellValue(cyclic)).not.toThrow();
    expect(typeof stringifyCellValue(cyclic)).toBe("string");
  });

  test("含 BigInt 的对象也不能抛错", () => {
    expect(() => stringifyCellValue({ n: 1n })).not.toThrow();
  });

  test("原始值走 String()", () => {
    expect(stringifyCellValue("x")).toBe("x");
    expect(stringifyCellValue(12)).toBe("12");
    expect(stringifyCellValue(true)).toBe("true");
  });
});

describe("parseDateLikeToTime — 本地时区不变式", () => {
  test("YYYY-MM-DD 按本地时区解析（不是 UTC）", () => {
    // 若误用 `new Date("2026-01-01")`，在 UTC-5 会得到前一天
    expect(parseDateLikeToTime("2026-01-01")).toBe(new Date(2026, 0, 1).getTime());
  });

  test("非补零、其它分隔符都归一到同一天", () => {
    const expected = new Date(2026, 0, 1).getTime();
    expect(parseDateLikeToTime("2026-1-1")).toBe(expected);
    expect(parseDateLikeToTime("2026/01/01")).toBe(expected);
    expect(parseDateLikeToTime("2026.1.1")).toBe(expected);
  });

  test("带时间部分按本地时分秒解析", () => {
    expect(parseDateLikeToTime("2026-01-01 10:30")).toBe(new Date(2026, 0, 1, 10, 30).getTime());
    expect(parseDateLikeToTime("2026-01-01T10:30:05")).toBe(
      new Date(2026, 0, 1, 10, 30, 5).getTime(),
    );
  });

  test("Date 实例取 getTime()", () => {
    const d = new Date(2026, 4, 6, 7, 8, 9);
    expect(parseDateLikeToTime(d)).toBe(d.getTime());
  });

  test("数字按毫秒时间戳", () => {
    expect(parseDateLikeToTime(1767225600000)).toBe(1767225600000);
  });

  test("十位纯数字按秒、十三位按毫秒", () => {
    expect(parseDateLikeToTime("1767225600")).toBe(1767225600000);
    expect(parseDateLikeToTime("1767225600000")).toBe(1767225600000);
  });

  test("空值 / 非有限数字 → null", () => {
    expect(parseDateLikeToTime(null)).toBeNull();
    expect(parseDateLikeToTime(undefined)).toBeNull();
    expect(parseDateLikeToTime("")).toBeNull();
    expect(parseDateLikeToTime("   ")).toBeNull();
    expect(parseDateLikeToTime(Number.NaN)).toBeNull();
    expect(parseDateLikeToTime(Number.POSITIVE_INFINITY)).toBeNull();
    expect(parseDateLikeToTime(true)).toBeNull();
    expect(parseDateLikeToTime({})).toBeNull();
  });

  test("⚠️ 不存在的日期必须返回 null（防 Date 构造函数静默进位）", () => {
    // `new Date(2026, 1, 30)` 会静默变成 2026-03-02
    expect(parseDateLikeToTime("2026-02-30")).toBeNull();
    expect(parseDateLikeToTime("2026-13-01")).toBeNull();
    expect(parseDateLikeToTime("2026-00-10")).toBeNull();
    expect(parseDateLikeToTime("2026-01-01 25:00")).toBeNull();
    expect(parseDateLikeToTime("2026-01-01 10:61")).toBeNull();
  });

  test("八位紧凑日期 YYYYMMDD 按本地时区解析", () => {
    expect(parseDateLikeToTime("20260101")).toBe(new Date(2026, 0, 1).getTime());
    expect(parseDateLikeToTime("20260230")).toBeNull();
  });

  test("无法识别的串 → null", () => {
    expect(parseDateLikeToTime("abc")).toBeNull();
    expect(parseDateLikeToTime("ana")).toBeNull();
  });

  test("⚠️ 短数字不得被 Date.parse 宽松地当成日期", () => {
    // `Date.parse("01")` 在 V8 下得到 2001-01-01 —— 必须挡掉
    expect(parseDateLikeToTime("01")).toBeNull();
    expect(parseDateLikeToTime("12")).toBeNull();
    expect(parseDateLikeToTime("123")).toBeNull();
  });

  test("带时区的完整 ISO 串走 Date.parse（瞬时语义，与时区无关的断言）", () => {
    const iso = "2026-01-01T00:00:00Z";
    expect(parseDateLikeToTime(iso)).toBe(Date.parse(iso));
  });
});

describe("hasTimePart", () => {
  test("纯日期 → false", () => {
    expect(hasTimePart("2026-01-01")).toBe(false);
    expect(hasTimePart("  2026-1-1  ")).toBe(false);
  });

  test("带时间 → true", () => {
    expect(hasTimePart("2026-01-01 10:30")).toBe(true);
    expect(hasTimePart("2026-01-01T10:30")).toBe(true);
    expect(hasTimePart("2026-01-01T00:00:00Z")).toBe(true);
  });
});

describe("toLocalDayKey", () => {
  test("按本地年月日补零输出", () => {
    expect(toLocalDayKey(new Date(2026, 0, 1).getTime())).toBe("2026-01-01");
    expect(toLocalDayKey(new Date(2026, 11, 31, 23, 59).getTime())).toBe("2026-12-31");
  });
});

describe("matchDateFilter", () => {
  test("无边界 → 无约束命中", () => {
    expect(match("2026-01-01", undefined)).toBe(true);
    expect(match("2026-01-01", {})).toBe(true);
    expect(match("2026-01-01", { start: "", end: "" })).toBe(true);
    expect(match("apple", { start: "   ", end: undefined })).toBe(true);
  });

  test("同一天的不同写法互相命中（旧实现失配的正是这一条）", () => {
    const range = { start: "2026-01-01", end: "2026-01-01" };
    expect(match("2026-01-01", range)).toBe(true);
    expect(match("2026-1-1", range)).toBe(true);
    expect(match("2026/01/01", range)).toBe(true);
    expect(match(new Date(2026, 0, 1), range)).toBe(true);
    expect(match(new Date(2026, 0, 1).getTime(), range)).toBe(true);
  });

  test("边界不含时间时按天比较：当天任意时刻都命中", () => {
    const range = { start: "2026-01-01", end: "2026-01-01" };
    expect(match("2026-01-01 00:00:00", range)).toBe(true);
    expect(match("2026-01-01 23:59:59", range)).toBe(true);
  });

  test("区间两端都含边界日", () => {
    const range = { start: "2026-01-01", end: "2026-03-31" };
    expect(match("2026-01-01 00:00", range)).toBe(true);
    expect(match("2026-03-31 23:59", range)).toBe(true);
    expect(match("2026-02-15", range)).toBe(true);
    expect(match("2025-12-31 23:59", range)).toBe(false);
    expect(match("2026-04-01 00:00", range)).toBe(false);
  });

  test("只给 start / 只给 end 各只约束一端", () => {
    expect(match("2026-01-02", { start: "2026-01-02" })).toBe(true);
    expect(match("2026-01-01", { start: "2026-01-02" })).toBe(false);
    expect(match("2026-01-02", { end: "2026-01-02" })).toBe(true);
    expect(match("2026-01-03", { end: "2026-01-02" })).toBe(false);
  });

  test("边界含时间部分时按毫秒比较（同一天也可能被排除）", () => {
    expect(match("2026-01-01 09:00", { start: "2026-01-01 10:00" })).toBe(false);
    expect(match("2026-01-01 11:00", { start: "2026-01-01 10:00" })).toBe(true);
    expect(match("2026-01-01 11:00", { end: "2026-01-01 10:00" })).toBe(false);
  });

  test("单元格不是日期 → 不命中（日期列上的普通文本不该被某天命中）", () => {
    expect(match("apple", { start: "2026-01-01" })).toBe(false);
    expect(match(null, { start: "2026-01-01" })).toBe(false);
    expect(match(undefined, { start: "2026-01-01" })).toBe(false);
    expect(match("", { start: "2026-01-01" })).toBe(false);
    expect(match("2026-02-30", { start: "2026-01-01" })).toBe(false);
  });

  test("无法解析的边界被忽略，另一侧仍生效", () => {
    expect(match("2026-01-01", { start: "not-a-date" })).toBe(true);
    expect(match("2026-01-01", { start: "not-a-date", end: "not-a-date" })).toBe(true);
    expect(match("2026-01-01", { start: "not-a-date", end: "2025-12-31" })).toBe(false);
  });

  test("⚠️ 边界全不可解析 ≡ 未设置边界：非日期单元格也必须放行", () => {
    // 「忽略该边界」必须真的等于「不存在」，否则填个错值会把非日期行全滤掉
    expect(match("apple", { start: "not-a-date" })).toBe(true);
    expect(match(null, { start: "not-a-date" })).toBe(true);
    expect(match("apple", { start: "not-a-date", end: "2025-12-31" })).toBe(false);
  });

  test("非法边界只告警一次（同一值不刷屏）", () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      match("2026-01-01", { start: "unparsable-bound-xyz" });
      match("2026-01-02", { start: "unparsable-bound-xyz" });
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });
});

describe("hasDateRangeConstraint", () => {
  test("两端皆空 / undefined → false", () => {
    expect(hasDateRangeConstraint(undefined)).toBe(false);
    expect(hasDateRangeConstraint({})).toBe(false);
    expect(hasDateRangeConstraint({ start: "", end: "" })).toBe(false);
  });

  test("⚠️ 纯空白串不算约束（否则闸门说激活、匹配器却当没边界）", () => {
    expect(hasDateRangeConstraint({ start: "   " })).toBe(false);
    expect(hasDateRangeConstraint({ start: "\t", end: " " })).toBe(false);
  });

  test("任一端有值 → true", () => {
    expect(hasDateRangeConstraint({ start: "2026-01-01" })).toBe(true);
    expect(hasDateRangeConstraint({ end: "2026-01-01" })).toBe(true);
  });
});

describe("resolveDateRange", () => {
  test("解析出时间戳、粒度与预计算的日键", () => {
    const r = resolveDateRange({ start: "2026-01-01", end: "2026-03-31 10:30" });
    expect(r.constrained).toBe(true);
    expect(r.startTime).toBe(new Date(2026, 0, 1).getTime());
    expect(r.startHasTime).toBe(false);
    expect(r.startDayKey).toBe("2026-01-01");
    expect(r.endHasTime).toBe(true);
    expect(r.endDayKey).toBe("2026-03-31");
  });

  test("⚠️ 两端都无法解析 → constrained=false（等价于未设置筛选）", () => {
    const r = resolveDateRange({ start: "unparsable-both-ends" });
    expect(r.constrained).toBe(false);
    expect(r.startTime).toBeNull();
    expect(matchDateFilter("apple", r)).toBe(true);
  });

  test("一端可解析即 constrained=true，另一端的日键为空串", () => {
    const r = resolveDateRange({ start: "unparsable-one-end", end: "2025-12-31" });
    expect(r.constrained).toBe(true);
    expect(r.startTime).toBeNull();
    expect(r.startDayKey).toBe("");
    expect(matchDateFilter("2025-06-01", r)).toBe(true);
    expect(matchDateFilter("2026-01-01", r)).toBe(false);
  });

  test("空白边界被 trim 掉，不参与解析", () => {
    const r = resolveDateRange({ start: "  ", end: " 2026-01-01 " });
    expect(r.constrained).toBe(true);
    expect(r.startTime).toBeNull();
    expect(r.endDayKey).toBe("2026-01-01");
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});
