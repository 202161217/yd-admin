/**
 * 数据管道热路径：`stringifyCellValue` 只在该列**真的需要字符串**时才求值。
 *
 * `matchesFilter` 是**逐行**调用的谓词，而 `stringifyCellValue` 只有 `text` 分支用得上。
 * 若在谓词开头无条件求值，则「只启用 number / date 筛选」时每行都白做一次
 * `String()`（对象则是 `JSON.stringify`）—— 1 万行就是 1 万次无用序列化。
 *
 * ⚠️ 用**模块 mock 计数**把它变成可失败的断言（不是注释约定）：
 * 把求值挪回谓词开头，本文件的「0 次」断言立刻变红。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";

const { stringifySpy } = vi.hoisted(() => ({ stringifySpy: vi.fn() }));

vi.mock("../src/composables/table-date-value", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/composables/table-date-value")>();
  return {
    ...actual,
    stringifyCellValue: (value: unknown) => {
      stringifySpy(value);
      return actual.stringifyCellValue(value);
    },
  };
});

import { useTableDataPipeline } from "../src/composables/use-table-data-pipeline";

function makePipeline(
  filters: Record<string, unknown>,
  data: Record<string, unknown>[],
  remote = false,
) {
  return useTableDataPipeline(
    {
      internalData: ref(data),
      remote: ref(remote),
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

describe("数据管道热路径：字符串化只在该用时求值", () => {
  // 正对照：证明 mock 接线正确、计数真的有效（否则「0 次」断言可能是空壳）
  test("正对照 · 文本筛选 50 行 → 恰好 50 次（每行一次）", () => {
    const rows = Array.from({ length: 50 }, (_, i) => ({ name: `a${i}`, n: i }));
    const pipeline = makePipeline({ name: { key: "name", type: "text", value: "a" } }, rows);

    stringifySpy.mockClear();
    expect(pipeline.filteredData.value.length).toBe(50);

    expect(stringifySpy).toHaveBeenCalledTimes(50);
  });

  test("日期筛选 500 行 → 0 次（日期分支不读字符串）", () => {
    const rows = Array.from({ length: 500 }, (_, i) => ({ d: "2026-01-01", n: i }));
    const pipeline = makePipeline(
      { d: { key: "d", type: "date", dateRange: { start: "2026-01-01", end: "2026-12-31" } } },
      rows,
    );

    stringifySpy.mockClear();
    expect(pipeline.filteredData.value.length).toBe(500);

    expect(stringifySpy).not.toHaveBeenCalled();
  });

  test("数值筛选 500 行 → 0 次（数值分支只读 Number 转换）", () => {
    const rows = Array.from({ length: 500 }, (_, i) => ({ n: i }));
    const pipeline = makePipeline({ n: { key: "n", type: "number", min: 0, max: 1000 } }, rows);

    stringifySpy.mockClear();
    expect(pipeline.filteredData.value.length).toBe(500);

    expect(stringifySpy).not.toHaveBeenCalled();
  });

  test("日期 + 数值混合 300 行 → 0 次", () => {
    const rows = Array.from({ length: 300 }, (_, i) => ({ d: "2026-06-01", n: i }));
    const pipeline = makePipeline(
      {
        d: { key: "d", type: "date", dateRange: { start: "2026-01-01" } },
        n: { key: "n", type: "number", min: 0, max: 1000 },
      },
      rows,
    );

    stringifySpy.mockClear();
    expect(pipeline.filteredData.value.length).toBe(300);

    expect(stringifySpy).not.toHaveBeenCalled();
  });

  test("文本 + 数值混合 100 行 → 100 次（只有文本列需要字符串）", () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ name: `a${i}`, n: i }));
    const pipeline = makePipeline(
      {
        name: { key: "name", type: "text", value: "a" },
        n: { key: "n", type: "number", min: 0, max: 1000 },
      },
      rows,
    );

    stringifySpy.mockClear();
    expect(pipeline.filteredData.value.length).toBe(100);

    // 两个筛选列各调一次谓词（共 200 次），但只有文本列那次需要字符串化
    expect(stringifySpy).toHaveBeenCalledTimes(100);
  });

  test("远程模式短路 → 0 次", () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ name: `a${i}` }));
    const pipeline = makePipeline({ name: { key: "name", type: "text", value: "a" } }, rows, true);

    stringifySpy.mockClear();
    void pipeline.filteredData.value;

    expect(stringifySpy).not.toHaveBeenCalled();
  });

  test("自定义 filterMethod 短路 → 0 次（方法最高优先级）", () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ name: `a${i}` }));
    const pipeline = useTableDataPipeline(
      {
        internalData: ref(rows),
        remote: ref(false),
        pagination: ref(false),
        pageSize: 10,
        treeConfig: ref(undefined),
        treeFlatData: ref([]),
        sortedData: ref(rows),
        filterStates: ref({ name: { key: "name", type: "text", value: "a" } }),
        getFilterMethod: () => () => true,
        remoteTotal: ref(0),
      } as never,
      vi.fn() as never,
      vi.fn() as never,
    );

    stringifySpy.mockClear();
    expect(pipeline.filteredData.value.length).toBe(100);

    expect(stringifySpy).not.toHaveBeenCalled();
  });

  test("结果缓存命中 → 二次读取不重复扫描（计数不增长）", () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ name: `a${i}` }));
    const pipeline = makePipeline({ name: { key: "name", type: "text", value: "a" } }, rows);

    stringifySpy.mockClear();
    void pipeline.filteredData.value;
    const before = stringifySpy.mock.calls.length;
    expect(before).toBe(100);

    void pipeline.filteredData.value;
    expect(stringifySpy.mock.calls.length).toBe(before);
  });
});
