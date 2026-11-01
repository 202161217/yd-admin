<template>
  <div
    :class="cn('yd-date-range', `yd-date-range--${resolvedSize}`)"
    ref="triggerRef"
    tabindex="0"
    @click="togglePanel"
    @keydown="handleKeydown"
  >
    <input
      :class="e('input')"
      :value="displayValue"
      :placeholder="Array.isArray(placeholder) ? placeholder.join(' ~ ') : placeholder"
      :disabled="disabled"
      readonly
      role="combobox"
      :aria-expanded="visible"
      aria-haspopup="dialog"
    />
    <YdIcon :class="e('icon')" name="calendar" :size="16" />
    <Teleport to="body">
      <div v-if="visible" :class="e('panel')" :style="panelStyle" @click.stop>
        <div :class="e('panels')">
          <!-- Left panel -->
          <div :class="e('panel-side')">
            <div :class="e('header')">
              <button @click.stop="prevLeftMonth">‹</button>
              <span
                >{{ leftYear }}{{ t("datePicker.year") }}{{ leftMonth + 1
                }}{{ t("datePicker.month") }}</span
              >
              <span />
            </div>
            <div :class="e('weekdays')">
              <span v-for="(d, idx) in weekdays" :key="idx">{{ d }}</span>
            </div>
            <div :class="e('days')">
              <button
                v-for="day in leftCalendarDays"
                :key="day.date.getTime()"
                :class="[
                  e('day'),
                  {
                    [e('day--other')]: !day.current,
                    [e('day--in-range')]: day.inRange,
                    [e('day--start')]: day.isStart,
                    [e('day--end')]: day.isEnd,
                    [e('day--today')]: day.today,
                  },
                ]"
                :disabled="!day.current || day.disabled"
                @click.stop="selectDate(day)"
                @mouseenter="hoverDate = formatDate(day.date)"
                @mouseleave="hoverDate = ''"
              >
                {{ day.date.getDate() }}
              </button>
            </div>
          </div>
          <!-- Right panel -->
          <div :class="e('panel-side')">
            <div :class="e('header')">
              <span />
              <span
                >{{ rightYear }}{{ t("datePicker.year") }}{{ rightMonth + 1
                }}{{ t("datePicker.month") }}</span
              >
              <button @click.stop="nextRightMonth">›</button>
            </div>
            <div :class="e('weekdays')">
              <span v-for="(d, idx) in weekdays" :key="idx">{{ d }}</span>
            </div>
            <div :class="e('days')">
              <button
                v-for="day in rightCalendarDays"
                :key="day.date.getTime()"
                :class="[
                  e('day'),
                  {
                    [e('day--other')]: !day.current,
                    [e('day--in-range')]: day.inRange,
                    [e('day--start')]: day.isStart,
                    [e('day--end')]: day.isEnd,
                    [e('day--today')]: day.today,
                  },
                ]"
                :disabled="!day.current || day.disabled"
                @click.stop="selectDate(day)"
                @mouseenter="hoverDate = formatDate(day.date)"
                @mouseleave="hoverDate = ''"
              >
                {{ day.date.getDate() }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./date-range-picker.css";
import { computed, inject, onUnmounted, ref } from "vue";
import { cn } from "../../../utils/core";
import { formatDate } from "../../../utils/date";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import { useDropdownPosition } from "../../../composables/use-dropdown-position";
import { onEvent } from "../../../utils/event-registry";
import { Z_INDEX } from "../../../styles/tokens";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
import YdIcon from "../icon/icon.vue";
import { t, tArray } from "../../../locales/index.js";
const { e } = useNamespace("yd-date-range");

defineOptions({ name: "YdDateRangePicker" });

interface Props {
  modelValue?: [string, string];
  placeholder?: string | string[];
  disabled?: boolean;
  locale?: string;
  minDate?: string;
  maxDate?: string;
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => ["", ""],
  placeholder: t("datePicker.rangePlaceholderText"),
  disabled: false,
  locale: undefined,
  minDate: "",
  maxDate: "",
  size: undefined,
});

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const weekdays = computed(() => {
  const locale = props.locale || "zh-CN";
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(2024, 0, 7 + i);
    return new Intl.DateTimeFormat(locale, { weekday: "short" }).format(d);
  });
});

interface Emits {
  (e: "update:modelValue", value: [string, string]): void;
  (e: "change", value: [string, string]): void;
}

const emit = defineEmits<Emits>();
const visible = ref(false);
const triggerRef = ref<HTMLElement>();
const selecting = ref<"start" | "end">("start");
const tempStart = ref("");
const tempEnd = ref("");
const hoverDate = ref("");
const now = new Date();
const leftYear = ref(now.getFullYear());
const leftMonth = ref(now.getMonth());

const rightYear = computed(() => {
  if (leftMonth.value === 11) return leftYear.value + 1;
  return leftYear.value;
});
const rightMonth = computed(() => (leftMonth.value === 11 ? 0 : leftMonth.value + 1));

const displayValue = computed(() => {
  const s = props.modelValue[0];
  const ed = props.modelValue[1];
  if (s && ed) return `${s} ~ ${ed}`;
  // ⚠️ 数组型语言项不能走 t()（t() 返回 string，对数组会回落成 key 原文），
  //    下标取值会拿到 key 字符串的某个字符 —— 必须用 tArray()
  if (s) return `${s} ~ ${tArray("datePicker.rangePlaceholder")[1] ?? ""}`;
  return "";
});

// 浮层定位统一走 useDropdownPosition（2026-11-02），补上「下方空间不足自动上翻」。
//
// ⚠️ 与 date-picker 的差异：本组件在**滚动时直接关闭面板**（下方 `unsubscribeScroll`），
//    因为区间选择面板较宽，跟随滚动重定位的体验不如关闭。这个语义保持不变；
//    useDropdownPosition 的 scroll 监听只负责翻转判断，面板关闭后其 updatePosition
//    会因 `visibleRef` 为 false 而早退，两者不冲突。
const { style: panelStyle } = useDropdownPosition({
  targetRef: triggerRef,
  visibleRef: visible,
  offset: 4,
  zIndex: Z_INDEX.OVERLAY,
});

function parseDate(s: string) {
  if (!s) return null;
  const parts = s.split("-").map(Number);
  const y = parts[0];
  const m = parts[1];
  const d = parts[2];
  if (y === undefined || m === undefined || d === undefined) return null;
  return new Date(y, m - 1, d);
}
function isToday(d: Date) {
  const t = new Date();
  return (
    d.getFullYear() === t.getFullYear() &&
    d.getMonth() === t.getMonth() &&
    d.getDate() === t.getDate()
  );
}

type CalendarDay = {
  date: Date;
  current: boolean;
  inRange: boolean;
  isStart: boolean;
  isEnd: boolean;
  today: boolean;
  disabled: boolean;
};

function buildCalendarDays(year: number, month: number): CalendarDay[] {
  const days: CalendarDay[] = [];
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startDay = firstDay.getDay();
  const s = parseDate(tempStart.value);
  const ed = parseDate(tempEnd.value);
  const h = parseDate(hoverDate.value);
  const rangeMin = s && (ed || h) ? (s < (ed || h)! ? s : (ed || h)!) : null;
  const rangeMax = s && (ed || h) ? (s < (ed || h)! ? (ed || h)! : s) : null;
  const propMin = parseDate(props.minDate);
  const propMax = parseDate(props.maxDate);

  function isDisabled(date: Date): boolean {
    if (propMin && date < propMin) return true;
    if (propMax && date > propMax) return true;
    return false;
  }

  for (let i = startDay - 1; i >= 0; i--) {
    const d = new Date(year, month, -i);
    days.push({
      date: d,
      current: false,
      inRange: !!(rangeMin && rangeMax && d > rangeMin && d < rangeMax),
      isStart: s ? formatDate(d) === tempStart.value : false,
      isEnd: ed ? formatDate(d) === tempEnd.value : false,
      today: isToday(d),
      disabled: isDisabled(d),
    });
  }
  for (let i = 1; i <= lastDay.getDate(); i++) {
    const d = new Date(year, month, i);
    days.push({
      date: d,
      current: true,
      inRange: !!(rangeMin && rangeMax && d > rangeMin && d < rangeMax),
      isStart: s ? formatDate(d) === tempStart.value : false,
      isEnd: ed ? formatDate(d) === tempEnd.value : false,
      today: isToday(d),
      disabled: isDisabled(d),
    });
  }
  const remaining = 42 - days.length;
  for (let i = 1; i <= remaining; i++) {
    const d = new Date(year, month + 1, i);
    days.push({
      date: d,
      current: false,
      inRange: !!(rangeMin && rangeMax && d > rangeMin && d < rangeMax),
      isStart: false,
      isEnd: false,
      today: isToday(d),
      disabled: isDisabled(d),
    });
  }
  return days;
}

const leftCalendarDays = computed(() => buildCalendarDays(leftYear.value, leftMonth.value));
const rightCalendarDays = computed(() => buildCalendarDays(rightYear.value, rightMonth.value));

function selectDate(day: { date: Date; disabled?: boolean }) {
  if (day.disabled) return;
  const dateStr = formatDate(day.date);
  if (selecting.value === "start") {
    tempStart.value = dateStr;
    tempEnd.value = "";
    selecting.value = "end";
  } else {
    const start = parseDate(tempStart.value)!;
    if (day.date < start) {
      tempStart.value = dateStr;
      tempEnd.value = formatDate(start);
    } else {
      tempEnd.value = dateStr;
    }
    emit("update:modelValue", [tempStart.value, tempEnd.value]);
    emit("change", [tempStart.value, tempEnd.value]);
    visible.value = false;
    selecting.value = "start";
  }
}

function togglePanel() {
  if (!props.disabled) {
    visible.value = !visible.value;
    if (visible.value) {
      tempStart.value = props.modelValue[0] || "";
      tempEnd.value = props.modelValue[1] || "";
      selecting.value =
        props.modelValue[0] && props.modelValue[1]
          ? "start"
          : props.modelValue[0]
            ? "end"
            : "start";
      if (tempStart.value) {
        const d = parseDate(tempStart.value);
        if (d) {
          leftYear.value = d.getFullYear();
          leftMonth.value = d.getMonth();
        }
      }
    }
  }
}

function prevLeftMonth() {
  if (leftMonth.value === 0) {
    leftMonth.value = 11;
    leftYear.value--;
  } else leftMonth.value--;
}

function nextRightMonth() {
  if (leftMonth.value === 11) {
    leftMonth.value = 0;
    leftYear.value++;
  } else leftMonth.value++;
}

function handleClickOutside(event: MouseEvent) {
  if (triggerRef.value && !triggerRef.value.contains(event.target as Node)) visible.value = false;
}
const unsubscribeClick = onEvent("click", handleClickOutside as (e: Event) => void);
const unsubscribeScroll = onEvent("scroll", () => {
  if (visible.value) visible.value = false;
});
function handleKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" && visible.value) {
    visible.value = false;
    e.stopPropagation();
  } else if (e.key === "ArrowDown" && !visible.value) {
    visible.value = true;
    e.preventDefault();
  }
}
onUnmounted(() => {
  unsubscribeClick();
  unsubscribeScroll();
});
</script>
