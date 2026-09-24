/**
 * useCalendarGrid - 日历网格计算 Composable
 *
 * 从 YdCalendar 组件提取日历网格计算逻辑，
 * 可复用于 date-picker.vue 等需要日历面板计算的组件。
 */
import { computed } from "vue";
import type { ComputedRef, Ref } from "vue";

/** 日历日期项 */
export interface CalendarDay {
  date: Date;
  key: string;
  currentMonth: boolean;
  isSelected: boolean;
  isToday: boolean;
  isDisabled: boolean;
}

export interface UseCalendarGridOptions {
  /** 当前显示的年 */
  currentYear: Ref<number>;
  /** 当前显示的月 (0-based) */
  currentMonth: Ref<number>;
  /** 选中的日期 (null 表示未选中) */
  selectedDate: Ref<Date | null>;
  /** 最小可选日期 (空字符串表示不限制) */
  minDate: Ref<string>;
  /** 最大可选日期 (空字符串表示不限制) */
  maxDate: Ref<string>;
}

export interface UseCalendarGridReturn {
  /** 年份列表 (当前年 ±6 年，共 11 个) */
  yearList: ComputedRef<number[]>;
  /** 日历天数数组 (42 天，6 行 7 列) */
  calendarDays: ComputedRef<CalendarDay[]>;
}

/**
 * 日历网格计算
 *
 * 根据当前年份/月份和选择状态，计算 6 行 x 7 列的日历网格，
 * 包含前月/当月/下月日期以及选中/今天/禁用状态。
 */
export function useCalendarGrid(options: UseCalendarGridOptions): UseCalendarGridReturn {
  const { currentYear, currentMonth, selectedDate, minDate, maxDate } = options;

  /** 年份列表 */
  const yearList = computed(() => {
    const years: number[] = [];
    for (let y = currentYear.value - 6; y <= currentYear.value + 5; y++) {
      years.push(y);
    }
    return years;
  });

  // 仅当 minDate/maxDate 变化时解析一次，避免网格内每个日期重复 new Date
  const minDateObj = computed(() => (minDate.value ? new Date(minDate.value) : null));
  const maxDateObj = computed(() => (maxDate.value ? new Date(maxDate.value) : null));

  /** 创建日历日期项 */
  function createDay(date: Date, isCurrentMonth: boolean, todayTimestamp: number): CalendarDay {
    const isSelected = selectedDate.value ? date.getTime() === selectedDate.value.getTime() : false;

    const isToday = date.getTime() === todayTimestamp;

    // 检查是否禁用
    let isDisabled = false;
    if (minDateObj.value && date < minDateObj.value) isDisabled = true;
    if (maxDateObj.value && date > maxDateObj.value) isDisabled = true;

    return {
      date,
      key: `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`,
      currentMonth: isCurrentMonth,
      isSelected,
      isToday,
      isDisabled,
    };
  }

  /** 日历天数网格 */
  const calendarDays = computed((): CalendarDay[] => {
    const days: CalendarDay[] = [];
    const year = currentYear.value;
    const month = currentMonth.value;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayTimestamp = today.getTime();

    // 当月第一天
    const firstDay = new Date(year, month, 1);
    const startDay = firstDay.getDay();

    // 当月天数 / 上月天数
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    // 上月填充
    for (let i = startDay - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, daysInPrevMonth - i);
      days.push(createDay(d, false, todayTimestamp));
    }

    // 当月天数
    for (let i = 1; i <= daysInMonth; i++) {
      const d = new Date(year, month, i);
      days.push(createDay(d, true, todayTimestamp));
    }

    // 下月填充 (凑满 6 行)
    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(year, month + 1, i);
      days.push(createDay(d, false, todayTimestamp));
    }

    return days;
  });

  return {
    yearList,
    calendarDays,
  };
}
