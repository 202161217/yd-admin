/**
 * table-column-auto-width — 列宽 `auto`（内容自适应）的**宽度分配**（纯函数）。
 *
 * ## 语义（对齐 vxe 4.22.3 的 `width: "auto"`）
 *
 * 1. 每个 `auto` 列的宽度先取其**内容固有宽**（由 DOM 实测，见 `use-table-auto-width.ts`）；
 * 2. 若所有 `auto` 列的固有宽之和**小于**可分配宽度，则把**剩余空间均分**给它们
 *    （vxe 的「实测 + 均值分配」）—— 这一步同时让整行**撑满容器**；
 * 3. 若固有宽之和**不小于**可分配宽度，则保持固有宽（列被内容撑开，表格横向滚动）；
 * 4. `minWidth` / `maxWidth`（**可解析为像素时**）分别是下界与上界。
 *
 * ## 为什么必须单独成文件、且是纯函数
 *
 * 「均分」这一步有真实的边界：`maxWidth` 把某列封顶后，**剩下的余量必须继续分给
 * 还没封顶的列**（否则整行会短于容器，右端留白）。这是一段「水位填充」循环，
 * 只靠布局引擎测不出来（jsdom 更没有布局引擎）—— 必须能独立断言。
 *
 * ## 与 `minWidth` / `maxWidth` 的关系
 *
 * 只接受**能解析成像素**的上下限（`parseOptionalColumnWidthToPx`）。
 * `%` / `rem` / `calc()` 表达不出像素边界时**不钳制** —— 这与 `maxWidth` 在
 * 拖拽调宽里的既有处理一致（见 `table-column-width.ts`）。
 */

import type { Column } from "../components/data-display/table/types.js";

/**
 * 判据「列宽是否声明为 `auto`」的**单一实现**在 `table-column-width.ts`
 * —— `parseColumnWidthToPx` 也要用它来豁免告警，两份实现会各自漂移。
 * 这里只做再导出，保持公共引用路径（`table-column-auto-width`）不变。
 */
export { isAutoColumnWidth } from "./table-column-width.js";

/** 单个 `auto` 列的实测结果与上下限 */
export interface AutoWidthEntry {
  key: string;
  /** 内容固有宽（px，含 padding / border），由 DOM 实测 */
  measured: number;
  /** 可解析为像素的最小宽度（`minWidth`）；不可解析 / 未声明 → `undefined` */
  min?: number;
  /** 可解析为像素的最大宽度（`maxWidth`）；不可解析 / 未声明 → `undefined` */
  max?: number;
}

export interface DistributeAutoWidthsOptions {
  /** 参与分配的 `auto` 列（顺序即列序） */
  entries: readonly AutoWidthEntry[];
  /**
   * 可分配给这些列的像素宽 = 容器可视宽 − 非 `auto` 列宽 − 行首特殊列宽。
   *
   * `<= 0` 表示「算不出可用宽」（容器尚未就绪 / 非 auto 列已吃满）→ 不做均分，
   * 直接按固有宽返回。
   */
  available: number;
}

/** 均分时判定「还有余量」的容差（亚像素抖动会让循环空转） */
const EPSILON = 0.01;

/** 输出宽度的精度：两位小数足够，且让行内样式保持短小稳定 */
function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * 把 `auto` 列的实测固有宽分配为最终像素宽。
 *
 * @returns 键 = 列 key；**不可测（`measured <= 0` / 非有限）的列不会出现在结果里** ——
 *   调用方据此回落到列自身的 `width`（即 CSS 的 `auto`），而不是强行写一个 0 宽。
 */
export function distributeAutoWidths(options: DistributeAutoWidthsOptions): Map<string, number> {
  const { entries, available } = options;
  const result = new Map<string, number>();
  if (entries.length === 0) return result;

  /** 已钳制到 `[min, max]` 的基准宽；`null` = 该列不可测，整体跳过 */
  const base: Array<number | null> = [];
  const mins: number[] = [];
  const maxs: number[] = [];

  for (const entry of entries) {
    const min = entry.min ?? 0;
    const max = entry.max ?? Number.POSITIVE_INFINITY;
    mins.push(min);
    maxs.push(max);
    if (!Number.isFinite(entry.measured) || entry.measured <= 0) {
      base.push(null);
      continue;
    }
    // ⚠️ 先钳下界再钳上界：`min > max` 的声明（用户写错）以 `max` 为准，
    //    否则会出现「结果小于自己声明的上限」这种自相矛盾的值。
    base.push(Math.min(Math.max(entry.measured, min), max));
  }

  const measurable = base.filter((v): v is number => v !== null);
  let sum = measurable.reduce((acc, v) => acc + v, 0);

  // 可分配宽度未知（容器未就绪）或内容已吃满 → 只做实测，不均分
  if (available > 0 && sum < available) {
    let remaining = available - sum;
    // 水位填充：每轮在「尚未触顶」的列之间均分，触顶的列退出下一轮。
    let pool = base.map((v, i) => (v === null ? -1 : i)).filter((i) => i >= 0);
    while (remaining > EPSILON && pool.length > 0) {
      const share = remaining / pool.length;
      const nextPool: number[] = [];
      let distributed = 0;
      for (const i of pool) {
        const current = base[i]!;
        const room = maxs[i]! - current;
        const add = Math.min(share, room);
        if (add > 0) {
          base[i] = current + add;
          distributed += add;
        }
        if (maxs[i]! - base[i]! > EPSILON) nextPool.push(i);
      }
      // 一轮下来一点都没分出去（全部触顶 / 上限为 0）→ 退出，避免死循环
      if (distributed <= EPSILON) break;
      remaining -= distributed;
      pool = nextPool;
    }
    sum = base.reduce<number>((acc, v) => (v === null ? acc : acc + v), 0);
  }

  for (let i = 0; i < entries.length; i++) {
    const value = base[i];
    if (value == null) continue;
    result.set(entries[i]!.key, round2(value));
  }
  return result;
}

/**
 * 从列定义里取出 `auto` 列的「可解析上下限」。
 *
 * 只认能解析成像素的值；`%` / `auto` / `rem` / `calc()` → `undefined`（不钳制）。
 */
export function autoWidthClamps(
  col: Column,
  parsePx: (width: string | number | undefined) => number | undefined,
): { min?: number; max?: number } {
  const min = parsePx(col.minWidth);
  const max = parsePx(col.maxWidth);
  return {
    ...(min === undefined ? {} : { min }),
    ...(max === undefined ? {} : { max }),
  };
}
