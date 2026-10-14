/**
 * merge-layout 纯函数测试（B3-12：声明式合并的极端输入加固）。
 *
 * `mergeCells` / `mergeFooterItems` 是**公开配置**，跨度来自用户代码：
 * `rowspan: Infinity` 在旧实现里是**死循环**（`dr < Infinity` 永假），
 * `rowspan: 1e9` 是十亿次空转，`rowspan: 2.5` / `-3` 是非法值被静默当成 1/0。
 * 本文件钉死：非法跨度 → DEV 告警 + 归一；超大跨度 → 夹到上限 + 告警；
 * 两个函数必须**同口径**归一（否则「锚点渲染一个跨度、覆盖集按另一个形状展开」）。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import {
  buildMergeSpanMap,
  buildMergedCovered,
  type MergeItem,
} from "../src/components/data-display/table/merge-layout";
import type { Column } from "../src/components/data-display/table/types";

const COLS: Column[] = [
  { key: "a", title: "A" },
  { key: "b", title: "B" },
  { key: "c", title: "C" },
];

/** 抓 DEV 告警（正文里带 `[YdTable]` 前缀） */
function captureWarn() {
  const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
  const ydWarnings = () =>
    spy.mock.calls.map((args) => args.map(String).join(" ")).filter((m) => m.includes("[YdTable]"));
  return { spy, ydWarnings };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("merge-layout — 正常配置（正对照，历史行为不变）", () => {
  test("整数跨度照旧生效：span map 记锚点、covered 集记被覆盖格", () => {
    const items: MergeItem[] = [{ row: 0, col: "a", rowspan: 2, colspan: 2 }];
    const spanMap = buildMergeSpanMap(items);
    expect(spanMap.get("0:a")).toEqual({ rowspan: 2, colspan: 2 });
    const covered = buildMergedCovered(items, COLS);
    // 2×2 覆盖 = (0,a) 是锚点；覆盖 (0,b) / (1,a) / (1,b)
    expect([...covered].sort()).toEqual(["0:b", "1:a", "1:b"]);
  });

  test("跨度为 1 的项不录入（既不是锚点也不覆盖）", () => {
    const items: MergeItem[] = [{ row: 0, col: "a" }];
    expect(buildMergeSpanMap(items).size).toBe(0);
    expect(buildMergedCovered(items, COLS).size).toBe(0);
  });

  test("锚点列不在 columns 里 → 整条配置无效（静默跳过，既有口径）", () => {
    const { spy, ydWarnings } = captureWarn();
    const items: MergeItem[] = [{ row: 0, col: "ghost", colspan: 2 }];
    expect(buildMergeSpanMap(items).size).toBe(1);
    expect(buildMergedCovered(items, COLS).size).toBe(0);
    // 列不存在不是「跨度非法」，不该刷告警
    expect(ydWarnings()).toHaveLength(0);
    expect(spy).toHaveBeenCalledTimes(0);
  });

  test("colspan 跨过列数组末尾 → 只覆盖存在的列（不写 undefined 键）", () => {
    const items: MergeItem[] = [{ row: 0, col: "b", colspan: 5 }];
    const covered = buildMergedCovered(items, COLS);
    expect([...covered].sort()).toEqual(["0:c"]);
  });

  test("列 key 重名 → DEV 告警，锚点解析到最后一个同名列（B3-12）", () => {
    const { ydWarnings } = captureWarn();
    const dupCols: Column[] = [
      { key: "a", title: "A" },
      { key: "a", title: "A2" }, // 重名
      { key: "b", title: "B" },
    ];
    const items: MergeItem[] = [{ row: 0, col: "a", colspan: 2 }];
    const covered = buildMergedCovered(items, dupCols);
    // 锚点落到下标 1 的第二个 a：向右只覆盖 b；
    // 下标 0 的第一个 a 在锚点**左侧**，整个合并区都碰不到它 —— 这就是「挂错列」
    expect([...covered].sort()).toEqual(["0:b"]);
    expect(ydWarnings().join("\n")).toContain("重复列 key");
  });
});

describe("merge-layout — 非法跨度归一（B3-12）", () => {
  test("非整数 rowspan（2.5）→ DEV 告警 + 按 1 处理（视为无合并）", () => {
    const { ydWarnings } = captureWarn();
    const items: MergeItem[] = [{ row: 0, col: "a", rowspan: 2.5, colspan: 2 }];
    const spanMap = buildMergeSpanMap(items);
    expect(spanMap.get("0:a")).toEqual({ rowspan: 1, colspan: 2 });
    expect(buildMergedCovered(items, COLS)).toEqual(new Set(["0:b"]));
    expect(ydWarnings().join("\n")).toContain("rowspan");
  });

  test("负跨度（-3）→ DEV 告警 + 按 1 处理（1×1 不是有效合并 → 不录入）", () => {
    const { ydWarnings } = captureWarn();
    const items: MergeItem[] = [{ row: 0, col: "a", colspan: -3 }];
    expect(buildMergeSpanMap(items).size).toBe(0);
    expect(buildMergedCovered(items, COLS).size).toBe(0);
    expect(ydWarnings().join("\n")).toContain("colspan");
  });

  test("Infinity 跨度 → DEV 告警 + 按 1 处理（旧实现在 covered 展开时死循环）", () => {
    const { ydWarnings } = captureWarn();
    const items: MergeItem[] = [{ row: 0, col: "a", rowspan: Infinity, colspan: 2 }];
    expect(buildMergeSpanMap(items).get("0:a")).toEqual({ rowspan: 1, colspan: 2 });
    expect(buildMergedCovered(items, COLS)).toEqual(new Set(["0:b"]));
    expect(ydWarnings().join("\n")).toContain("rowspan");
  });

  test("NaN 跨度 → DEV 告警 + 按 1 处理（1×1 不是有效合并 → 不录入）", () => {
    const { ydWarnings } = captureWarn();
    const items: MergeItem[] = [{ row: 0, col: "a", colspan: NaN }];
    expect(buildMergeSpanMap(items).size).toBe(0);
    expect(buildMergedCovered(items, COLS).size).toBe(0);
    expect(ydWarnings().join("\n")).toContain("NaN");
  });

  test("不合法锚点行（负数 / 非整数）→ DEV 告警 + 跳过，不再生成永不命中的键", () => {
    const { ydWarnings } = captureWarn();
    const items: MergeItem[] = [
      { row: -1, col: "a", colspan: 2 },
      { row: 1.5, col: "b", colspan: 2 },
    ];
    expect(buildMergeSpanMap(items).size).toBe(0);
    expect(buildMergedCovered(items, COLS).size).toBe(0);
    expect(ydWarnings().join("\n")).toContain("row");
  });
});

describe("merge-layout — 超大跨度夹紧（B3-12）", () => {
  test("rowspan 200000 → 夹到上限 + DEV 告警，covered 大小有界", () => {
    const { ydWarnings } = captureWarn();
    const items: MergeItem[] = [{ row: 0, col: "a", rowspan: 200000 }];
    const span = buildMergeSpanMap(items).get("0:a");
    expect(span?.rowspan).toBeLessThan(200000);
    expect(span?.rowspan).toBe(10000); // MAX_SPAN
    const covered = buildMergedCovered(items, COLS);
    expect(covered.size).toBe(9999); // 上限 − 锚点自身
    expect(ydWarnings().join("\n")).toContain("rowspan");
  });

  test("colspan 超大 → 归一后仍只覆盖存在的列，且不做十亿次空转", () => {
    const items: MergeItem[] = [{ row: 0, col: "a", colspan: 1e9 }];
    const covered = buildMergedCovered(items, COLS);
    expect([...covered].sort()).toEqual(["0:b", "0:c"]);
    const span = buildMergeSpanMap(items).get("0:a");
    expect(span?.colspan).toBe(10000); // MAX_SPAN
  });

  test("两个维度同时超大 → 展开总量有上界（乘积天花板）", () => {
    // 宽表：1200 列，colspan 10000 → 列方向收到 1200，乘积 1.2e7 > 1e6 → 纵向夹紧
    const wide: Column[] = Array.from({ length: 1200 }, (_, i) => ({
      key: `c${i}`,
      title: `C${i}`,
    }));
    const items: MergeItem[] = [{ row: 0, col: "c0", rowspan: 10000, colspan: 10000 }];
    const covered = buildMergedCovered(items, wide);
    // 夹紧后的形状 = rowCap × colCap 的矩形去掉锚点格
    const colCap = 1200;
    const rowCap = Math.floor(1_000_000 / colCap);
    expect(covered.size).toBe(rowCap * colCap - 1);
    expect(covered.size).toBeLessThanOrEqual(1_000_000);
    // span map 的记录值仍是夹到 MAX_SPAN 的原始跨度（不被乘积天花板改写）
    expect(buildMergeSpanMap(items).get("0:c0")).toEqual({ rowspan: 10000, colspan: 10000 });
  });
});

describe("merge-layout — 重名锚点（B3-12）", () => {
  test("同一 (row, col) 两条配置 → DEV 告警；span map 取后者（确定性），覆盖集取并", () => {
    const { ydWarnings } = captureWarn();
    const items: MergeItem[] = [
      { row: 0, col: "a", rowspan: 2 },
      { row: 0, col: "a", rowspan: 3 },
    ];
    const spanMap = buildMergeSpanMap(items);
    expect(spanMap.get("0:a")).toEqual({ rowspan: 3, colspan: 1 });
    const covered = buildMergedCovered(items, COLS);
    expect(covered).toEqual(new Set(["1:a", "2:a"]));
    expect(ydWarnings().join("\n")).toContain("重复");
  });

  test("同一取值只告警一次（不刷屏）", () => {
    const { spy, ydWarnings } = captureWarn();
    const bad: MergeItem[] = [{ row: 0, col: "a", rowspan: 2.25 }];
    buildMergeSpanMap(bad);
    buildMergeSpanMap(bad);
    buildMergedCovered(bad, COLS);
    buildMergedCovered(bad, COLS);
    expect(ydWarnings()).toHaveLength(1);
    expect(spy.mock.calls.filter((a) => String(a[0]).includes("[YdTable]")).length).toBe(1);
  });
});

describe("merge-layout — 两个函数必须同口径归一", () => {
  test("非法/超大跨度在两个函数里归一结果一致（形状相同）", () => {
    captureWarn(); // 静音：本用例故意喂非法值，告警由上面的用例负责断言
    const cases: MergeItem[][] = [
      [{ row: 0, col: "a", rowspan: 2.5, colspan: 3 }],
      [{ row: 0, col: "a", rowspan: -7, colspan: 2 }],
      [{ row: 0, col: "a", rowspan: 500000, colspan: 2 }],
    ];
    for (const items of cases) {
      const span = buildMergeSpanMap(items).get("0:a");
      const covered = buildMergedCovered(items, COLS);
      // covered 的形状必须是「span 描述的矩形（被 columns 裁到存在的列）去掉锚点」
      const c0 = COLS.findIndex((c) => c.key === "a");
      const colCap = Math.min(span?.colspan ?? 1, COLS.length - c0);
      let rowCap = span?.rowspan ?? 1;
      // 与源里的乘积天花板同口径
      if (rowCap * colCap > 1_000_000) rowCap = Math.max(1, Math.floor(1_000_000 / colCap));
      const expected = new Set<string>();
      for (let dr = 0; dr < rowCap; dr++) {
        for (let dc = 0; dc < colCap; dc++) {
          if (dr === 0 && dc === 0) continue;
          const col = COLS[c0 + dc];
          if (col) expected.add(`${dr}:${col.key}`);
        }
      }
      expect([...covered].sort()).toEqual([...expected].sort());
    }
  });
});
