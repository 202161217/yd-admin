/**
 * useCalendarGrid - 日历网格计算 Composable（T2.2 合并版）
 *
 * 合并背景：此前 date-picker 用本文件的 42 格实现，calendar 用
 * `components/base/calendar/use-calendar-grid.ts` 的另一份同源实现（含整周视图），
 * 两份核心算法逐行等价但各自演化。D2 决策（见 docs/reviews/OPTIMIZATION_PLAN_2026-10-24.md）：
 * 以本文件为唯一实现收口。相对两份旧实现的变化：
 * - min/max 日期解析提升为 computed（旧 calendar 版在 isDateDisabled 内逐日重新 parse）；
 * - day.key 统一为补零 YYYY-MM-DD（旧 composables 版为非补零；date-picker 对 key
 *   仅作模板 :key 使用，无程序化依赖，已核）；
 * - calendar 版的 calendarWeeks / allVisibleDays / fullPage 并入本实现；
 * - minDate / maxDate 变为可选。
 */
import { computed } from "vue";
import type { ComputedRef, Ref } from "vue";
import { formatDate, isSameDay, parseDate } from "../utils/date";

/** 日历日期项（规范定义于 src/types/date.ts；此处再导出保持 composables barrel 路径不变） */
export type { CalendarDay } from "../types/date";
import type { CalendarDay } from "../types/date";

const TOTAL_DAYS = 42;
const WEEKS_PER_MONTH = 6;
const DAYS_PER_WEEK = 7;

export interface UseCalendarGridOptions {
  /** 当前显示的年 */
  currentYear: Ref<number>;
  /** 当前显示的月 (0-based) */
  currentMonth: Ref<number>;
  /** 选中的日期 (null 表示未选中) */
  selectedDate: Ref<Date | null>;
  /** 最小可选日期（空字符串/undefined 表示不限制） */
  minDate?: Ref<string>;
  /** 最大可选日期（空字符串/undefined 表示不限制） */
  maxDate?: Ref<string>;
  /** 大日历（整页）模式：calendarDays 返回空数组，网格由 calendarWeeks 提供 */
  fullPage?: Ref<boolean>;
}

export interface UseCalendarGridReturn {
  /** 年份列表 (当前年 -6 年 ~ +5 年，共 12 个) */
  yearList: ComputedRef<number[]>;
  /** 小日历：42 天网格 (6 行 7 列)；fullPage 时为空数组 */
  calendarDays: ComputedRef<CalendarDay[]>;
  /** 大日历：6 周网格 (CalendarDay[][]) */
  calendarWeeks: ComputedRef<CalendarDay[][]>;
  /** 当前可见天数（fullPage 时为整周拍平，否则为 42 格）——键盘导航用 */
  allVisibleDays: ComputedRef<CalendarDay[]>;
}

export function useCalendarGrid(options: UseCalendarGridOptions): UseCalendarGridReturn {
  const { currentYear, currentMonth, selectedDate, minDate, maxDate, fullPage } = options;

  /** 年份列表 */
  const yearList = computed(() => {
    const years: number[] = [];
    for (let y = currentYear.value - 6; y <= currentYear.value + 5; y++) {
      years.push(y);
    }
    return years;
  });

  // 仅当 minDate/maxDate 变化时解析一次，避免网格内每个日期重复 new Date
  const minDateObj = computed(() => (minDate?.value ? parseDate(minDate.value) : null));
  const maxDateObj = computed(() => (maxDate?.value ? parseDate(maxDate.value) : null));

  /** 创建日历日期项 */
  function createDay(date: Date, isCurrentMonth: boolean, today: Date): CalendarDay {
    return {
      date,
      key: formatDate(date),
      currentMonth: isCurrentMonth,
      isSelected: selectedDate.value ? isSameDay(selectedDate.value, date) : false,
      isToday: isSameDay(date, today),
      isDisabled:
        (minDateObj.value ? date < minDateObj.value : false) ||
        (maxDateObj.value ? date > maxDateObj.value : false),
    };
  }

  /** 网格公共头部数学（当月首日星期、当月/上月天数） */
  function gridBounds(year: number, month: number) {
    const firstDay = new Date(year, month, 1);
    return {
      startDay: firstDay.getDay(),
      daysInMonth: new Date(year, month + 1, 0).getDate(),
      daysInPrevMonth: new Date(year, month, 0).getDate(),
    };
  }

  /** 日历天数网格：42 天（6 行 7 列） */
  const calendarDays = computed((): CalendarDay[] => {
    if (fullPage?.value) return [];

    const year = currentYear.value;
    const month = currentMonth.value;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const { startDay, daysInMonth, daysInPrevMonth } = gridBounds(year, month);

    const days: CalendarDay[] = [];

    // 上月填充
    for (let i = startDay - 1; i >= 0; i--) {
      days.push(createDay(new Date(year, month - 1, daysInPrevMonth - i), false, today));
    }

    // 当月天数
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(createDay(new Date(year, month, i), true, today));
    }

    // 下月填充 (凑满 6 行)
    const remaining = TOTAL_DAYS - days.length;
    for (let i = 1; i <= remaining; i++) {
      days.push(createDay(new Date(year, month + 1, i), false, today));
    }

    return days;
  });

  /** 大日历：6 周网格（按周行组织，内容与 42 格一致） */
  const calendarWeeks = computed((): CalendarDay[][] => {
    const year = currentYear.value;
    const month = currentMonth.value;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const { startDay: startDayOfWeek, daysInMonth, daysInPrevMonth } = gridBounds(year, month);

    const weeks: CalendarDay[][] = [];
    let dayCounter = 1;
    let nextMonthDay = 1;

    for (let weekIndex = 0; weekIndex < WEEKS_PER_MONTH; weekIndex++) {
      const week: CalendarDay[] = [];

      for (let dayOfWeek = 0; dayOfWeek < DAYS_PER_WEEK; dayOfWeek++) {
        let date: Date;
        let isCurrentMonth: boolean;

        if (weekIndex === 0 && dayOfWeek < startDayOfWeek) {
          const prevMonthDay = daysInPrevMonth - (startDayOfWeek - dayOfWeek - 1);
          date = new Date(year, month - 1, prevMonthDay);
          isCurrentMonth = false;
        } else if (dayCounter <= daysInMonth) {
          date = new Date(year, month, dayCounter);
          isCurrentMonth = true;
          dayCounter++;
        } else {
          date = new Date(year, month + 1, nextMonthDay);
          isCurrentMonth = false;
          nextMonthDay++;
        }

        week.push(createDay(date, isCurrentMonth, today));
      }

      weeks.push(week);
    }

    return weeks;
  });

  /** 当前可见天数（键盘导航用） */
  const allVisibleDays = computed((): CalendarDay[] => {
    if (fullPage?.value) {
      return calendarWeeks.value.flat();
    }
    return calendarDays.value;
  });

  return {
    yearList,
    calendarDays,
    calendarWeeks,
    allVisibleDays,
  };
}
