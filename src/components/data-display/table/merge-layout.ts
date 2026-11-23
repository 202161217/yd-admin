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
 * 跨度上限。
 *
 * 声明式合并的跨度是**公开配置**：`rowspan: 1e9` 会让覆盖集展开十亿格，
 * `rowspan: Infinity` 更是**死循环**（`dr < Infinity` 永假）。夹到上限 +
 * DEV 告警：宁可合并区比配置的小（看得见），也不能把表格卡死。
 */
const MAX_SPAN = 10000;

/**
 * 覆盖格展开上限（`rowspan × colspan` 的乘积天花板）。
 *
 * 单维上限挡不住「两个方向同时极端」：10000 × 5000 = 五千万次 `Set.add`。
 */
const MAX_COVERED_CELLS = 1_000_000;

/** DEV 告警去重表：同一取值只报一次（避免长配置刷屏） */
const warnedValues = new Set<string>();

function warnOnce(key: string, message: string): void {
  if (!import.meta.env?.DEV || warnedValues.has(key)) return;
  warnedValues.add(key);
  console.warn(message);
}

/** 把配置值转成 number；空串 / null / undefined / 非数值 → NaN */
function toNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return NaN;
}

/**
 * 归一跨度：非正整数 → `1`（HTML 对非法 `rowspan` / `colspan` 的兜底也是 1），
 * 超大 → {@link MAX_SPAN}。两种情况都 DEV 告警一次。
 *
 * ⚠️ `buildMergeSpanMap` 与 `buildMergedCovered` **必须**走同一个归一函数：
 * 否则会出现「锚点渲染一个跨度、覆盖集按另一个形状展开」的半生效状态。
 */
function normalizeSpan(value: number | undefined, field: "rowspan" | "colspan"): number {
  const raw = value === undefined ? 1 : toNumber(value);
  if (!Number.isInteger(raw) || raw < 1) {
    warnOnce(
      `${field}:${String(value)}`,
      `[YdTable] 声明式合并的 ${field} = ${String(value)} 不是正整数，已按 1 处理（该项不产生合并）。`,
    );
    return 1;
  }
  if (raw > MAX_SPAN) {
    warnOnce(
      `${field}:${String(value)}`,
      `[YdTable] 声明式合并的 ${field} = ${String(value)} 超过上限 ${MAX_SPAN}，已按 ${MAX_SPAN} 处理。`,
    );
    return MAX_SPAN;
  }
  return raw;
}

/** 归一锚点行：非负整数才有效（否则该键永远不会被真实行下标命中） */
function normalizeRow(row: number): number | null {
  const n = toNumber(row);
  if (!Number.isInteger(n) || n < 0) {
    warnOnce(
      `row:${String(row)}`,
      `[YdTable] 声明式合并的锚点行 row = ${String(row)} 不是非负整数，已跳过该配置。`,
    );
    return null;
  }
  return n;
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
    const row = normalizeRow(item.row);
    if (row === null) continue;
    const rowspan = normalizeSpan(item.rowspan, "rowspan");
    const colspan = normalizeSpan(item.colspan, "colspan");
    if (rowspan <= 1 && colspan <= 1) continue;
    const key = `${String(row)}:${item.col}`;
    if (map.has(key)) {
      warnOnce(
        `dup:${key}`,
        `[YdTable] 声明式合并出现重复锚点（row: ${String(row)}，col: "${item.col}"），` +
          `后一条配置会覆盖前一条的跨度；两条的作用区也会叠加进「被覆盖格」集合。`,
      );
    }
    map.set(key, { rowspan, colspan });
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
  columns.forEach((col, i) => {
    // ⚠️ 列 key 重名时后者覆盖：锚点 `col` 会解析到**最后一个**同名列，
    //    合并区因此挂到并非用户所想的那一列上（且不报错）。DEV 告警一次。
    if (colIndexByKey.has(col.key)) {
      warnOnce(
        `dupcol:${col.key}`,
        `[YdTable] 存在重复列 key "${col.key}"，声明式合并的锚点会解析到最后一个同名列，` +
          `合并区可能挂错列。请保证 Column.key 唯一。`,
      );
    }
    colIndexByKey.set(col.key, i);
  });
  for (const item of list) {
    const row = normalizeRow(item.row);
    if (row === null) continue;
    const rowspan = normalizeSpan(item.rowspan, "rowspan");
    const colspan = normalizeSpan(item.colspan, "colspan");
    if (rowspan <= 1 && colspan <= 1) continue;
    const c0 = colIndexByKey.get(item.col);
    // 锚点列不在 `columns` 里 → 整条配置无效，静默跳过（与「列不存在」的既有口径一致）
    if (c0 === undefined) continue;
    // 列方向最多只能覆盖到列数组末尾：先把上界收紧，省掉对不存在列的整轮空转
    const colCap = Math.min(colspan, columns.length - c0);
    // 乘积天花板：两个方向同时极端时，把展开总量压在上限内
    let rowCap = rowspan;
    if (rowspan * colCap > MAX_COVERED_CELLS) {
      rowCap = Math.max(1, Math.floor(MAX_COVERED_CELLS / colCap));
      warnOnce(
        `product:${rowspan}x${colspan}`,
        `[YdTable] 声明式合并的作用区（rowspan ${rowspan} × colspan ${colspan}）超过 ` +
          `${MAX_COVERED_CELLS} 格，纵向下限已夹紧到 ${rowCap} 行。`,
      );
    }
    for (let dr = 0; dr < rowCap; dr++) {
      for (let dc = 0; dc < colCap; dc++) {
        if (dr === 0 && dc === 0) continue; // 锚点自身不隐藏
        const key = columns[c0 + dc]?.key;
        if (key !== undefined) set.add(`${String(row + dr)}:${key}`);
      }
    }
  }
  return set;
}
