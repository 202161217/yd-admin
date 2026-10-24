/**
 * Date/Time Types / 日期时间类型
 */

/** 日期格式 */
export type DateFormat = "date" | "datetime" | "time" | "week" | "month" | "quarter" | "year";

/** 日期范围 */
export type DateRange = [Date, Date] | [string, string];

/** 快捷日期选项 */
export interface DateShortcut {
  /** 文本 */
  text: string;
  /** 值 */
  value: Date | DateRange | (() => Date | DateRange);
}

/**
 * 日历日期项（useCalendarGrid 的单元格）
 *
 * @remarks date-picker 与 calendar 共用；T2.2 前两处各有一份同形声明，
 * 且经两条 `export *` 链到达根 barrel 时存在同名静默冲突风险（见 base/index.ts 注释）。
 */
export interface CalendarDay {
  /** 单元格日期（当日零点） */
  date: Date;
  /** 稳定键（补零 YYYY-MM-DD） */
  key: string;
  /** 是否属于当前显示月份 */
  currentMonth: boolean;
  /** 是否选中 */
  isSelected: boolean;
  /** 是否今天 */
  isToday: boolean;
  /** 是否禁用（min/max 约束） */
  isDisabled: boolean;
}
