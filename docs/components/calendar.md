<script setup>
import { ref } from 'vue'
import YdCalendar from '../../src/components/base/calendar/calendar.vue'

const selectedDate = ref('')
const selectedDateWithEvents = ref('')
const fullPageDate = ref('')
const fullPageDateWithEvents = ref('')

// 示例事件数据
const sampleEvents = [
  {
    id: 1,
    date: new Date().toISOString().split('T')[0],
    title: '团队周会',
    startTime: '10:00',
    endTime: '11:30',
    type: 'event',
    color: '#3b82f6',
  },
  {
    id: 2,
    date: new Date().toISOString().split('T')[0],
    title: '完成需求文档',
    startTime: '14:00',
    endTime: '16:00',
    type: 'todo',
    color: '#f59e0b',
    completed: false,
  },
  {
    id: 3,
    date: new Date().toISOString().split('T')[0],
    title: '提交代码审查',
    type: 'deadline',
    color: '#ef4444',
  },
  {
    id: 4,
    date: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    title: '产品评审会',
    startTime: '09:30',
    endTime: '10:30',
    type: 'event',
    color: '#3b82f6',
  },
  {
    id: 5,
    date: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
    title: '发布 v2.0 版本',
    startTime: '16:00',
    type: 'deadline',
    color: '#ef4444',
  },
]

function handleEventClick(event, day) {
  console.log('Event clicked:', event, day)
}

function handleShowMore(day, events) {
  console.log('Show more:', day, events)
}
</script>

# Calendar 日历

日历组件，支持小日历（日期选择器）和大日历（完整月视图）两种模式。

## 基本用法

### 小日历模式

:::demo

<div style="width: 320px;">
  <YdCalendar v-model="selectedDate" />
</div>

:::

### 大日历模式

:::demo

<YdCalendar v-model="fullPageDate" full-page />

:::

## 带事件标记

### 小日历 + 事件

日期下方的小圆点表示该日有事件。

:::demo

<div style="width: 320px;">
  <YdCalendar
    v-model="selectedDateWithEvents"
    :events="sampleEvents"
  />
</div>

:::

### 大日历 + 事件

:::demo

<div>
  <YdCalendar
    v-model="fullPageDateWithEvents"
    full-page
    :events="sampleEvents"
    :max-events-per-day="3"
    @event-click="handleEventClick"
    @show-more="handleShowMore"
  />
</div>

:::

## 自定义插槽

### 自定义事件渲染

:::demo

<div>
  <YdCalendar
    v-model="fullPageDateWithEvents"
    full-page
    :events="sampleEvents"
    :max-events-per-day="2"
  >
    <template #event="{ event }">
      <div style="display: flex; align-items: center; gap: 4px; width: 100%;">
        <span v-if="event.completed" style="color: #10b981; font-size: 12px;">✓</span>
        <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">{{ event.title }}</span>
        <span v-if="event.startTime" style="font-size: 11px; opacity: 0.7;">{{ event.startTime }}</span>
      </div>
    </template>
  </YdCalendar>
</div>

:::

## Props

| 属性名          | 类型              | 默认值    | 说明                                                                                     |
| --------------- | ----------------- | --------- | ---------------------------------------------------------------------------------------- |
| modelValue      | `string`          | `''`      | 绑定值 (选中日期 YYYY-MM-DD)                                                             |
| showFooter      | `boolean`         | `true`    | 是否显示底部 footer                                                                      |
| minDate         | `string`          | `''`      | 最小可选日期 (YYYY-MM-DD)                                                                |
| maxDate         | `string`          | `''`      | 最大可选日期 (YYYY-MM-DD)                                                                |
| locale          | `string`          | 跟随 i18n | 星期标签的 `Intl` 区域；缺省跟随当前 i18n 语言；非法 BCP-47 标签回落到该缺省值（不抛错） |
| events          | `CalendarEvent[]` | `[]`      | 事件/待办数据                                                                            |
| maxEventsPerDay | `number`          | `4`       | 每日最大显示事件数 (大日历模式)；非有限值或负数回落到 `4`                                |
| fullPage        | `boolean`         | `false`   | 是否全屏/大日历模式                                                                      |

## Events

| 事件名            | 参数                                          | 说明                        |
| ----------------- | --------------------------------------------- | --------------------------- |
| update:modelValue | `(value: string)`                             | 值变化                      |
| change            | `(date: Date)`                                | 日期变化                    |
| year-change       | `(year: number)`                              | 年份变化                    |
| month-change      | `(month: number)`                             | 月份变化                    |
| date-click        | `(day: CalendarDay)`                          | 点击日期                    |
| event-click       | `(event: CalendarEvent, day: CalendarDay)`    | 点击事件 (大日历模式)       |
| show-more         | `(day: CalendarDay, events: CalendarEvent[])` | 点击 "+N 更多" (大日历模式) |

## Slots

### 小日历模式

| 插槽名    | 说明           | 作用域                                                                     |
| --------- | -------------- | -------------------------------------------------------------------------- |
| header    | 自定义头部     | `{ year, month, view, prevYear, prevMonth, nextMonth, nextYear, goToday }` |
| date-cell | 自定义日期内容 | `{ day, events }`                                                          |
| footer    | 自定义底部     | -                                                                          |

### 大日历模式

| 插槽名      | 说明                 | 作用域                                                                     |
| ----------- | -------------------- | -------------------------------------------------------------------------- |
| header      | 自定义头部           | `{ year, month, view, prevYear, prevMonth, nextMonth, nextYear, goToday }` |
| day         | 自定义日期单元格内容 | `{ day, events }`                                                          |
| event       | 自定义单个事件渲染   | `{ event, day }`                                                           |
| week-number | 自定义周数显示       | `{ week, weekNumber }`                                                     |
| footer      | 自定义底部           | -                                                                          |

## CalendarEvent 类型

```typescript
interface CalendarEvent {
  id?: string | number;
  date: string; // YYYY-MM-DD
  title: string;
  startTime?: string; // HH:mm 开始时间
  endTime?: string; // HH:mm 结束时间
  type?: "todo" | "event" | "deadline" | "reminder" | string;
  color?: string;
  completed?: boolean;
  data?: Record<string, unknown>;
}
```

## CalendarDay 类型

```typescript
interface CalendarDay {
  date: Date;
  key: string;
  currentMonth: boolean;
  isSelected: boolean;
  isToday: boolean;
  isDisabled: boolean;
}
```

## 键盘导航

- `Arrow Left/Right/Up/Down` - 在日期间移动焦点
- `Enter` / `Space` - 选择日期

## 事件类型样式

| 类型     | 颜色 | 说明     |
| -------- | ---- | -------- |
| todo     | 橙色 | 待办事项 |
| event    | 蓝色 | 普通事件 |
| deadline | 红色 | 截止日期 |
| reminder | 绿色 | 提醒事项 |

## Composables

组件内部使用 3 个独立 composable：

### useCalendarGrid

日期网格计算（42 天小日历 / 6 周大日历）。

```ts
import { useCalendarGrid } from "yd-admin/base/calendar/use-calendar-grid";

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

事件管理 + 格式化 + 圆点计算。

```ts
import { useCalendarEvents } from "yd-admin/base/calendar/use-calendar-events";

const { getEventsForDay, formatEventTime, getEventDots, getVisibleEvents, getHiddenEventsCount } =
  useCalendarEvents(
    events, // Ref<CalendarEvent[]>
    maxEventsPerDay, // Ref<number> (default 4；非有限值/负数按 4 处理)
  );
```

### useCalendarNav

导航 + 键盘支持。

```ts
import { useCalendarNav } from "yd-admin/base/calendar/use-calendar-nav";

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

## 事件

| 事件              | 参数                                          | 说明                                     |
| ----------------- | --------------------------------------------- | ---------------------------------------- |
| update:modelValue | `(value: string)`                             | 选中日期变化（v-model 通道，YYYY-MM-DD） |
| change            | `(date: Date)`                                | 选中日期变化                             |
| year-change       | `(year: number)`                              | 切换年份                                 |
| month-change      | `(month: number)`                             | 切换月份                                 |
| date-click        | `(day: CalendarDay)`                          | 点击日期单元格                           |
| event-click       | `(event: CalendarEvent, day: CalendarDay)`    | 点击日期上的事件条                       |
| show-more         | `(day: CalendarDay, events: CalendarEvent[])` | 点击「更多」展开当日被折叠的事件         |

## 插槽

| 插槽名      | 说明                                                                                            |
| ----------- | ----------------------------------------------------------------------------------------------- |
| header      | 替换整个头部；作用域 `{ year, month, view, prevYear, prevMonth, nextMonth, nextYear, goToday }` |
| date-cell   | 小日历模式下每个日期格的附加内容；作用域 `{ day, events }`                                      |
| day         | 大日历模式下每个日期格的内容；作用域 `{ day, events }`，不传时渲染默认事件条                    |
| event       | 单条事件的内容；作用域 `{ event, day }`                                                         |
| week-number | 大日历模式下的周序号；作用域 `{ week, weekNumber }`                                             |
| footer      | 底部区域；作用域 `{ goToday, currentYear, currentMonth }`                                       |

## 方法

通过组件 `ref` 调用。

| 方法名    | 签名         | 说明             |
| --------- | ------------ | ---------------- |
| prevYear  | `() => void` | 上一年并切回日历 |
| nextYear  | `() => void` | 下一年并切回日历 |
| prevMonth | `() => void` | 上一月并切回日历 |
| nextMonth | `() => void` | 下一月并切回日历 |
| goToToday | `() => void` | 跳转到今天       |
