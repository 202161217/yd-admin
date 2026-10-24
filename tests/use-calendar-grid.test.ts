/**
 * useCalendarGrid 测试 — 年列表、42 格日历网格、选中/今天/禁用状态。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import { useCalendarGrid } from "../src/composables/use-calendar-grid";

function setup(
  overrides: {
    year?: number;
    month?: number;
    selected?: Date | null;
    minDate?: string;
    maxDate?: string;
    fullPage?: boolean;
  } = {},
) {
  const currentYear = ref(overrides.year ?? 2024);
  const currentMonth = ref(overrides.month ?? 0);
  const selectedDate = ref<Date | null>(overrides.selected ?? null);
  const minDate = ref(overrides.minDate ?? "");
  const maxDate = ref(overrides.maxDate ?? "");
  const fullPage = ref(overrides.fullPage ?? false);
  const api = useCalendarGrid({
    currentYear,
    currentMonth,
    selectedDate,
    minDate,
    maxDate,
    fullPage,
  });
  return { api, currentYear, currentMonth, selectedDate, minDate, maxDate, fullPage };
}

describe("useCalendarGrid — yearList", () => {
  test("spans current year minus 6 to plus 5 (12 items)", () => {
    const { api } = setup({ year: 2030 });
    expect(api.yearList.value).toHaveLength(12);
    expect(api.yearList.value[0]).toBe(2024);
    expect(api.yearList.value[11]).toBe(2035);
  });

  test("reacts to currentYear changes", () => {
    const { api, currentYear } = setup({ year: 2024 });
    currentYear.value = 2020;
    expect(api.yearList.value[0]).toBe(2014);
  });
});

describe("useCalendarGrid — calendarDays", () => {
  test("always produces 42 cells with correct month alignment", () => {
    const { api } = setup({ year: 2024, month: 0 }); // 2024-01, Monday start
    const days = api.calendarDays.value;
    expect(days).toHaveLength(42);
    expect(days[0]!.currentMonth).toBe(false); // 2023-12-31
    expect(days[1]!.currentMonth).toBe(true); // 2024-01-01
    expect(days[1]!.date.getFullYear()).toBe(2024);
    expect(days[1]!.date.getMonth()).toBe(0);
    expect(days[31]!.currentMonth).toBe(true); // 2024-01-31
    expect(days[32]!.currentMonth).toBe(false); // 2024-02-01
  });

  test("keys are date-based and unique (padded YYYY-MM-DD, T2.2 统一补零)", () => {
    const { api } = setup({ year: 2024, month: 0 });
    const keys = api.calendarDays.value.map((d) => d.key);
    expect(new Set(keys).size).toBe(42);
    expect(keys).toContain("2024-01-01");
  });

  test("marks the selected date", () => {
    const selected = new Date(2024, 0, 15);
    const { api } = setup({ year: 2024, month: 0, selected });
    const day = api.calendarDays.value.find((d) => d.date.getTime() === selected.getTime());
    expect(day?.isSelected).toBe(true);
    expect(api.calendarDays.value.filter((d) => d.isSelected)).toHaveLength(1);
  });

  test("marks today only for the current date", () => {
    const today = new Date();
    const { api } = setup({ year: today.getFullYear(), month: today.getMonth() });
    const todayCell = api.calendarDays.value.find((d) => d.isToday);
    expect(todayCell).toBeDefined();
    expect(todayCell!.date.getDate()).toBe(today.getDate());
    expect(api.calendarDays.value.filter((d) => d.isToday)).toHaveLength(1);
  });

  test("applies min/max date disabling", () => {
    const { api } = setup({ year: 2024, month: 0, minDate: "2024-01-15", maxDate: "2024-01-20" });
    const days = api.calendarDays.value;
    const jan1 = days[1]!;
    expect(jan1.isDisabled).toBe(true);
    const jan16 = days[16]!;
    expect(jan16.isDisabled).toBe(false);
    const jan19 = days[19]!;
    expect(jan19.isDisabled).toBe(false);
    const jan21 = days[21]!;
    expect(jan21.isDisabled).toBe(true);
  });

  test("no bounds means nothing is disabled", () => {
    const { api } = setup({ year: 2024, month: 0 });
    expect(api.calendarDays.value.some((d) => d.isDisabled)).toBe(false);
  });

  test("updates when month changes", () => {
    const { api, currentMonth } = setup({ year: 2024, month: 0 });
    currentMonth.value = 1; // Feb 2024, Thursday start
    const days = api.calendarDays.value;
    expect(days[0]!.currentMonth).toBe(false);
    const firstFeb = days.find((d) => d.date.getMonth() === 1 && d.date.getDate() === 1);
    expect(firstFeb?.currentMonth).toBe(true);
  });
});

describe("useCalendarGrid — calendarWeeks / allVisibleDays（T2.2 合并自 calendar 版）", () => {
  test("calendarWeeks is 6×7 and carries the same days as the 42-cell grid", () => {
    const { api } = setup({ year: 2024, month: 0 });
    const weeks = api.calendarWeeks.value;
    expect(weeks).toHaveLength(6);
    for (const week of weeks) expect(week).toHaveLength(7);
    const flat = weeks.flat();
    expect(flat).toHaveLength(42);
    expect(flat[0]!.date.getMonth()).toBe(11); // 2023-12-31
    expect(flat[1]!.date.getMonth()).toBe(0); // 2024-01-01
    expect(flat[1]!.currentMonth).toBe(true);
  });

  test("mini mode: allVisibleDays mirrors calendarDays", () => {
    const { api } = setup({ year: 2024, month: 0 });
    expect(api.allVisibleDays.value).toEqual(api.calendarDays.value);
  });

  test("fullPage mode: calendarDays empty, allVisibleDays = flattened weeks", () => {
    const { api } = setup({ year: 2024, month: 0, fullPage: true });
    expect(api.calendarDays.value).toEqual([]);
    expect(api.allVisibleDays.value).toHaveLength(42);
    expect(api.allVisibleDays.value).toEqual(api.calendarWeeks.value.flat());
  });
});
