import { type Ref } from "vue";
import type { CalendarDay } from "./types";
import { formatDate } from "./use-calendar-grid";

const DAYS_PER_WEEK = 7;

// ============================================================
// useCalendarNav composable
// ============================================================

export interface CalendarNavOptions {
  currentYear: Ref<number>;
  currentMonth: Ref<number>;
  selectedYear: Ref<number>;
  selectedMonth: Ref<number>;
  selectedDate: Ref<Date | null>;
  allVisibleDays: Ref<CalendarDay[]>;
  emit: (event: string, ...args: unknown[]) => void;
}

export interface UseCalendarNavReturn {
  /** Navigate to previous year */
  prevYear: () => void;
  /** Navigate to next year */
  nextYear: () => void;
  /** Navigate to previous month */
  prevMonth: () => void;
  /** Navigate to next month */
  nextMonth: () => void;
  /** Select year from year picker */
  selectYear: (year: number) => void;
  /** Select month from month picker */
  selectMonth: (month: number) => void;
  /** Select a day cell */
  selectDay: (day: CalendarDay) => void;
  /** Handle keyboard navigation within the calendar */
  handleKeydown: (event: KeyboardEvent, day: CalendarDay) => void;
  /** Navigate to today */
  goToToday: () => void;
}

/**
 * Composable for calendar navigation and keyboard support.
 * Handles month/year navigation, date selection, and arrow key movement.
 */
export function useCalendarNav(options: CalendarNavOptions): UseCalendarNavReturn {
  const {
    currentYear,
    currentMonth,
    selectedYear,
    selectedMonth,
    selectedDate,
    allVisibleDays,
    emit,
  } = options;

  function prevYear() {
    currentYear.value--;
    emit("year-change", currentYear.value);
  }

  function nextYear() {
    currentYear.value++;
    emit("year-change", currentYear.value);
  }

  function prevMonth() {
    if (currentMonth.value === 0) {
      currentMonth.value = 11;
      currentYear.value--;
    } else {
      currentMonth.value--;
    }
    emit("month-change", currentMonth.value);
  }

  function nextMonth() {
    if (currentMonth.value === 11) {
      currentMonth.value = 0;
      currentYear.value++;
    } else {
      currentMonth.value++;
    }
    emit("month-change", currentMonth.value);
  }

  function selectYear(y: number) {
    currentYear.value = y;
    selectedYear.value = y;
    emit("year-change", y);
  }

  function selectMonth(m: number) {
    currentMonth.value = m;
    selectedMonth.value = m;
    emit("month-change", m);
  }

  function selectDay(day: CalendarDay) {
    if (day.isDisabled) return;

    // Clicking non-current-month date auto-navigates to that month
    if (!day.currentMonth) {
      currentYear.value = day.date.getFullYear();
      currentMonth.value = day.date.getMonth();
    }

    selectedDate.value = day.date;
    selectedYear.value = day.date.getFullYear();
    selectedMonth.value = day.date.getMonth();

    emit("update:modelValue", formatDate(day.date));
    emit("change", day.date);
    emit("date-click", day);
  }

  function handleKeydown(event: KeyboardEvent, day: CalendarDay) {
    const key = event.key;

    if (key === "Enter" || key === " ") {
      event.preventDefault();
      selectDay(day);
      return;
    }

    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(key)) {
      event.preventDefault();
      const currentIndex = allVisibleDays.value.findIndex((d) => d.key === day.key);
      if (currentIndex === -1) return;

      let newIndex = currentIndex;
      switch (key) {
        case "ArrowLeft":
          newIndex = currentIndex - 1;
          break;
        case "ArrowRight":
          newIndex = currentIndex + 1;
          break;
        case "ArrowUp":
          newIndex = currentIndex - DAYS_PER_WEEK;
          break;
        case "ArrowDown":
          newIndex = currentIndex + DAYS_PER_WEEK;
          break;
      }

      if (newIndex < 0) {
        prevMonth();
        return;
      }
      if (newIndex >= allVisibleDays.value.length) {
        nextMonth();
        return;
      }

      const newDay = allVisibleDays.value[newIndex];
      if (newDay) {
        const dayElement = document.querySelector(`[data-day-key="${newDay.key}"]`);
        if (dayElement) {
          (dayElement as HTMLElement).focus();
        }
      }
    }
  }

  function goToToday() {
    const today = new Date();
    currentYear.value = today.getFullYear();
    currentMonth.value = today.getMonth();
    selectedDate.value = today;
    emit("update:modelValue", formatDate(today));
    emit("change", today);
  }

  return {
    prevYear,
    nextYear,
    prevMonth,
    nextMonth,
    selectYear,
    selectMonth,
    selectDay,
    handleKeydown,
    goToToday,
  };
}
