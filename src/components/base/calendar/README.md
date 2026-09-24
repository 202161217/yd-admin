# YdCalendar 日历组件

支持事件管理、键盘导航、月份/年份选择的日历控件。

## 功能

| 功能          | 描述                    |
| ------------- | ----------------------- |
| 月份/年份导航 | 前进/后退切换           |
| 日期选择      | 单击选中                |
| 事件显示      | 日期下方圆点 + 详情列表 |
| 键盘导航      | 方向键移动焦点          |
| 最小/最大日期 | 限制可选范围            |
| 今日跳转      | 快速回到今天            |

## 基础用法

```vue
<template>
  <YdCalendar v-model="selectedDate" :events="events" @change="handleChange" />
</template>

<script setup lang="ts">
import { ref } from "vue";
import { YdCalendar } from "yd-admin";

const selectedDate = ref("2025-06-15");
const events = ref([
  { id: 1, date: "2025-06-15", title: "Meeting", startTime: "09:00", endTime: "10:30" },
  { id: 2, date: "2025-06-20", title: "Workshop", color: "#1890ff" },
]);
</script>
```

## Composables

组件内部使用 3 个 composable：

```ts
import {
  useCalendarGrid,
  formatDate,
  parseDate,
  isSameDay,
} from "yd-admin/base/calendar/use-calendar-grid";
import { useCalendarEvents } from "yd-admin/base/calendar/use-calendar-events";
import { useCalendarNav } from "yd-admin/base/calendar/use-calendar-nav";
```

### useCalendarGrid

日期网格计算（42 天小日历 / 6 周大日历）。

```ts
const { calendarDays, calendarWeeks, allVisibleDays } = useCalendarGrid({
  currentYear,
  currentMonth,
  selectedDate,
  minDate, // optional: "2025-01-01"
  maxDate, // optional: "2025-12-31"
  fullPage, // optional: true for large calendar
});
```

### useCalendarEvents

事件管理 + 格式化。

```ts
const { getEventsForDay, formatEventTime, getEventDots, getVisibleEvents, getHiddenEventsCount } =
  useCalendarEvents(
    events, // Ref<CalendarEvent[]>
    maxEventsPerDay, // Ref<number> (default 3)
  );
```

### useCalendarNav

导航 + 键盘支持。

```ts
const { prevMonth, nextMonth, prevYear, nextYear, selectDay, handleKeydown, goToToday } =
  useCalendarNav({
    currentYear,
    currentMonth,
    selectedYear,
    selectedMonth,
    selectedDate,
    allVisibleDays,
    emit,
  });
```

## Props

| Prop            | Type              | Default | 描述                  |
| --------------- | ----------------- | ------- | --------------------- |
| modelValue      | `string`          | `""`    | 选中日期 (YYYY-MM-DD) |
| events          | `CalendarEvent[]` | `[]`    | 事件列表              |
| minDate         | `string`          | `""`    | 最小可选日期          |
| maxDate         | `string`          | `""`    | 最大可选日期          |
| fullPage        | `boolean`         | `false` | 大日历模式            |
| maxEventsPerDay | `number`          | `3`     | 每日最大显示事件数    |

## 事件

| 事件              | 参数          | 描述     |
| ----------------- | ------------- | -------- |
| update:modelValue | `string`      | 日期变化 |
| change            | `Date`        | 日期变化 |
| date-click        | `CalendarDay` | 点击日期 |
| year-change       | `number`      | 年份变化 |
| month-change      | `number`      | 月份变化 |

## CalendarEvent

```ts
interface CalendarEvent {
  id?: string | number;
  date: string; // YYYY-MM-DD
  title: string;
  time?: string; // HH:mm (deprecated)
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  type?: "todo" | "event" | "deadline" | "reminder" | string;
  color?: string;
  completed?: boolean;
}
```
