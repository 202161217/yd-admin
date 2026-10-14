/**
 * 声明式合并的**共享布局计算**（A29 表体 `mergeCells` / A30 表尾 `mergeFooterItems`）。
 *
 * 为什么要抽成一份：表体与表尾的合并是**同一套算法**（锚点 + 跨度 → 锚点渲染跨度、
 * 被覆盖格不出现在 DOM）。此前表体的实现内联在 `table-body.vue` 里，表尾若照抄一份，
 * 「斜对角被覆盖格」这类细节就会有两份实现 —— 而这一处恰好踩过坑：
 * `spanMethod` 那条「同列回扫 / 同行回扫」的启发式**抓不到斜对角**（2×2 合并里
 * 既不在锚点行、也不在锚点列的那一格），所以必须**一次性展开成显式集合**。
 * 两份实现 = 其中一份迟早漏掉这条。
 *
 * ⚠️ 行下标口径**由调用方定义**，本模块只按 `${row}:${col}` 做键：
 *   - `mergeCells` 的 `row` = **当前渲染数据**（排序 / 筛选 / 分页后）的行下标；
 *   - `mergeFooterItems` 的 `row` = `footerData` 数组的行下标。
 */

import type { Column } from "./types.js";

/** 一个合并区的跨度 */
export interface MergeSpan {
  rowspan: number;
  colspan: number;
}

/**
 * 合并项的**最小结构** —— `MergeCell`（表体）与 `MergeFooterItem`（表尾）都满足它。
 *
 * 刻意不直接复用 `MergeCell`：两者的 `row` 口径不同（数据行 vs 表尾行），
 * 公开类型各自写清语义比省一个接口更重要；本接口只用于**内部**算法签名。
 */
export interface MergeItem {
  /** 合并区左上角所在行下标（口径由调用方定义） */
  row: number;
  /** 合并区左上角所在列的 `Column.key` */
  col: string;
  /** 纵向跨行数（默认 1，即不跨行） */
  rowspan?: number;
  /** 横向跨列数（默认 1，即不跨列） */
  colspan?: number;
}

/** 未命中的跨度：不合并。共享常量避免每次查找都新建对象。 */
export const NO_MERGE: Readonly<MergeSpan> = { rowspan: 1, colspan: 1 };

/**
 * 合并项是否**真的有合并意义**。
 *
 * ⚠️ 跨度为 1 的项要忽略，否则会污染查找表 —— 更危险的是 `buildMergedCovered`：
 * 1×1 的项本身不覆盖任何格子，但把它当成合并项写进配置的人往往**以为**它生效了。
 * 这里统一判据，两处（查找表 / 覆盖集）必须用同一个函数，否则会出现
 * 「锚点认了、覆盖集没认」这种半生效状态。
 */
function isEffectiveMerge(item: MergeItem): boolean {
  return (item.rowspan ?? 1) > 1 || (item.colspan ?? 1) > 1;
}

/**
 * 锚点查找表：`${row}:${col}` → 跨度。仅收录**有效合并**（跨度 > 1）。
 *
 * `row` 用 `String(row)` 拼接而非模板字面量：`row` 来自公开配置（可能是任意数值），
 * 统一字符串化可避免 `1` 与 `"1"` 生成不同键。
 */
export function buildMergeSpanMap(list: MergeItem[] | undefined): Map<string, MergeSpan> {
  const map = new Map<string, MergeSpan>();
  for (const item of list ?? []) {
    if (!isEffectiveMerge(item)) continue;
    map.set(`${String(item.row)}:${item.col}`, {
      rowspan: item.rowspan ?? 1,
      colspan: item.colspan ?? 1,
    });
  }
  return map;
}

/**
 * 被合并覆盖的单元格集合（`${row}:${col}`）→ `isCellHidden` 的 O(1) 判定。
 *
 * ⚠️ 必须**一次性展开成集合**：`spanMethod` 那条「同列回扫 / 同行回扫」的启发式抓不到
 * **斜对角**被覆盖的格子（2×2 合并里既不在锚点行也不在锚点列的那一格）。
 * 声明式合并没有「回扫」这一步，全靠这个集合。
 *
 * ⚠️ 抽成显式标注的纯函数（而不是内联在组件里）：嵌套循环里用 `columns[c]` 索引会让
 * SFC 类型推断成环（TS7022）。
 *
 * `colspan` 的展开按**列数组里的相邻位置**推进（不是「下一个可见列」）：
 * 因此跨到数组末尾之外的部分会被丢弃（`columns[c0 + dc]?.key` 为 `undefined` 时跳过），
 * 而不是抛错或把 `undefined` 写进集合。
 */
export function buildMergedCovered(list: MergeItem[] | undefined, columns: Column[]): Set<string> {
  const set = new Set<string>();
  if (!list || list.length === 0) return set;
  const colIndexByKey = new Map<string, number>();
  columns.forEach((col, i) => colIndexByKey.set(col.key, i));
  for (const item of list) {
    if (!isEffectiveMerge(item)) continue;
    const rowspan = item.rowspan ?? 1;
    const colspan = item.colspan ?? 1;
    const c0 = colIndexByKey.get(item.col);
    // 锚点列不在 `columns` 里 → 整条配置无效，静默跳过（与「列不存在」的既有口径一致）
    if (c0 === undefined) continue;
    for (let dr = 0; dr < rowspan; dr++) {
      for (let dc = 0; dc < colspan; dc++) {
        if (dr === 0 && dc === 0) continue; // 锚点自身不隐藏
        const key = columns[c0 + dc]?.key;
        if (key !== undefined) set.add(`${String(item.row + dr)}:${key}`);
      }
    }
  }
  return set;
}
