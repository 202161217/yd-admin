/**
 * 日期边界「每列只解析一次」的可观测验证。
 *
 * 数据管道**逐行**调用匹配函数，而边界在整轮扫描中恒定不变。
 * 若把边界解析留在匹配函数里，1 万行 × 2 个边界 = 2 万次正则 + 2 万次 `Date` 构造
 * （外加 2 万次 `toLocalDayKey(边界)` 字符串拼接）。
 *
 * ⚠️ 这条约束不能只靠注释与「接口形状」保证 —— 本文件用**模块 mock 计数**把它变成
 * 可失败的断言：把 `resolveDateRange` 换回「在匹配函数里调用」，本用例立刻变红。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";

const { resolveSpy } = vi.hoisted(() => ({ resolveSpy: vi.fn() }));

vi.mock("../src/composables/table-date-value", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/composables/table-date-value")>();
  return {
    ...actual,
    resolveDateRange: (range: Parameters<typeof actual.resolveDateRange>[0]) => {
      resolveSpy(range);
      return actual.resolveDateRange(range);
    },
  };
});

import { useTableDataPipeline } from "../src/composables/use-table-data-pipeline";

function makePipeline(filters: Record<string, unknown>, data: Record<string, unknown>[]) {
  return useTableDataPipeline(
    {
      internalData: ref(data),
      remote: ref(false),
      pagination: ref(false),
      pageSize: 10,
      treeConfig: ref(undefined),
      treeFlatData: ref([]),
      sortedData: ref(data),
      filterStates: ref(filters),
      remoteTotal: ref(0),
    } as never,
    vi.fn() as never,
    vi.fn() as never,
  );
}

function makeRows(count: number) {
  return Array.from({ length: count }, (_, i) => ({ id: i, d: "2026-01-01" }));
}

describe("日期边界解析次数", () => {
  test("⚠️ 500 行也只在扫描前解析一次（不随行数增长）", () => {
    const rows = makeRows(500);
    const pipeline = makePipeline(
      { d: { key: "d", type: "date", dateRange: { start: "2026-01-01", end: "2026-12-31" } } },
      rows,
    );

    resolveSpy.mockClear();
    expect(pipeline.filteredData.value.length).toBe(500);

    expect(resolveSpy).toHaveBeenCalledTimes(1);
  });

  test("两个日期筛选列 → 各解析一次（共 2 次）", () => {
    const rows = makeRows(200);
    const pipeline = makePipeline(
      {
        d: { key: "d", type: "date", dateRange: { start: "2026-01-01" } },
        d2: { key: "d", type: "date", dateRange: { end: "2026-12-31" } },
      },
      rows,
    );

    resolveSpy.mockClear();
    expect(pipeline.filteredData.value.length).toBe(200);

    expect(resolveSpy).toHaveBeenCalledTimes(2);
  });

  test("非日期筛选不触发日期解析", () => {
    const rows = makeRows(50);
    const pipeline = makePipeline({ name: { key: "name", type: "text", value: "x" } }, rows);

    resolveSpy.mockClear();
    void pipeline.filteredData.value;

    expect(resolveSpy).not.toHaveBeenCalled();
  });

  test("无筛选（闸门判为未激活）不触发日期解析", () => {
    const rows = makeRows(50);
    const pipeline = makePipeline({ d: { key: "d", type: "date", dateRange: {} } }, rows);

    resolveSpy.mockClear();
    void pipeline.filteredData.value;

    expect(resolveSpy).not.toHaveBeenCalled();
  });
});
