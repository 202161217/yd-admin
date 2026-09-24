/** 日历事件/待办类型 */
export interface CalendarEvent {
  /** 唯一标识 */
  id?: string | number;
  /** 事件日期 (YYYY-MM-DD) */
  date: string;
  /** 事件标题 */
  title: string;
  /**
   * 事件时间 (HH:mm)
   * @deprecated 优先使用 startTime/endTime
   */
  time?: string;
  /** 开始时间 (HH:mm), 用于时间区间显示 */
  startTime?: string;
  /** 结束时间 (HH:mm), 用于时间区间显示 */
  endTime?: string;
  /** 事件类型 (用于样式区分) */
  type?: "todo" | "event" | "deadline" | "reminder" | (string & {});
  /** 标记颜色 */
  color?: string;
  /** 是否完成 (待办用) */
  completed?: boolean;
  /** 扩展数据 */
  data?: Record<string, unknown>;
}

/** 日历日期项 */
export interface CalendarDay {
  date: Date;
  key: string;
  currentMonth: boolean;
  isSelected: boolean;
  isToday: boolean;
  isDisabled: boolean;
}
