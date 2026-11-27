/**
 * table-date-value — 日期筛选值的解析与比较（YdTable 内部工具，**不从 barrel 导出**）
 *
 * ## 为什么需要它
 *
 * 0.4.5 之前，`type: "date"` 的筛选走的是**字符串包含**：
 *
 * ```ts
 * const filterDate = String(filter.value);
 * if (filterDate && !strValue.includes(filterDate)) return false;
 * ```
 *
 * 于是 `2026-1-1` 的单元格匹配不到 `2026-01-01` 的筛选值（字面格式不同即失配），
 * 而筛选值 `"1"` 又会命中所有含 `1` 的日期（假命中）。日期筛选实际只在
 * 「单元格与筛选值字面完全一致」这一种情况下可用。
 *
 * 本模块把日期比较收敛成**单一实现**：
 *
 * 1. 单元格值可以是 `Date` / 毫秒时间戳 / 十位秒级时间戳字符串 /
 *    `YYYY-M-D`（`-` `.` `/` 分隔，可带 `HH:mm[:ss]`）/ 任何 `Date.parse` 认得的串；
 * 2. 边界值**不含**时间部分时按**本地日历日**比较（`2026-01-01` 能命中 `2026-01-01 10:30`）；
 *    含时间部分时按**毫秒时间戳**比较；
 * 3. 无法解析的边界值**忽略该边界**并 DEV 告警一次（缺省即不约束，不静默失配）。
 *
 * ## ⚠️ 时区
 *
 * `YYYY-M-D` 形态一律用 `new Date(y, m - 1, d, ...)` 按**本地时区**构造，
 * **不能**用 `new Date("2026-01-01")` —— 后者按 ISO 规范解析为 **UTC** 零点，
 * 在 UTC-5 这类负时区会落到前一天，导致「筛选某天却匹配不到同一天」。
 * 非该形态的串（如带 `Z` 的完整 ISO 串）交给 `Date.parse`，按**瞬时**语义处理。
 */

import type { FilterState } from "../components/data-display/table/types";

// ============================================================
// 值归一化
// ============================================================

/**
 * 单元格值 → 字符串。与数据管道的 `strValue` 语义一致（对象走 `JSON.stringify`）。
 *
 * ⚠️ `JSON.stringify` 对**循环引用**与 **`BigInt`** 抛 `TypeError`。单元格值来自消费者的
 * `data`（类型 `unknown`），ORM 实体的自引用（`node.parent.children[0] === node`）
 * 是常见形态；本函数又在数据管道的**逐行谓词**里被调用（text 筛选分支），
 * 抛点即表格渲染期 —— 整张表白屏，而不是单个单元格显示异常。
 * 与 `tool-call` / `agent-workflow` / `tool-ui` 的同族辅助保持同一契约：失败时返回
 * 可读兜底文本，绝不抛。
 */
export function stringifyCellValue(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      // oxlint-disable-next-line typescript/no-base-to-string -- 兜底路径：序列化失败时退回 String()
      return String(value);
    }
  }
  // oxlint-disable-next-line typescript/no-base-to-string -- 非对象值一律走 String()，与数据管道原语义一致
  return String(value);
}

// ============================================================
// 解析
// ============================================================

/** `YYYY-M-D`（`-` `.` `/` 分隔），可选 `[T ]HH:mm[:ss]`；**不含时区** */
const LOCAL_DATE_RE =
  /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/;

/** 十位纯数字 → 秒级时间戳 */
const EPOCH_SECONDS_RE = /^\d{10}$/;
/** 十三位纯数字 → 毫秒时间戳 */
const EPOCH_MILLIS_RE = /^\d{13}$/;
/** 八位纯数字 → `YYYYMMDD` 紧凑日期（**按本地时区**，不走 `Date.parse` 的 UTC 语义） */
const COMPACT_DATE_RE = /^(\d{4})(\d{2})(\d{2})$/;

/**
 * 该字符串是否**携带时间部分** —— 决定比较粒度（天 / 毫秒）。
 *
 * 只认 `T` 或空格后的 `HH:mm`，因此 `"2026-01-01"` 为 `false`、
 * `"2026-01-01 10:30"` 与 `"2026-01-01T00:00:00Z"` 为 `true`。
 */
export function hasTimePart(value: string): boolean {
  return /[T ]\d{1,2}:\d{1,2}/.test(value.trim());
}

/**
 * 把任意「日期样值」解析为**本地时区**毫秒时间戳；无法解析返回 `null`。
 *
 * 数字一律按**毫秒**时间戳解释（`Date.getTime()` 语义）；十位/十三位纯数字
 * 字符串按时间戳解释（十位按秒换算）。其余字符串先试 `YYYY-M-D` 本地形态，
 * 再回落 `Date.parse`（瞬时语义）。
 */
export function parseDateLikeToTime(value: unknown): number | null {
  if (value == null) return null;
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isNaN(time) ? null : time;
  }
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;

  const raw = value.trim();
  if (!raw) return null;
  if (EPOCH_SECONDS_RE.test(raw)) return Number(raw) * 1000;
  if (EPOCH_MILLIS_RE.test(raw)) return Number(raw);

  const compact = COMPACT_DATE_RE.exec(raw);
  if (compact) return buildLocalTime(Number(compact[1]), Number(compact[2]), Number(compact[3]));

  const parts = LOCAL_DATE_RE.exec(raw);
  if (parts) {
    const [, y, mo, d, hh, mi, ss] = parts;
    return buildLocalTime(
      Number(y),
      Number(mo),
      Number(d),
      hh === undefined ? 0 : Number(hh),
      mi === undefined ? 0 : Number(mi),
      ss === undefined ? 0 : Number(ss),
    );
  }

  // ⚠️ `Date.parse` 的宽松度超出预期 —— `Date.parse("01")` 会得到 2001-01-01、
  // `Date.parse("2026")` 得到 2026-01-01，把「短数字」静默当成日期。
  // 因此回落前要求串里含**四位年份**，只放行完整 ISO / RFC 2822 这类真日期串。
  if (!/\d{4}/.test(raw)) return null;
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * 按**本地时区**构造毫秒时间戳；年月日时分秒越界或不存在时返回 `null`。
 *
 * ⚠️ `Date` 构造函数会把越界值**静默进位**（`2026-02-30` → 3 月 2 日、
 * `25:00` → 次日 1 点），所以必须**先做范围检查、再回读分量核对**，
 * 否则「不存在的日期」会被当成合法日期参与比较。
 */
function buildLocalTime(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): number | null {
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;
  const date = new Date(year, month - 1, day, hour, minute, second);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date.getTime();
}

/** 本地日历日键 `YYYY-MM-DD`（定宽，可直接按字符串字典序比较） */
export function toLocalDayKey(time: number): string {
  const date = new Date(time);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// ============================================================
// 匹配
// ============================================================

/** 日期筛选区间边界 —— 从 `FilterState` **派生**，避免两处独立声明日后静默漂移 */
export type DateFilterRange = NonNullable<FilterState["dateRange"]>;

/** 已告警过的非法边界值 —— 同一值只提示一次，避免逐行刷屏 */
const warnedBounds = new Set<string>();

function warnUnparsableBound(bound: string): void {
  if (!import.meta.env?.DEV || warnedBounds.has(bound)) return;
  warnedBounds.add(bound);
  console.warn(
    `[YdTable] 日期筛选边界 "${bound}" 无法解析为日期，已忽略该边界。` +
      `支持 Date / 毫秒或十位秒级时间戳 / YYYY-MM-DD[ HH:mm[:ss]]。`,
  );
}

/** 解析边界；无法解析时告警一次并返回 `null`（调用方据此忽略该边界） */
function resolveBound(bound: string | undefined): number | null {
  if (!bound) return null;
  const time = parseDateLikeToTime(bound);
  if (time === null) warnUnparsableBound(bound);
  return time;
}

/**
 * 日期区间是否**真的**构成约束。
 *
 * 供「激活闸门」（`use-table-data-pipeline` 的 `activeFilters`）与
 * `useTableFilter.isColumnFiltered` 共用 —— 三处各写一份判定必然口径漂移
 * （0.4.5 实证：口径不一致会变成「闸门说激活、匹配器不过滤」的空转扫描，
 * 或徽标计数少算）。
 *
 * ⚠️ 必须 `trim()`：纯空白串在真值判断下为真、却被匹配器 `trim` 掉 → 同样错位。
 */
export function hasDateRangeConstraint(range: DateFilterRange | undefined): boolean {
  return !!(range?.start?.trim() || range?.end?.trim());
}

/**
 * **已解析**的日期区间 —— 一次解析、逐行复用。
 *
 * ⚠️ 存在的理由：数据管道**逐行**调用匹配函数，而边界在整轮扫描中恒定不变。
 * 若把边界解析留在匹配函数里，1 万行 × 2 个边界 = 2 万次正则 + 2 万次 `Date` 构造，
 * 外加 2 万次 `toLocalDayKey(边界)` 的字符串拼接。
 * 同文件 `methodByKey` 已有同样的先例（「每个 filter 只解析一次」）。
 *
 * ⚠️ 让 `matchDateFilter` **只接受**已解析对象（而不是可选地接受原始区间），
 * 是为了把「不许在逐行扫描里重新解析」变成**类型层面的约束**，而不是靠注释提醒。
 */
export interface ResolvedDateRange {
  /** 是否真的约束；`false` ⇒ 无可用边界，匹配恒真（连非日期单元格也放行） */
  constrained: boolean;
  startTime: number | null;
  endTime: number | null;
  /** 边界是否含时间部分 —— 决定该端按「毫秒」还是「本地日历日」比较 */
  startHasTime: boolean;
  endHasTime: boolean;
  /** 边界的本地日历日键（仅按天比较时用到；预计算避免逐行重算） */
  startDayKey: string;
  endDayKey: string;
}

/**
 * 解析日期区间 —— **每个筛选列调用一次**，绝不要在逐行扫描里调用（见 `ResolvedDateRange`）。
 *
 * ⚠️ 先定边界、再交给匹配器判单元格：两个边界都无法解析时等价于未设置边界。
 */
export function resolveDateRange(range: DateFilterRange | undefined): ResolvedDateRange {
  const start = range?.start?.trim() || undefined;
  const end = range?.end?.trim() || undefined;
  const startTime = resolveBound(start);
  const endTime = resolveBound(end);
  return {
    constrained: startTime !== null || endTime !== null,
    startTime,
    endTime,
    startHasTime: start ? hasTimePart(start) : false,
    endHasTime: end ? hasTimePart(end) : false,
    startDayKey: startTime === null ? "" : toLocalDayKey(startTime),
    endDayKey: endTime === null ? "" : toLocalDayKey(endTime),
  };
}

/**
 * 日期筛选匹配（**逐行调用**；边界必须已由 `resolveDateRange` 解析好）。
 *
 * - `constrained === false` → 无约束，命中；
 * - 单元格值无法解析为日期 → **不**命中（日期列上的 `"apple"` 不该被某天的筛选命中）；
 * - 边界不含时间部分 → 按本地日历日比较，**含边界日**（`2026-03-31` 命中 `2026-03-31 23:59`）；
 * - 边界含时间部分 → 按毫秒时间戳比较。
 */
export function matchDateFilter(cellValue: unknown, resolved: ResolvedDateRange): boolean {
  if (!resolved.constrained) return true;

  const cellTime = parseDateLikeToTime(cellValue);
  if (cellTime === null) return false;

  // 两端都按天比较时，单元格的日键只算一次（`??=` 惰性）
  let cellDayKey: string | null = null;
  const cellDay = () => (cellDayKey ??= toLocalDayKey(cellTime));

  if (resolved.startTime !== null) {
    if (resolved.startHasTime) {
      if (cellTime < resolved.startTime) return false;
    } else if (cellDay() < resolved.startDayKey) {
      return false;
    }
  }

  if (resolved.endTime !== null) {
    if (resolved.endHasTime) {
      if (cellTime > resolved.endTime) return false;
    } else if (cellDay() > resolved.endDayKey) {
      return false;
    }
  }

  return true;
}
