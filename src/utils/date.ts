/**
 * Date utilities — 组件间共享的最小日期纯函数集。
 *
 * @remarks 只收口「无歧义」的格式化/比较；带业务语义的日历能力
 * （周数、周末、周起始）留在 calendar 组件内，不在此处堆放。
 */

/** 格式化为 YYYY-MM-DD（补零） */
export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** 解析日期字符串；空串或非法值返回 null */
export function parseDate(dateStr: string): Date | null {
  if (!dateStr) return null;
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
