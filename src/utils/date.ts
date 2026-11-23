/**
 * Date utilities — 组件间共享的日期纯函数集。
 *
 * @remarks 收口「无歧义」的格式化/比较/周数能力；带业务语义的日历编排
 * （网格构建、事件、导航）留在 calendar / use-calendar-* 内。
 */

/** 格式化为 YYYY-MM-DD（补零） */
export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * 解析 `YYYY-MM-DD` 为**本地零点**的 Date；空串或非法值返回 null。
 *
 * ⚠️ 不能直接用 `new Date("2024-01-15")`：按 ECMAScript 规范，纯日期格式
 * （`YYYY-MM-DD`）被解析为 **UTC 零点**，而本库网格、`formatDate`、
 * `isSameDay` 全部用本地方法取值。在 UTC 负偏移时区（如 America/New_York）
 * 会整体退一天 —— 选中日期不高亮、`maxDate` 当天被误禁用（六审 I）。
 *
 * 带时间的字符串（如 `"2024-01-15T10:30:00"`）保持交给 `Date` 原生解析，
 * 其语义本就是调用方指定了具体时刻。
 */
export function parseDate(dateStr: string): Date | null {
  if (!dateStr) return null;

  const dateOnly = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dateStr.trim());
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    const local = new Date(year, month - 1, day);
    // 校验归一化未被进位（如 2024-02-31 → 3 月），非法日期仍返回 null
    return local.getFullYear() === year && local.getMonth() === month - 1 && local.getDate() === day
      ? local
      : null;
  }

  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** 同一自然日比较（忽略时分秒） */
export function isSameDay(d1: Date, d2: Date): boolean {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

/** 是否周末（周六/周日） */
export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

/** ISO 周数（ISO 8601：含 1 月 4 日的那一周为第 1 周） */
export function getWeekNumber(date: Date): number {
  const MS_PER_DAY = 86_400_000;
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / MS_PER_DAY + 1) / 7);
}
