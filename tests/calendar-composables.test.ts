/**
 * Calendar composables 单元测试 — use-calendar-grid, use-calendar-events, use-calendar-nav
 */
import { expect, test, describe, vi } from "vite-plus/test";
import { defineComponent, h, nextTick, ref } from "vue";
import { mount } from "@vue/test-utils";
import type { CalendarEvent, CalendarDay } from "../src/components/base/calendar/types";
import { useCalendarGrid } from "../src/composables/use-calendar-grid";
import { formatDate, parseDate, isSameDay, isWeekend, getWeekNumber } from "../src/utils/date";
import { useCalendarEvents } from "../src/components/base/calendar/use-calendar-events";
import { useCalendarNav } from "../src/components/base/calendar/use-calendar-nav";

/** 在组件 setup 内运行 composable 并返回其返回值 */
function withSetup(factory: () => any) {
  let result: any;
  const Comp = defineComponent({
    setup() {
      result = factory();
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { api: result, wrapper };
}

// ─── Date Utility Functions ──────────────────────────────────────────────

describe("Date utilities", () => {
  test("formatDate formats as YYYY-MM-DD", () => {
    expect(formatDate(new Date(2025, 0, 1))).toBe("2025-01-01");
    expect(formatDate(new Date(2025, 11, 31))).toBe("2025-12-31");
    expect(formatDate(new Date(2025, 2, 5))).toBe("2025-03-05");
  });

  test("parseDate parses valid date string", () => {
    const d = parseDate("2025-06-15");
    expect(d).not.toBeNull();
    expect(d!.getFullYear()).toBe(2025);
    expect(d!.getMonth()).toBe(5);
    expect(d!.getDate()).toBe(15);
  });

  test("parseDate returns null for invalid string", () => {
    expect(parseDate("")).toBeNull();
    expect(parseDate("not-a-date")).toBeNull();
  });

  test("isSameDay compares dates correctly", () => {
    const d1 = new Date(2025, 5, 15, 10, 30);
    const d2 = new Date(2025, 5, 15, 22, 45);
    const d3 = new Date(2025, 5, 16);

    expect(isSameDay(d1, d2)).toBe(true);
    expect(isSameDay(d1, d3)).toBe(false);
  });

  test("isWeekend identifies weekends", () => {
    // June 14, 2025 = Saturday (day 6)
    expect(isWeekend(new Date(2025, 5, 14))).toBe(true);
    // June 15, 2025 = Sunday (day 0)
    expect(isWeekend(new Date(2025, 5, 15))).toBe(true);
    // June 16, 2025 = Monday (day 1)
    expect(isWeekend(new Date(2025, 5, 16))).toBe(false);
  });

  test("getWeekNumber returns ISO week number", () => {
    // 2025-01-01 is Wednesday → week 1
    expect(getWeekNumber(new Date(2025, 0, 1))).toBe(1);
    // 2025-01-06 is Monday → week 2
    expect(getWeekNumber(new Date(2025, 0, 6))).toBe(2);
  });
});

// ─── useCalendarGrid ────────────────────────────────────────────────────

describe("useCalendarGrid", () => {
  test("calendarDays returns 42 days for small calendar", () => {
    const year = ref(2025);
    const month = ref(5); // June 2025
    const selectedDate = ref<Date | null>(null);

    const { api } = withSetup(() =>
      useCalendarGrid({
        currentYear: year,
        currentMonth: month,
        selectedDate,
      }),
    );

    expect(api.calendarDays.value).toHaveLength(42);
  });

  test("calendarDays first day fills from previous month", () => {
    // March 2025 starts on Saturday (day 6) — first 6 cells are from Feb
    const year = ref(2025);
    const month = ref(2); // March 2025
    const selectedDate = ref<Date | null>(null);

    const { api } = withSetup(() =>
      useCalendarGrid({
        currentYear: year,
        currentMonth: month,
        selectedDate,
      }),
    );

    const days = api.calendarDays.value;
    // First 6 days should be from previous month
    const prevMonthDays = days.filter((d: CalendarDay) => !d.currentMonth);
    expect(prevMonthDays.length).toBeGreaterThan(0);
    // First day is from previous month
    expect(days[0]!.currentMonth).toBe(false);
  });

  test("calendarWeeks returns 6 weeks", () => {
    const year = ref(2025);
    const month = ref(5);
    const selectedDate = ref<Date | null>(null);

    const { api } = withSetup(() =>
      useCalendarGrid({
        currentYear: year,
        currentMonth: month,
        selectedDate,
      }),
    );

    expect(api.calendarWeeks.value).toHaveLength(6);
    // Each week has 7 days
    for (const week of api.calendarWeeks.value) {
      expect(week).toHaveLength(7);
    }
  });

  test("selected date is marked as isSelected", () => {
    const year = ref(2025);
    const month = ref(5);
    const selectedDate = ref<Date | null>(new Date(2025, 5, 15));

    const { api } = withSetup(() =>
      useCalendarGrid({
        currentYear: year,
        currentMonth: month,
        selectedDate,
      }),
    );

    const selected = api.calendarDays.value.find(
      (d: CalendarDay) => d.currentMonth && d.date.getDate() === 15,
    );
    expect(selected).toBeDefined();
    expect(selected!.isSelected).toBe(true);
  });

  test("minDate disables earlier dates", () => {
    const year = ref(2025);
    const month = ref(5);
    const selectedDate = ref<Date | null>(null);
    const minDate = ref("2025-06-10");

    const { api } = withSetup(() =>
      useCalendarGrid({
        currentYear: year,
        currentMonth: month,
        selectedDate,
        minDate,
      }),
    );

    const days = api.calendarDays.value;
    const juneDays = days.filter((d: CalendarDay) => d.currentMonth);
    const disabledDays = juneDays.filter((d: CalendarDay) => d.isDisabled);
    // All disabled days should be early in the month
    for (const d of disabledDays) {
      expect(d.date.getDate()).toBeLessThanOrEqual(10);
    }
    // At least days 1-9 should be disabled
    expect(disabledDays.length).toBeGreaterThanOrEqual(9);
    // Day 15 should NOT be disabled (well after minDate)
    const day15 = juneDays.find((d: CalendarDay) => d.date.getDate() === 15);
    expect(day15!.isDisabled).toBe(false);
  });

  test("allVisibleDays returns flat array", () => {
    const year = ref(2025);
    const month = ref(5);
    const selectedDate = ref<Date | null>(null);

    const { api } = withSetup(() =>
      useCalendarGrid({
        currentYear: year,
        currentMonth: month,
        selectedDate,
      }),
    );

    expect(api.allVisibleDays.value).toHaveLength(42);
  });
});

// ─── useCalendarEvents ──────────────────────────────────────────────────

describe("useCalendarEvents", () => {
  const sampleEvents: CalendarEvent[] = [
    { id: 1, date: "2025-06-15", title: "Meeting", startTime: "09:00", endTime: "10:30" },
    { id: 2, date: "2025-06-15", title: "Lunch", startTime: "12:00" },
    { id: 3, date: "2025-06-16", title: "Workshop", startTime: "14:00", endTime: "17:00" },
  ];

  test("getEventsForDay returns events for that date", () => {
    const events = ref(sampleEvents);
    const maxPerDay = ref(3);

    const { api } = withSetup(() => useCalendarEvents(events, maxPerDay));

    const day15 = api.getEventsForDay(new Date(2025, 5, 15));
    expect(day15).toHaveLength(2);
    expect(day15[0]!.title).toBe("Meeting");
  });

  test("getEventsForDay returns empty for date with no events", () => {
    const events = ref(sampleEvents);
    const maxPerDay = ref(3);

    const { api } = withSetup(() => useCalendarEvents(events, maxPerDay));

    const day20 = api.getEventsForDay(new Date(2025, 5, 20));
    expect(day20).toHaveLength(0);
  });

  test("formatEventTime formats time range", () => {
    const events = ref(sampleEvents);
    const maxPerDay = ref(3);

    const { api } = withSetup(() => useCalendarEvents(events, maxPerDay));

    expect(api.formatEventTime(sampleEvents[0]!)).toBe("09:00 - 10:30");
    expect(api.formatEventTime(sampleEvents[1]!)).toBe("12:00");
  });

  test("formatEventTime returns empty for no-time event", () => {
    const events = ref([{ id: 1, date: "2025-06-15", title: "All Day" }]);
    const maxPerDay = ref(3);

    const { api } = withSetup(() => useCalendarEvents(events, maxPerDay));

    expect(api.formatEventTime(events.value[0]!)).toBe("");
  });

  test("getEventDots returns max 3 dots", () => {
    const manyEvents: CalendarEvent[] = Array.from({ length: 5 }, (_, i) => ({
      id: i,
      date: "2025-06-15",
      title: `Event ${i}`,
    }));
    const events = ref(manyEvents);
    const maxPerDay = ref(3);

    const { api } = withSetup(() => useCalendarEvents(events, maxPerDay));

    const dots = api.getEventDots(new Date(2025, 5, 15));
    expect(dots).toHaveLength(3);
  });

  test("getVisibleEvents respects maxEventsPerDay", () => {
    const manyEvents: CalendarEvent[] = Array.from({ length: 5 }, (_, i) => ({
      id: i,
      date: "2025-06-15",
      title: `Event ${i}`,
    }));
    const events = ref(manyEvents);
    const maxPerDay = ref(2);

    const { api } = withSetup(() => useCalendarEvents(events, maxPerDay));

    const visible = api.getVisibleEvents(new Date(2025, 5, 15));
    expect(visible).toHaveLength(2);
  });

  test("getHiddenEventsCount returns overflow count", () => {
    const manyEvents: CalendarEvent[] = Array.from({ length: 5 }, (_, i) => ({
      id: i,
      date: "2025-06-15",
      title: `Event ${i}`,
    }));
    const events = ref(manyEvents);
    const maxPerDay = ref(2);

    const { api } = withSetup(() => useCalendarEvents(events, maxPerDay));

    expect(api.getHiddenEventsCount(new Date(2025, 5, 15))).toBe(3);
  });

  test("eventsMap groups by date", () => {
    const events = ref(sampleEvents);
    const maxPerDay = ref(3);

    const { api } = withSetup(() => useCalendarEvents(events, maxPerDay));

    expect(api.eventsMap.value.has("2025-06-15")).toBe(true);
    expect(api.eventsMap.value.has("2025-06-16")).toBe(true);
    expect(api.eventsMap.value.get("2025-06-15")).toHaveLength(2);
  });

  test("events are sorted by startTime", () => {
    const events = ref([
      { id: 1, date: "2025-06-15", title: "B", startTime: "14:00" },
      { id: 2, date: "2025-06-15", title: "A", startTime: "09:00" },
    ]);
    const maxPerDay = ref(3);

    const { api } = withSetup(() => useCalendarEvents(events, maxPerDay));

    const dayEvents = api.eventsMap.value.get("2025-06-15")!;
    expect(dayEvents[0]!.title).toBe("A");
    expect(dayEvents[1]!.title).toBe("B");
  });
});

// ─── useCalendarNav ─────────────────────────────────────────────────────

describe("useCalendarNav", () => {
  function makeNavOptions(emitFn?: (event: string, ...args: unknown[]) => void) {
    return {
      currentYear: ref(2025),
      currentMonth: ref(5),
      selectedYear: ref(2025),
      selectedMonth: ref(5),
      selectedDate: ref<Date | null>(null),
      allVisibleDays: ref<CalendarDay[]>([]),
      emit: emitFn || (() => {}),
    };
  }

  test("prevMonth decrements month", () => {
    const opts = makeNavOptions();
    const { api } = withSetup(() => useCalendarNav(opts));

    api.prevMonth();
    expect(opts.currentMonth.value).toBe(4);
    expect(opts.currentYear.value).toBe(2025);
  });

  test("prevMonth wraps to December and decrements year", () => {
    const opts = makeNavOptions();
    opts.currentMonth.value = 0; // January
    const { api } = withSetup(() => useCalendarNav(opts));

    api.prevMonth();
    expect(opts.currentMonth.value).toBe(11);
    expect(opts.currentYear.value).toBe(2024);
  });

  test("nextMonth increments month", () => {
    const opts = makeNavOptions();
    const { api } = withSetup(() => useCalendarNav(opts));

    api.nextMonth();
    expect(opts.currentMonth.value).toBe(6);
  });

  test("nextMonth wraps to January and increments year", () => {
    const opts = makeNavOptions();
    opts.currentMonth.value = 11; // December
    const { api } = withSetup(() => useCalendarNav(opts));

    api.nextMonth();
    expect(opts.currentMonth.value).toBe(0);
    expect(opts.currentYear.value).toBe(2026);
  });

  test("prevYear decrements year", () => {
    const opts = makeNavOptions();
    const { api } = withSetup(() => useCalendarNav(opts));

    api.prevYear();
    expect(opts.currentYear.value).toBe(2024);
  });

  test("nextYear increments year", () => {
    const opts = makeNavOptions();
    const { api } = withSetup(() => useCalendarNav(opts));

    api.nextYear();
    expect(opts.currentYear.value).toBe(2026);
  });

  test("selectDay sets selectedDate", () => {
    const opts = makeNavOptions();
    const { api } = withSetup(() => useCalendarNav(opts));

    const day: CalendarDay = {
      date: new Date(2025, 5, 15),
      key: "2025-06-15",
      currentMonth: true,
      isSelected: false,
      isToday: false,
      isDisabled: false,
    };
    api.selectDay(day);
    expect(opts.selectedDate.value).toEqual(day.date);
  });

  test("selectDay skips disabled dates", () => {
    const opts = makeNavOptions();
    const { api } = withSetup(() => useCalendarNav(opts));

    const day: CalendarDay = {
      date: new Date(2025, 5, 15),
      key: "2025-06-15",
      currentMonth: true,
      isSelected: false,
      isToday: false,
      isDisabled: true,
    };
    api.selectDay(day);
    expect(opts.selectedDate.value).toBeNull();
  });

  test("selectDay navigates to non-current-month date", () => {
    const opts = makeNavOptions();
    const { api } = withSetup(() => useCalendarNav(opts));

    const day: CalendarDay = {
      date: new Date(2025, 7, 10), // August
      key: "2025-08-10",
      currentMonth: false,
      isSelected: false,
      isToday: false,
      isDisabled: false,
    };
    api.selectDay(day);
    expect(opts.currentMonth.value).toBe(7); // August
    expect(opts.currentYear.value).toBe(2025);
  });

  test("goToToday sets current date", () => {
    const opts = makeNavOptions();
    const { api } = withSetup(() => useCalendarNav(opts));

    api.goToToday();
    const today = new Date();
    expect(opts.currentYear.value).toBe(today.getFullYear());
    expect(opts.currentMonth.value).toBe(today.getMonth());
    expect(opts.selectedDate.value).not.toBeNull();
  });

  test("handleKeydown Enter selects day", () => {
    const opts = makeNavOptions();
    const { api } = withSetup(() => useCalendarNav(opts));

    const day: CalendarDay = {
      date: new Date(2025, 5, 15),
      key: "2025-06-15",
      currentMonth: true,
      isSelected: false,
      isToday: false,
      isDisabled: false,
    };
    const event = new KeyboardEvent("keydown", { key: "Enter" });
    const preventDefault = vi.spyOn(event, "preventDefault");
    api.handleKeydown(event, day);
    expect(preventDefault).toHaveBeenCalled();
    expect(opts.selectedDate.value).toEqual(day.date);
  });

  test("selectYear updates years and emits year-change", () => {
    const emit = vi.fn();
    const opts = makeNavOptions(emit);
    const { api } = withSetup(() => useCalendarNav(opts));

    api.selectYear(2030);
    expect(opts.currentYear.value).toBe(2030);
    expect(opts.selectedYear.value).toBe(2030);
    expect(emit).toHaveBeenCalledWith("year-change", 2030);
  });

  test("selectMonth updates months and emits month-change", () => {
    const emit = vi.fn();
    const opts = makeNavOptions(emit);
    const { api } = withSetup(() => useCalendarNav(opts));

    api.selectMonth(2);
    expect(opts.currentMonth.value).toBe(2);
    expect(opts.selectedMonth.value).toBe(2);
    expect(emit).toHaveBeenCalledWith("month-change", 2);
  });

  test("prevYear/nextYear emit year-change", () => {
    const emit = vi.fn();
    const opts = makeNavOptions(emit);
    const { api } = withSetup(() => useCalendarNav(opts));

    api.prevYear();
    expect(emit).toHaveBeenCalledWith("year-change", 2024);
    api.nextYear();
    expect(emit).toHaveBeenCalledWith("year-change", 2025);
  });

  test("prevMonth/nextMonth emit month-change", () => {
    const emit = vi.fn();
    const opts = makeNavOptions(emit);
    const { api } = withSetup(() => useCalendarNav(opts));

    api.prevMonth();
    expect(emit).toHaveBeenCalledWith("month-change", 4);
    api.nextMonth();
    expect(emit).toHaveBeenCalledWith("month-change", 5);
  });

  test("selectDay emits update:modelValue, change and date-click", () => {
    const emit = vi.fn();
    const opts = makeNavOptions(emit);
    const { api } = withSetup(() => useCalendarNav(opts));

    const day: CalendarDay = {
      date: new Date(2025, 5, 15),
      key: "2025-06-15",
      currentMonth: true,
      isSelected: false,
      isToday: false,
      isDisabled: false,
    };
    api.selectDay(day);
    expect(emit).toHaveBeenCalledWith("update:modelValue", "2025-06-15");
    expect(emit).toHaveBeenCalledWith("change", day.date);
    expect(emit).toHaveBeenCalledWith("date-click", day);
  });

  test("ArrowRight moves focus to the next visible day", async () => {
    const opts = makeNavOptions();
    opts.allVisibleDays.value = Array.from({ length: 7 }, (_, i) => ({
      date: new Date(2025, 5, i + 1),
      key: `2025-06-0${i + 1}`,
      currentMonth: true,
      isSelected: false,
      isToday: false,
      isDisabled: false,
    }));
    const { api } = withSetup(() => useCalendarNav(opts));

    const el = document.createElement("button");
    el.setAttribute("data-day-key", "2025-06-02");
    document.body.appendChild(el);
    const focusSpy = vi.spyOn(el, "focus");
    const event = new KeyboardEvent("keydown", { key: "ArrowRight" });
    api.handleKeydown(event, opts.allVisibleDays.value[0]!);
    // 焦点搬迁等 roving tabindex 渲染落位后才执行，因此延后到 nextTick
    await nextTick();
    expect(focusSpy).toHaveBeenCalled();
    el.remove();
  });

  test("ArrowUp moves focus up a row", async () => {
    const opts = makeNavOptions();
    opts.allVisibleDays.value = Array.from({ length: 14 }, (_, i) => ({
      date: new Date(2025, 5, i + 1),
      key: `2025-06-${i + 1}`,
      currentMonth: true,
      isSelected: false,
      isToday: false,
      isDisabled: false,
    }));
    const { api } = withSetup(() => useCalendarNav(opts));

    const el = document.createElement("button");
    el.setAttribute("data-day-key", opts.allVisibleDays.value[0]!.key);
    document.body.appendChild(el);
    const focusSpy = vi.spyOn(el, "focus");
    const event = new KeyboardEvent("keydown", { key: "ArrowUp" });
    api.handleKeydown(event, opts.allVisibleDays.value[7]!);
    await nextTick();
    expect(focusSpy).toHaveBeenCalled();
    el.remove();
  });

  test("handleKeydown 同步 roving 游标 focusedKey", () => {
    const opts = makeNavOptions();
    const focusedKey = ref("2025-06-01");
    opts.allVisibleDays.value = Array.from({ length: 7 }, (_, i) => ({
      date: new Date(2025, 5, i + 1),
      key: `2025-06-0${i + 1}`,
      currentMonth: true,
      isSelected: false,
      isToday: false,
      isDisabled: false,
    }));
    const { api } = withSetup(() => useCalendarNav({ ...opts, focusedKey }));

    api.handleKeydown(
      new KeyboardEvent("keydown", { key: "ArrowRight" }),
      opts.allVisibleDays.value[0]!,
    );
    expect(focusedKey.value).toBe("2025-06-02");
  });

  test("rootRef 限定 DOM 查找范围，多实例不互相抢焦点", async () => {
    const opts = makeNavOptions();
    opts.allVisibleDays.value = Array.from({ length: 7 }, (_, i) => ({
      date: new Date(2025, 5, i + 1),
      key: `2025-06-0${i + 1}`,
      currentMonth: true,
      isSelected: false,
      isToday: false,
      isDisabled: false,
    }));
    const scopeA = document.createElement("div");
    const scopeB = document.createElement("div");
    const elA = document.createElement("button");
    const elB = document.createElement("button");
    elA.setAttribute("data-day-key", "2025-06-02");
    elB.setAttribute("data-day-key", "2025-06-02");
    scopeA.appendChild(elA);
    scopeB.appendChild(elB);
    document.body.appendChild(scopeA);
    document.body.appendChild(scopeB);
    const spyA = vi.spyOn(elA, "focus");
    const spyB = vi.spyOn(elB, "focus");
    const rootRef = ref<HTMLElement | null>(scopeB);
    const { api } = withSetup(() => useCalendarNav({ ...opts, rootRef }));

    api.handleKeydown(
      new KeyboardEvent("keydown", { key: "ArrowRight" }),
      opts.allVisibleDays.value[0]!,
    );
    await nextTick();
    expect(spyB).toHaveBeenCalled();
    expect(spyA).not.toHaveBeenCalled();
    scopeA.remove();
    scopeB.remove();
  });

  test("ArrowLeft at the first day navigates to the previous month", () => {
    const opts = makeNavOptions();
    opts.allVisibleDays.value = Array.from({ length: 7 }, (_, i) => ({
      date: new Date(2025, 5, i + 1),
      key: `2025-06-0${i + 1}`,
      currentMonth: true,
      isSelected: false,
      isToday: false,
      isDisabled: false,
    }));
    const { api } = withSetup(() => useCalendarNav(opts));

    const event = new KeyboardEvent("keydown", { key: "ArrowLeft" });
    api.handleKeydown(event, opts.allVisibleDays.value[0]!);
    expect(opts.currentMonth.value).toBe(4);
  });

  test("ArrowRight at the last day navigates to the next month", () => {
    const opts = makeNavOptions();
    // 以真实月末收尾：跨格时由目标日期推导月份，合成列表的末位若不是月末就不会换月
    opts.allVisibleDays.value = Array.from({ length: 7 }, (_, i) => ({
      date: new Date(2025, 5, 24 + i),
      key: `2025-06-${24 + i}`,
      currentMonth: true,
      isSelected: false,
      isToday: false,
      isDisabled: false,
    }));
    const { api } = withSetup(() => useCalendarNav(opts));

    const event = new KeyboardEvent("keydown", { key: "ArrowRight" });
    api.handleKeydown(event, opts.allVisibleDays.value[6]!);
    expect(opts.currentMonth.value).toBe(6);
  });

  test("跨格导航时 roving 游标跟随进入新月份", () => {
    const opts = makeNavOptions();
    const focusedKey = ref("2025-06-30");
    opts.allVisibleDays.value = Array.from({ length: 7 }, (_, i) => ({
      date: new Date(2025, 5, 24 + i),
      key: `2025-06-${24 + i}`,
      currentMonth: true,
      isSelected: false,
      isToday: false,
      isDisabled: false,
    }));
    const { api } = withSetup(() => useCalendarNav({ ...opts, focusedKey }));

    api.handleKeydown(
      new KeyboardEvent("keydown", { key: "ArrowRight" }),
      opts.allVisibleDays.value[6]!,
    );
    expect(opts.currentMonth.value).toBe(6);
    expect(focusedKey.value).toBe("2025-07-01");
  });

  test("handleKeydown ignores keys without navigation meaning", () => {
    const opts = makeNavOptions();
    opts.allVisibleDays.value = Array.from({ length: 7 }, (_, i) => ({
      date: new Date(2025, 5, i + 1),
      key: `2025-06-0${i + 1}`,
      currentMonth: true,
      isSelected: false,
      isToday: false,
      isDisabled: false,
    }));
    const { api } = withSetup(() => useCalendarNav(opts));

    const event = new KeyboardEvent("keydown", { key: "Tab" });
    const preventDefault = vi.spyOn(event, "preventDefault");
    api.handleKeydown(event, opts.allVisibleDays.value[0]!);
    expect(preventDefault).not.toHaveBeenCalled();
    expect(opts.currentMonth.value).toBe(5);
  });

  test("handleKeydown arrow on an unknown day does not change month", () => {
    const opts = makeNavOptions();
    opts.allVisibleDays.value = [];
    const { api } = withSetup(() => useCalendarNav(opts));

    const event = new KeyboardEvent("keydown", { key: "ArrowRight" });
    api.handleKeydown(event, {
      date: new Date(2025, 5, 15),
      key: "not-in-list",
      currentMonth: true,
      isSelected: false,
      isToday: false,
      isDisabled: false,
    });
    expect(opts.currentMonth.value).toBe(5);
  });
});
