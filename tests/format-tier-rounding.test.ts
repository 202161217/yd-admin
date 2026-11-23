/**
 * `formatTokens` 的**舍入跨档**缺陷（第八批）。
 *
 * 前七批分别覆盖：脏数值算术 → 渲染产物 → 约定边界 → 系统 API →
 * 双形态尺寸 / 计数型 prop → 持久化形状 / 可执行字符串 → 资源生命周期。
 * 这一批盯纯函数里的**刻度语义**：分档阈值判在舍入**之前**。
 *
 * ```ts
 * if (v < 1000000) return `${(v / 1000).toFixed(1)}k`;   // 999950 → "1000.0k"
 * return `${(v / 1000000).toFixed(2)}M`;                 // 1000000 → "1.00M"
 * ```
 *
 * 分档条件是 `v < 1000000`，但输出经过 `toFixed(1)` 会**舍入进位**。
 * 于是 999950~999999 全部印出 `"1000.0k"` —— 一个在 k 档里不存在的刻度，
 * 而它与 `"1.00M"` 描述的是同一个数量。M 档同样没有进位检查，
 * `999999999 → "1000.00M"`。
 *
 * 这类缺陷的特征：**常规值全都正确，只有紧贴阈值的窄区间出错**，
 * 所以既有的常规用例（`999` / `1500` / `1500000`）永远发现不了。
 *
 * 实测（修复前）：
 *
 * | 调用                     | 修复前      | 修复后    |
 * | ------------------------ | ----------- | --------- |
 * | `formatTokens(999949)`   | `999.9k`    | `999.9k`  |
 * | `formatTokens(999950)`   | `1000.0k`   | `1.00M`   |
 * | `formatTokens(999999)`   | `1000.0k`   | `1.00M`   |
 * | `formatTokens(999999999)`| `1000.00M`  | `1.00G`   |
 *
 * ## 为什么 `formatDuration` 的同类现象**不改**
 *
 * `formatDuration(59999)` 同样会印出 `"60.0s"`（而非 `"1m 0s"`），刻度上一样不成立。
 * 但它被 `tests/format-duration.test.ts:16` 明确锁定，理由写在那个文件的头注里：
 * 收敛前的四个组件各有内联实现，本函数的契约是**与旧实现逐字符兼容**。
 * 改掉会变更已上线组件的显示，属破坏性变更而非缺陷修复 —— 因此在源码里加了
 * 注释说明该行为是有意保留的，并在此处用测试把它钉住，避免后人当 bug「顺手修掉」。
 */
import { describe, test, expect } from "vite-plus/test";
import { formatDuration, formatTokens } from "../src/utils/format-duration";

describe("formatTokens — 舍入不得跨过分档阈值", () => {
  test("紧贴 1000k 下沿：999950~999999 必须归到 M 档", () => {
    for (const n of [999950, 999960, 999999]) {
      expect(formatTokens(n), `formatTokens(${n})`).toBe("1.00M tok");
    }
  });

  test("1000k 下沿两侧语义一致（同一数量只有一种写法）", () => {
    // 修复前 999950 → "1000.0k" 而 1000000 → "1.00M"，同值两写法
    expect(formatTokens(999950)).toBe(formatTokens(1000000));
  });

  test("紧贴 1000M 下沿：必须归到 G 档而不是印出 1000.00M", () => {
    expect(formatTokens(999999999)).toBe("1.00G tok");
    expect(formatTokens(1000000000)).toBe("1.00G tok");
  });

  test("未跨档的相邻值不受影响", () => {
    expect(formatTokens(999949)).toBe("999.9k tok");
    expect(formatTokens(999900)).toBe("999.9k tok");
    expect(formatTokens(999499999)).toBe("999.50M tok");
  });

  test("正对照：常规值不变", () => {
    expect(formatTokens(0)).toBe("0 tok");
    expect(formatTokens(999)).toBe("999 tok");
    expect(formatTokens(1000)).toBe("1.0k tok");
    expect(formatTokens(1500)).toBe("1.5k tok");
    expect(formatTokens(1000000)).toBe("1.00M tok");
    expect(formatTokens(1500)).toBe("1.5k tok");
    expect(formatTokens(1500000000)).toBe("1.50G tok");
  });

  test("自定义单位透传（agent-workflow 用 'tokens'）", () => {
    expect(formatTokens(1500, "tokens")).toBe("1.5k tokens");
    expect(formatTokens(999950, "tokens")).toBe("1.00M tokens");
  });

  test("脏值仍按 0 处理（既有归一不被破坏）", () => {
    expect(formatTokens(Number.NaN)).toBe("0 tok");
    expect(formatTokens(Number.NEGATIVE_INFINITY)).toBe("0 tok");
    expect(formatTokens(-5)).toBe("0 tok");
  });
});

describe("formatDuration — 既有分档契约（含一处有意保留的刻度瑕疵）", () => {
  test("常规分档不变", () => {
    expect(formatDuration(0)).toBe("0ms");
    expect(formatDuration(999)).toBe("999ms");
    expect(formatDuration(1000)).toBe("1.0s");
    expect(formatDuration(59949)).toBe("59.9s");
    expect(formatDuration(60000)).toBe("1m 0s");
    expect(formatDuration(125000)).toBe("2m 5s");
  });

  test("⚠️ 59999 印出 60.0s 是**兼容性契约**，不是待修 bug", () => {
    // tests/format-duration.test.ts:16 已锁定；四个组件的旧内联实现就输出这个值。
    // 若将来决定修正为 "1m 0s"，必须同步改那处断言与 CHANGELOG 的破坏性变更说明。
    expect(formatDuration(59999)).toBe("60.0s");
    expect(formatDuration(60000)).toBe("1m 0s");
  });

  test("minutes:false 时秒档无上限（reasoning / tool-call 行为）", () => {
    expect(formatDuration(90000, { minutes: false })).toBe("90.0s");
    expect(formatDuration(999, { minutes: false })).toBe("999ms");
  });

  test("脏值按 0 处理", () => {
    expect(formatDuration(Number.NaN)).toBe("0ms");
    expect(formatDuration(Number.POSITIVE_INFINITY)).toBe("0ms");
    expect(formatDuration(-100)).toBe("0ms");
  });
});
