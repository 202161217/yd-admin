<template>
  <div :class="[b(), { [e('--full')]: fullPage }]">
    <!-- Screen reader announcements -->
    <div :class="e('sr-only')" aria-live="polite" aria-atomic="true">
      {{ currentYear }}{{ t("datePicker.year") }}{{ currentMonth + 1 }}{{ t("datePicker.month") }}
    </div>

    <!-- Header -->
    <div :class="e('header')">
      <slot
        name="header"
        :year="currentYear"
        :month="currentMonth"
        :view="view"
        :prev-year="prevYear"
        :prev-month="prevMonth"
        :next-month="nextMonth"
        :next-year="nextYear"
        :go-today="goToToday"
      >
        <div :class="e('header-left')">
          <button
            type="button"
            :class="e('nav-btn')"
            :aria-label="t('calendar.prevYear')"
            @click="prevYear"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path d="M11 17l-5-5 5-5M18 17l-5-5 5-5" />
            </svg>
          </button>
          <button
            type="button"
            :class="e('nav-btn')"
            :aria-label="t('calendar.prevMonth')"
            @click="prevMonth"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
        </div>
        <div :class="e('header-title')">
          <span :class="e('year')" @click="view = 'year'"
            >{{ currentYear }}{{ t("datePicker.year") }}</span
          >
          <span :class="e('month')" @click="view = 'month'">{{
            t(`datePicker.month${currentMonth + 1}`)
          }}</span>
        </div>
        <div :class="e('header-right')">
          <button type="button" :class="e('today-btn')" @click="goToToday">
            {{ t("datePicker.today") }}
          </button>
          <button
            type="button"
            :class="e('nav-btn')"
            :aria-label="t('calendar.nextMonth')"
            @click="nextMonth"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
          <button
            type="button"
            :class="e('nav-btn')"
            :aria-label="t('calendar.nextYear')"
            @click="nextYear"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path d="M13 17l5-5-5-5M6 17l5-5-5-5" />
            </svg>
          </button>
        </div>
      </slot>
    </div>

    <!-- Year View -->
    <div
      v-if="view === 'year'"
      :class="e('view')"
      role="listbox"
      :aria-label="t('calendar.selectYear')"
    >
      <div :class="e('year-grid')">
        <button
          type="button"
          v-for="y in yearList"
          :key="y"
          :class="[
            e('year-cell'),
            {
              [e('year-cell--selected')]: selectedYear === y,
              [e('year-cell--current')]: y === currentYear,
            },
          ]"
          role="option"
          :aria-selected="selectedYear === y"
          @click="selectYear(y)"
        >
          {{ y }}
        </button>
      </div>
    </div>

    <!-- Month View (picker) -->
    <div
      v-else-if="view === 'month'"
      :class="e('view')"
      role="listbox"
      :aria-label="t('calendar.selectMonth')"
    >
      <div :class="e('month-grid')">
        <button
          type="button"
          v-for="(_, i) in months"
          :key="i"
          :class="[
            e('month-cell'),
            {
              [e('month-cell--selected')]: selectedYear === currentYear && selectedMonth === i,
              [e('month-cell--current')]:
                i === new Date().getMonth() && currentYear === new Date().getFullYear(),
            },
          ]"
          role="option"
          :aria-selected="selectedYear === currentYear && selectedMonth === i"
          @click="selectMonth(i)"
        >
          {{ t(`datePicker.month${i + 1}`) }}
        </button>
      </div>
    </div>

    <!-- ==================== 小日历模式 ==================== -->
    <div v-else-if="!fullPage" :class="e('mini')">
      <!-- Weekday headers -->
      <div :class="e('weekdays')" role="row">
        <span
          v-for="(w, i) in weekdays"
          :key="i"
          :class="{ [e('weekend')]: i === 0 || i === 6 }"
          role="columnheader"
        >
          {{ w }}
        </span>
      </div>
      <!-- Days grid -->
      <div
        :class="e('days')"
        role="grid"
        :aria-label="t('datePicker.yearMonth', { year: currentYear, month: currentMonth + 1 })"
      >
        <div
          v-for="day in calendarDays"
          :key="day.key"
          :class="[
            e('day'),
            {
              [e('day--other')]: !day.currentMonth,
              [e('day--today')]: day.isToday,
              [e('day--selected')]: day.isSelected,
              [e('day--disabled')]: day.isDisabled,
              [e('day--weekend')]: isWeekend(day.date),
            },
          ]"
          :style="{ pointerEvents: day.isDisabled ? 'none' : 'auto' }"
          role="gridcell"
          :aria-selected="day.isSelected"
          :aria-disabled="day.isDisabled"
          :aria-label="`${t('calendar.dateFormat', { year: day.date.getFullYear(), month: day.date.getMonth() + 1, day: day.date.getDate() })}${day.isToday ? t('calendar.todaySuffix') : ''}`"
          tabindex="0"
          :data-day-key="day.key"
          @click="selectDay(day)"
          @keydown="handleKeydown($event, day)"
        >
          <!-- 日期数字 -->
          <span :class="e('day-number')">{{ day.date.getDate() }}</span>
          <!-- 事件指示点 -->
          <div v-if="getEventsForDay(day.date).length > 0" :class="e('dots')">
            <span
              v-for="(dot, idx) in getEventDots(day.date)"
              :key="idx"
              :class="e('dot')"
              :style="{ background: dot.color }"
            />
          </div>
          <!-- 默认插槽 (自定义日期内容) -->
          <slot name="date-cell" :day="day" :events="getEventsForDay(day.date)"> </slot>
        </div>
      </div>
    </div>

    <!-- ==================== 大日历模式 ==================== -->
    <div v-else :class="e('full')">
      <!-- Weekday headers -->
      <div :class="e('weekday-row')" role="row">
        <div :class="e('weekday-cell')" role="columnheader">{{ t("calendar.week") }}</div>
        <div
          v-for="(w, i) in weekdays"
          :key="i"
          :class="[e('weekday-cell'), { [e('weekday-cell--weekend')]: i === 0 || i === 6 }]"
          role="columnheader"
        >
          {{ w }}
        </div>
      </div>
      <!-- Day rows -->
      <div
        :class="e('body')"
        role="grid"
        :aria-label="t('datePicker.yearMonth', { year: currentYear, month: currentMonth + 1 })"
      >
        <div
          v-for="(week, weekIndex) in calendarWeeks"
          :key="weekIndex"
          :class="e('week-row')"
          role="row"
        >
          <!-- Week number -->
          <div :class="e('week-number')" role="rowheader">
            <slot
              name="week-number"
              :week="week"
              :week-number="getWeekNumber(week[0]?.date ?? new Date())"
            >
              {{ getWeekNumber(week[0]?.date ?? new Date()) }}
            </slot>
          </div>
          <!-- Day cells -->
          <div
            v-for="day in week"
            :key="day.key"
            :class="[
              e('day-cell'),
              {
                [e('day-cell--other')]: !day.currentMonth,
                [e('day-cell--today')]: day.isToday,
                [e('day-cell--selected')]: day.isSelected,
                [e('day-cell--weekend')]: isWeekend(day.date),
              },
            ]"
            role="gridcell"
            :aria-selected="day.isSelected"
            :aria-label="`${t('calendar.dateFormat', { year: day.date.getFullYear(), month: day.date.getMonth() + 1, day: day.date.getDate() })}${day.isToday ? t('calendar.todaySuffix') : ''}`"
            tabindex="0"
            :data-day-key="day.key"
            @click="selectDay(day)"
            @keydown="handleKeydown($event, day)"
          >
            <!-- Day header (date number) -->
            <div :class="e('day-header')">
              <span :class="e('day-number')">{{ day.date.getDate() }}</span>
              <span v-if="day.isToday" :class="e('today-badge')">{{
                t("calendar.todayBadge")
              }}</span>
            </div>
            <!-- Events/Todos container -->
            <div :class="e('day-events')">
              <slot name="day" :day="day" :events="getEventsForDay(day.date)">
                <template v-if="getEventsForDay(day.date).length > 0">
                  <div
                    v-for="(event, eventIndex) in getVisibleEvents(day.date)"
                    :key="eventIndex"
                    :class="[
                      e('event'),
                      e(`event--${event.type || 'default'}`),
                      { [e('event--completed')]: event.completed },
                    ]"
                    :style="event.color ? { borderLeftColor: event.color } : undefined"
                    @click.stop="handleEventClick(event, day)"
                  >
                    <slot name="event" :event="event" :day="day">
                      <span :class="e('event-title')">{{ event.title }}</span>
                      <span v-if="formatEventTime(event)" :class="e('event-time')">{{
                        formatEventTime(event)
                      }}</span>
                    </slot>
                  </div>
                  <div
                    v-if="getHiddenEventsCount(day.date) > 0"
                    :class="e('more-events')"
                    @click.stop="handleShowMore(day)"
                  >
                    {{ t("calendar.moreEvents", { count: getHiddenEventsCount(day.date) }) }}
                  </div>
                </template>
              </slot>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <div v-if="showFooter || $slots.footer" :class="e('footer')">
      <slot
        name="footer"
        :go-today="goToToday"
        :current-year="currentYear"
        :current-month="currentMonth"
      >
        <button type="button" :class="e('footer-today-btn')" @click="goToToday">
          {{ t("calendar.backToToday") }}
        </button>
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./calendar.css";
import { ref, computed, toRef, watch } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { safeIntlLocale } from "../../../locales/index.js";
import type { CalendarEvent, CalendarDay } from "./types";
import { getWeekNumber, isWeekend, parseDate } from "../../../utils/date";
import { useCalendarGrid } from "../../../composables/use-calendar-grid";
import { useCalendarEvents } from "./use-calendar-events";
import { useCalendarNav } from "./use-calendar-nav";

defineOptions({ name: "YdCalendar" });

const ns = useNamespace("yd-calendar");
const { b, e } = ns;
const { t } = useI18nSafe();

interface Props {
  /** 绑定值 (选中日期 YYYY-MM-DD) */
  modelValue?: string;
  /** 是否显示底部 footer */
  showFooter?: boolean;
  /** 最小可选日期 */
  minDate?: string;
  /** 最大可选日期 */
  maxDate?: string;
  /** 语言环境；缺省跟随当前 i18n 语言 */
  locale?: string;
  /** 事件/待办数据 */
  events?: CalendarEvent[];
  /** 每日最大显示事件数 (大日历模式, 超出显示 +N 更多) */
  maxEventsPerDay?: number;
  /** 是否全屏/大日历模式 */
  fullPage?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  showFooter: true,
  minDate: "",
  maxDate: "",
  locale: undefined,
  events: () => [],
  maxEventsPerDay: 4,
  fullPage: false,
});
const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
  (e: "change", date: Date): void;
  (e: "year-change", year: number): void;
  (e: "month-change", month: number): void;
  (e: "date-click", day: CalendarDay): void;
  (e: "event-click", event: CalendarEvent, day: CalendarDay): void;
  (e: "show-more", day: CalendarDay, events: CalendarEvent[]): void;
}>();

// View state
const view = ref<"calendar" | "year" | "month">("calendar");
const selectedYear = ref(new Date().getFullYear());
const selectedMonth = ref(new Date().getMonth());
const selectedDate = ref<Date | null>(null);
const currentYear = ref(new Date().getFullYear());
const currentMonth = ref(new Date().getMonth());

// Months & Weekdays
const months = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];
const weekdays = computed(() => {
  // 月份标题走 t()，星期若固定 zh-CN 会中英混排；缺省跟随当前 i18n 语言（五审 E）
  // ⚠️ 必须过 safeIntlLocale：非法标签（`en_US` / 空串）会让 Intl 构造器在**渲染期**
  // 抛 RangeError，整个日历白屏。formatter 提到循环外，7 次格式化复用一个实例。
  const formatter = new Intl.DateTimeFormat(safeIntlLocale(props.locale), { weekday: "short" });
  return Array.from({ length: 7 }, (_, i) => formatter.format(new Date(2024, 0, 7 + i)));
});

const yearList = computed(() => {
  const years: number[] = [];
  for (let y = currentYear.value - 6; y <= currentYear.value + 5; y++) {
    years.push(y);
  }
  return years;
});

// Composables
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 下游（useCalendarEvents）统一读这一份非空视图。
const eventsRef = computed<CalendarEvent[]>(() => props.events ?? []);
const maxEventsPerDayRef = toRef(props, "maxEventsPerDay");
const fullPageRef = toRef(props, "fullPage");
const minDateRef = toRef(props, "minDate");
const maxDateRef = toRef(props, "maxDate");

const { calendarDays, calendarWeeks, allVisibleDays } = useCalendarGrid({
  currentYear,
  currentMonth,
  selectedDate,
  minDate: minDateRef,
  maxDate: maxDateRef,
  fullPage: fullPageRef,
});

const { getEventsForDay, formatEventTime, getEventDots, getVisibleEvents, getHiddenEventsCount } =
  useCalendarEvents(eventsRef, maxEventsPerDayRef);

const {
  prevYear: _prevYear,
  nextYear: _nextYear,
  prevMonth: _prevMonth,
  nextMonth: _nextMonth,
  selectYear: _selectYear,
  selectMonth: _selectMonth,
  selectDay,
  handleKeydown,
  goToToday,
} = useCalendarNav({
  currentYear,
  currentMonth,
  selectedYear,
  selectedMonth,
  selectedDate,
  allVisibleDays,
  emit: emit as (event: string, ...args: unknown[]) => void,
});

// Wrap nav functions to keep view state in sync
function prevYear() {
  _prevYear();
  view.value = "calendar";
}
function nextYear() {
  _nextYear();
  view.value = "calendar";
}
function prevMonth() {
  _prevMonth();
  view.value = "calendar";
}
function nextMonth() {
  _nextMonth();
  view.value = "calendar";
}
function selectYear(y: number) {
  _selectYear(y);
  view.value = "month";
}
function selectMonth(m: number) {
  _selectMonth(m);
  view.value = "calendar";
}

function handleEventClick(event: CalendarEvent, day: CalendarDay) {
  emit("event-click", event, day);
}

function handleShowMore(day: CalendarDay) {
  const events = getEventsForDay(day.date);
  emit("show-more", day, events);
}

// Init from modelValue
if (props.modelValue) {
  const d = parseDate(props.modelValue);
  if (d) {
    selectedDate.value = d;
    selectedYear.value = d.getFullYear();
    selectedMonth.value = d.getMonth();
    currentYear.value = d.getFullYear();
    currentMonth.value = d.getMonth();
  }
}

// Watch for external modelValue changes
watch(
  () => props.modelValue,
  (val) => {
    if (!val) {
      selectedDate.value = null;
      return;
    }
    const d = parseDate(val);
    if (d) {
      selectedDate.value = d;
      currentYear.value = d.getFullYear();
      currentMonth.value = d.getMonth();
    }
  },
);

// Expose methods
defineExpose({
  prevYear,
  nextYear,
  prevMonth,
  nextMonth,
  goToToday,
});
</script>
