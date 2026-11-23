<template>
  <div :class="cn('yd-date-picker', `yd-date-picker--${resolvedSize}`)" ref="triggerRef">
    <input
      :id="mergedId"
      v-bind="formItemContext?.errorAriaAttrs?.value"
      :class="e('input')"
      :value="displayValue"
      :placeholder="placeholder || t('datePicker.placeholder')"
      :disabled="isDisabled"
      readonly
      tabindex="0"
      role="combobox"
      :aria-expanded="visible"
      aria-haspopup="dialog"
      :aria-controls="visible ? panelId : undefined"
      :aria-label="formItemContext?.labelId ? undefined : t('datePicker.placeholder')"
      @click.stop="togglePicker"
      @keydown="handleKeydown"
    />
    <YdIcon :class="e('icon')" name="calendar" :size="16" @click.stop="togglePicker" />
    <Teleport to="body">
      <div
        v-if="visible"
        ref="panelRef"
        :id="panelId"
        :class="e('panel')"
        role="dialog"
        :aria-label="t('datePicker.placeholder')"
        :style="panelStyle"
        @click.stop
      >
        <!-- Year selection -->
        <div v-if="view === 'year'" :class="e('view')">
          <div :class="e('view-header')">
            <button
              type="button"
              :aria-label="t('datePicker.previousYearRange')"
              @click.stop="prevYearRange"
            >
              ‹‹
            </button>
            <span>{{ yearRangeStart }} - {{ yearRangeEnd }}</span>
            <button
              type="button"
              :aria-label="t('datePicker.nextYearRange')"
              @click.stop="nextYearRange"
            >
              ››
            </button>
          </div>
          <div :class="e('years')">
            <button
              type="button"
              v-for="y in yearRange"
              :key="y"
              :class="[e('year'), { [e('year--selected')]: selectedYear === y }]"
              @click.stop="selectYear(y)"
            >
              {{ y }}
            </button>
          </div>
        </div>
        <!-- Month selection -->
        <div v-else-if="view === 'month'" :class="e('view')">
          <div :class="e('view-header')">
            <button
              type="button"
              :aria-label="t('datePicker.selectYear')"
              @click.stop="view = 'year'"
            >
              {{ selectedYear }}
            </button>
          </div>
          <div :class="e('months')">
            <button
              type="button"
              v-for="(m, i) in months"
              :key="i"
              :class="[e('month'), { [e('month--selected')]: selectedMonth === i }]"
              @click.stop="selectMonth(i)"
            >
              {{ m }}
            </button>
          </div>
        </div>
        <!-- Date selection -->
        <div v-else :class="e('view')">
          <div :class="e('header')">
            <button
              type="button"
              :aria-label="t('datePicker.previousMonth')"
              @click.stop="prevMonth"
            >
              ‹
            </button>
            <span @click.stop="view = 'year'" role="button" tabindex="0" style="cursor: pointer">{{
              t("datePicker.yearMonth", { year: currentYear, month: currentMonth + 1 })
            }}</span>
            <button type="button" :aria-label="t('datePicker.nextMonth')" @click.stop="nextMonth">
              ›
            </button>
          </div>
          <div :class="e('weekdays')">
            <span v-for="(d, idx) in weekdays" :key="idx">{{ d }}</span>
          </div>
          <div :class="e('days')">
            <button
              type="button"
              v-for="(day, idx) in calendarDays"
              :key="day.date.getTime()"
              :class="[
                e('day'),
                {
                  [e('day--other')]: !day.currentMonth,
                  [e('day--selected')]: day.isSelected,
                  [e('day--today')]: day.isToday,
                  [e('day--focused')]: idx === focusedDate && day.currentMonth,
                },
              ]"
              :tabindex="idx === focusedDate && day.currentMonth ? 0 : -1"
              :disabled="!day.currentMonth"
              @click.stop="selectDate(day)"
            >
              {{ day.date.getDate() }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./date-picker.css";
import { computed, inject, onUnmounted, ref, useAttrs, useId } from "vue";
import { cn } from "../../../utils/core";
import { formatDate } from "../../../utils/date";
import { useNamespace } from "../../../composables/use-namespace";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
import { useDismissOnEscape } from "../../../composables/use-dismiss-on-escape";
import { useConfig } from "../../../composables/use-config";
import { useDropdownPosition } from "../../../composables/use-dropdown-position";
import { Z_INDEX } from "../../../styles/tokens";
import { useCalendarGrid } from "../../../composables/use-calendar-grid";
import { onEvent } from "../../../utils/event-registry";
import { restoreFocusFromPanel } from "../../../utils/restore-focus";
import { t, safeIntlLocale } from "../../../locales";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import YdIcon from "../icon/icon.vue";
const { e } = useNamespace("yd-date-picker");

defineOptions({ name: "YdDatePicker" });

interface Props {
  modelValue?: string;
  placeholder?: string;
  disabled?: boolean;
  type?: "date" | "month" | "year";
  locale?: string;
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  placeholder: "",
  disabled: false,
  type: "date",
  locale: undefined,
  size: undefined,
});

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const attrs = useAttrs();

// —— 消费 Form disabled ——
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);

// —— 自动绑定 FormItem 的 inputId ——
const mergedId = computed<string | undefined>(() => {
  if (attrs.id !== undefined && attrs.id !== null) return String(attrs.id);
  return formItemContext?.inputId;
});

const { size: configSize } = useConfig();

/**
 * 日期面板的 DOM id（`aria-controls` 的目标）。
 * 面板在 Teleport 之后才挂载，关闭时必须撤销 `aria-controls` —— 指向未渲染的 id
 * 是悬空引用，读屏会读到一个空区域。
 */
const a11yUid = useId();
const panelId = computed(() => `yd-date-picker-panel-${a11yUid}`);
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const weekdays = computed(() => {
  // 未显式传 locale 时跟随当前 i18n 语言：月份标题走 t()，星期若固定 zh-CN 会出现
  // 中英混排。computed 内读 locale ref 天然响应式（五审 E）
  // ⚠️ 必须过 safeIntlLocale：非法标签在**渲染期**抛 RangeError 会让整个选择器白屏。
  // Generate weekday labels starting from Sunday
  const formatter = new Intl.DateTimeFormat(safeIntlLocale(props.locale), { weekday: "short" });
  return Array.from({ length: 7 }, (_, i) => formatter.format(new Date(2024, 0, 7 + i))); // Jan 7, 2024 is a Sunday
});

interface Emits {
  (e: "update:modelValue", value: string): void;
  (e: "change", value: string): void;
}

const emit = defineEmits<Emits>();
const visible = ref(false);
const panelRef = ref<HTMLElement>();

/**
 * 关闭面板。焦点若正在面板内（按 Escape / 选中日期后都会如此），把它还给触发器 ——
 * 面板被 `v-if` 卸载后浏览器会把 `activeElement` 复位成 `<body>`，键盘用户丢失位置。
 * 判断必须在置 `visible=false` **之前**做：那之后面板已从 DOM 移除，`contains` 恒假。
 * 点击页面别处关闭时焦点已移走，这里不会抢。
 */
function closePanel() {
  restoreFocusFromPanel(panelRef.value, triggerRef.value?.querySelector("input"));
  visible.value = false;
}
// 下拉独立成层：宿主弹层内按 Escape 只关下拉（五审 H）
const escapeLayer = useEscapeLayer(() => visible.value);
/**
 * 面板走 `Teleport to="body"`，焦点落进面板后（日历里全是真实 `<button>`）
 * 事件不经过触发器上的 `@keydown` —— 补 document 级兜底，否则 Escape 关不掉。
 * 两条路径共用 `escapeLayer.claim` 的事件级去重，不会重复关闭。
 */
useDismissOnEscape(
  () => visible.value,
  (event) => {
    event.preventDefault();
    closePanel();
  },
  escapeLayer.isTopmost,
);
const triggerRef = ref<HTMLElement>();
const view = ref<"date" | "month" | "year">("date");
const focusedDate = ref(0); // Index of focused day in calendarDays
const now = new Date();
const currentYear = ref(now.getFullYear());
const currentMonth = ref(now.getMonth());
const selectedYear = ref(now.getFullYear());
const selectedMonth = ref(now.getMonth());
const yearRangeStart = ref(Math.floor(now.getFullYear() / 12) * 12);

const yearRange = computed(() => Array.from({ length: 12 }, (_, i) => yearRangeStart.value + i));
const yearRangeEnd = computed(() => yearRangeStart.value + 11);
const months = computed(() => Array.from({ length: 12 }, (_, i) => t(`datePicker.month${i + 1}`)));

const displayValue = computed(() => {
  if (!props.modelValue) return "";
  if (props.type === "year") return `${props.modelValue}${t("datePicker.year")}`;
  if (props.type === "month") return props.modelValue;
  return props.modelValue;
});

// 浮层定位统一走 useDropdownPosition（2026-11-02）。
//
// 此前是手写：`panelStyle` computed 读 `getBoundingClientRect()` + 一个
// `positionKey` 计数器 hack（滚动时 `positionKey++` 强制重算），并且**没有
// 「下方空间不足自动上翻」**能力 —— 面板在视口底部会被裁掉。
// useDropdownPosition 已内置翻转逻辑与 scroll/resize 订阅（select/cascader/
// tree-select/auto-complete 四个组件都在用），这里直接复用。
const { style: panelStyle } = useDropdownPosition({
  targetRef: triggerRef,
  visibleRef: visible,
  offset: 4,
  zIndex: Z_INDEX.OVERLAY,
});

const selectedDate = computed(() => {
  if (!props.modelValue) return null;
  const parts = props.modelValue.split("-").map(Number);
  const y = parts[0];
  const m = parts[1];
  const d = parts[2];
  if (y === undefined || m === undefined || d === undefined) return null;
  return new Date(y, m - 1, d);
});

const { calendarDays } = useCalendarGrid({
  currentYear,
  currentMonth,
  selectedDate,
  minDate: ref(""),
  maxDate: ref(""),
});

function togglePicker() {
  if (!isDisabled.value) {
    visible.value = !visible.value;
    if (visible.value) {
      view.value = props.type === "year" ? "year" : props.type === "month" ? "month" : "date";
      if (props.modelValue) {
        const parts = props.modelValue.split("-").map(Number);
        const y = parts[0];
        const m = parts[1];
        // ⚠️ 年份与月份要**分开判空**：`type="year"` 的 modelValue 只有年份（"2019"），
        // 若和月份共用 `m !== undefined` 的闸门，已选年份永远回填不上，
        // 面板会高亮「当前年」而不是「已选年」（用户可见错值）。
        if (y !== undefined && !Number.isNaN(y)) {
          selectedYear.value = y;
          currentYear.value = y;
          yearRangeStart.value = Math.floor(y / 12) * 12;
        }
        if (m !== undefined && !Number.isNaN(m)) {
          selectedMonth.value = m - 1;
          currentMonth.value = m - 1;
        }
      }
      // Set focus to current selected day
      const selectedIdx = calendarDays.value.findIndex((d) => d.isSelected && d.currentMonth);
      focusedDate.value =
        selectedIdx >= 0
          ? selectedIdx
          : calendarDays.value.findIndex((d) => d.isToday && d.currentMonth);
    }
  }
}

// Keyboard navigation handler
function handleKeydown(e: KeyboardEvent) {
  if (isDisabled.value) return;

  if (!visible.value) {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
      e.preventDefault();
      visible.value = true;
      view.value = props.type === "year" ? "year" : props.type === "month" ? "month" : "date";
    }
    return;
  }

  switch (e.key) {
    case "ArrowLeft":
      e.preventDefault();
      if (view.value === "date") {
        focusedDate.value = Math.max(0, focusedDate.value - 1);
      } else if (view.value === "month") {
        prevMonth();
      } else {
        prevYearRange();
      }
      break;
    case "ArrowRight":
      e.preventDefault();
      if (view.value === "date") {
        focusedDate.value = Math.min(calendarDays.value.length - 1, focusedDate.value + 1);
      } else if (view.value === "month") {
        nextMonth();
      } else {
        nextYearRange();
      }
      break;
    case "ArrowUp":
      e.preventDefault();
      if (view.value === "date") {
        focusedDate.value = Math.max(0, focusedDate.value - 7);
      }
      break;
    case "ArrowDown":
      e.preventDefault();
      if (view.value === "date") {
        focusedDate.value = Math.min(calendarDays.value.length - 1, focusedDate.value + 7);
      }
      break;
    case "Enter":
      e.preventDefault();
      if (view.value === "date") {
        const day = calendarDays.value[focusedDate.value];
        if (day && day.currentMonth) {
          selectDate(day);
        }
      } else if (view.value === "month") {
        selectMonth(currentMonth.value);
      } else {
        selectYear(currentYear.value);
      }
      break;
    case "Escape":
      if (!escapeLayer.claim(e)) break;
      e.preventDefault();
      closePanel();
      break;
    case "Tab":
      visible.value = false;
      break;
  }
}

function prevMonth() {
  if (currentMonth.value === 0) {
    currentMonth.value = 11;
    currentYear.value--;
  } else currentMonth.value--;
}
function nextMonth() {
  if (currentMonth.value === 11) {
    currentMonth.value = 0;
    currentYear.value++;
  } else currentMonth.value++;
}

function selectDate(day: { date: Date }) {
  emit("update:modelValue", formatDate(day.date));
  emit("change", formatDate(day.date));
  closePanel();
}

function selectYear(y: number) {
  selectedYear.value = y;
  currentYear.value = y;
  if (props.type === "year") {
    emit("update:modelValue", String(y));
    emit("change", String(y));
    closePanel();
  } else {
    view.value = "month";
  }
}

function selectMonth(m: number) {
  selectedMonth.value = m;
  currentMonth.value = m;
  if (props.type === "month") {
    emit("update:modelValue", `${selectedYear.value}-${String(m + 1).padStart(2, "0")}`);
    emit("change", `${selectedYear.value}-${String(m + 1).padStart(2, "0")}`);
    closePanel();
  } else {
    view.value = "date";
  }
}

function prevYearRange() {
  yearRangeStart.value -= 12;
}
function nextYearRange() {
  yearRangeStart.value += 12;
}

function handleClickOutside(event: MouseEvent) {
  if (triggerRef.value && !triggerRef.value.contains(event.target as Node)) visible.value = false;
}

const unsubscribeClick = onEvent("click", (e) => handleClickOutside(e as MouseEvent));

onUnmounted(() => {
  unsubscribeClick();
});

defineExpose({
  open: () => {
    visible.value = true;
  },
  close: () => {
    visible.value = false;
  },
  focus: () => {
    triggerRef.value?.querySelector("input")?.focus();
  },
});
</script>
