import { computed, type ComputedRef, type Ref } from "vue";
import type { CalendarEvent } from "./types";
import { formatDate } from "../../../utils/date";

// ============================================================
// useCalendarEvents composable
// ============================================================

export interface UseCalendarEventsReturn {
  /** Events grouped by date string, sorted by time */
  eventsMap: ComputedRef<Map<string, CalendarEvent[]>>;
  /** Get all events for a given date */
  getEventsForDay: (date: Date) => CalendarEvent[];
  /** Format event time for display (e.g., "09:00 - 10:30") */
  formatEventTime: (event: CalendarEvent) => string;
  /** Get event indicator dots for small calendar (max 3) */
  getEventDots: (date: Date) => { color: string }[];
  /** Get visible events for large calendar (limited by maxEventsPerDay) */
  getVisibleEvents: (date: Date) => CalendarEvent[];
  /** Get count of hidden events for a given date */
  getHiddenEventsCount: (date: Date) => number;
}

/**
 * Composable for calendar event management.
 * Handles event lookup, formatting, and visibility limits.
 */
export function useCalendarEvents(
  events: Ref<CalendarEvent[]>,
  maxEventsPerDay: Ref<number>,
): UseCalendarEventsReturn {
  /** Events grouped by date string, sorted by time */
  const eventsMap = computed(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of events.value) {
      const existing = map.get(event.date);
      if (existing) {
        existing.push(event);
      } else {
        map.set(event.date, [event]);
      }
    }
    // Sort each day's events by startTime, no-time events last
    for (const [, dayEvents] of map) {
      dayEvents.sort((a, b) => {
        const timeA = a.startTime || "";
        const timeB = b.startTime || "";
        if (!timeA && !timeB) return 0;
        if (!timeA) return 1;
        if (!timeB) return -1;
        return timeA.localeCompare(timeB);
      });
    }
    return map;
  });

  /** Get all events for a given date */
  function getEventsForDay(date: Date): CalendarEvent[] {
    return eventsMap.value.get(formatDate(date)) || [];
  }

  /** Format event time for display */
  function formatEventTime(event: CalendarEvent): string {
    if (event.startTime && event.endTime) {
      return `${event.startTime} - ${event.endTime}`;
    }
    if (event.startTime) {
      return event.startTime;
    }
    return "";
  }

  /** Get event indicator dots for small calendar (max 3) */
  function getEventDots(date: Date): { color: string }[] {
    return getEventsForDay(date)
      .slice(0, 3)
      .map((event) => ({ color: event.color || "var(--cal-accent)" }));
  }

  /**
   * ⚠️ `maxEventsPerDay` 是消费者的 `number` prop：`NaN` / `Infinity` / 负数都合法。
   * 实测 3 条当日事件：`NaN` ⇒ `slice(0, NaN)` 返回 `[]`（**当日事件整片消失**）且
   * `Math.max(0, 3 - NaN)` 是 `NaN`（「more」文案渲染 `NaN`）；`-2` ⇒ 显示 1 条、
   * 却声称还有 5 条。归一成「有限非负整数」，非法值回落到默认 4 —— 与
   * `conversation-sidebar.maxCount` 同一判据。
   */
  const safeMaxEvents = computed(() => {
    const raw = maxEventsPerDay.value;
    return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 4;
  });

  /** Get visible events for large calendar */
  function getVisibleEvents(date: Date): CalendarEvent[] {
    return getEventsForDay(date).slice(0, safeMaxEvents.value);
  }

  /** Get count of hidden events */
  function getHiddenEventsCount(date: Date): number {
    const dayEvents = getEventsForDay(date);
    return Math.max(0, dayEvents.length - safeMaxEvents.value);
  }

  return {
    eventsMap,
    getEventsForDay,
    formatEventTime,
    getEventDots,
    getVisibleEvents,
    getHiddenEventsCount,
  };
}
