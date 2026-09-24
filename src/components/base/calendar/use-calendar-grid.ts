import { computed, type ComputedRef, type Ref } from "vue";
import type { CalendarDay } from "./types";

/** Calendar grid constants */
const TOTAL_DAYS = 42;
const WEEKS_PER_MONTH = 6;
const DAYS_PER_WEEK = 7;

// ============================================================
// Date utility functions
// ============================================================

/** Format date as YYYY-MM-DD */
export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Parse date string, returns null if invalid */
export function parseDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d;
}

/** Check if two dates are the same day */
export function isSameDay(d1: Date, d2: Date): boolean {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

/** Check if date is a weekend */
export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

/** Get ISO week number */
export function getWeekNumber(date: Date): number {
  const MS_PER_DAY = 86_400_000;
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / MS_PER_DAY + 1) / 7);
}

// ============================================================
// useCalendarGrid composable
// ============================================================

export interface CalendarGridOptions {
  currentYear: Ref<number>;
  currentMonth: Ref<number>;
  selectedDate: Ref<Date | null>;
  minDate?: Ref<string>;
  maxDate?: Ref<string>;
  fullPage?: Ref<boolean>;
}

export interface UseCalendarGridReturn {
  /** Small calendar: 42-day grid (6 rows × 7 columns) */
  calendarDays: ComputedRef<CalendarDay[]>;
  /** Large calendar: 6-week grid (CalendarDay[][]) */
  calendarWeeks: ComputedRef<CalendarDay[][]>;
  /** All visible days (flat) for keyboard navigation */
  allVisibleDays: ComputedRef<CalendarDay[]>;
}

/**
 * Composable for calendar grid calculations.
 * Generates day cells for both small (inline) and large (full-page) calendar modes.
 */
export function useCalendarGrid(options: CalendarGridOptions): UseCalendarGridReturn {
  const { currentYear, currentMonth, selectedDate, minDate, maxDate, fullPage } = options;

  /** Check if date is disabled by min/max constraints */
  function isDateDisabled(date: Date): boolean {
    const minDateObj = minDate?.value ? parseDate(minDate.value) : null;
    const maxDateObj = maxDate?.value ? parseDate(maxDate.value) : null;
    if (minDateObj && date < minDateObj) return true;
    if (maxDateObj && date > maxDateObj) return true;
    return false;
  }

  /** Check if date matches selected date */
  function isDateSelected(date: Date): boolean {
    return selectedDate.value ? isSameDay(selectedDate.value, date) : false;
  }

  /** Small calendar: 42-day grid (6 rows × 7 columns) */
  const calendarDays = computed((): CalendarDay[] => {
    if (fullPage?.value) return [];

    const days: CalendarDay[] = [];
    const year = currentYear.value;
    const month = currentMonth.value;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const firstDay = new Date(year, month, 1);
    const startDay = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    // Previous month fill
    for (let i = startDay - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, daysInPrevMonth - i);
      days.push({
        date: d,
        key: formatDate(d),
        currentMonth: false,
        isSelected: isDateSelected(d),
        isToday: isSameDay(d, today),
        isDisabled: isDateDisabled(d),
      });
    }

    // Current month
    for (let i = 1; i <= daysInMonth; i++) {
      const d = new Date(year, month, i);
      days.push({
        date: d,
        key: formatDate(d),
        currentMonth: true,
        isSelected: isDateSelected(d),
        isToday: isSameDay(d, today),
        isDisabled: isDateDisabled(d),
      });
    }

    // Next month fill (complete to 42 days)
    const remaining = TOTAL_DAYS - days.length;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(year, month + 1, i);
      days.push({
        date: d,
        key: formatDate(d),
        currentMonth: false,
        isSelected: isDateSelected(d),
        isToday: isSameDay(d, today),
        isDisabled: isDateDisabled(d),
      });
    }

    return days;
  });

  /** Large calendar: 6-week grid (CalendarDay[][]) */
  const calendarWeeks = computed((): CalendarDay[][] => {
    const weeks: CalendarDay[][] = [];
    const year = currentYear.value;
    const month = currentMonth.value;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const firstDay = new Date(year, month, 1);
    const startDayOfWeek = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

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

        week.push({
          date,
          key: formatDate(date),
          currentMonth: isCurrentMonth,
          isSelected: isDateSelected(date),
          isToday: isSameDay(date, today),
          isDisabled: isDateDisabled(date),
        });
      }

      weeks.push(week);
    }

    return weeks;
  });

  /** All visible days (flat) for keyboard navigation */
  const allVisibleDays = computed((): CalendarDay[] => {
    if (fullPage?.value) {
      return calendarWeeks.value.flat();
    }
    return calendarDays.value;
  });

  return {
    calendarDays,
    calendarWeeks,
    allVisibleDays,
  };
}
