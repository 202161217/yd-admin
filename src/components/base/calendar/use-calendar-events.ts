import { computed, type ComputedRef, type Ref } from "vue";
import type { CalendarEvent } from "./types";
import { formatDate } from "./use-calendar-grid";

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
        const timeA = a.startTime || a.time || "";
        const timeB = b.startTime || b.time || "";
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
    if (event.time) {
      return event.time;
    }
    return "";
  }

  /** Get event indicator dots for small calendar (max 3) */
  function getEventDots(date: Date): { color: string }[] {
    return getEventsForDay(date)
      .slice(0, 3)
      .map((event) => ({ color: event.color || "var(--cal-accent)" }));
  }

  /** Get visible events for large calendar */
  function getVisibleEvents(date: Date): CalendarEvent[] {
    return getEventsForDay(date).slice(0, maxEventsPerDay.value);
  }

  /** Get count of hidden events */
  function getHiddenEventsCount(date: Date): number {
    const dayEvents = getEventsForDay(date);
    return Math.max(0, dayEvents.length - maxEventsPerDay.value);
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
