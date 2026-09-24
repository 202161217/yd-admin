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
