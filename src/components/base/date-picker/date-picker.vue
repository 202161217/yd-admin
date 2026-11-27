<template>
  <div
    :class="cn('yd-date-picker', `yd-date-picker--${resolvedSize}`)"
    ref="triggerRef"
    v-bind="restAttrs"
  >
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
          <div :class="e('years')" role="listbox" :aria-label="t('calendar.selectYear')">
            <button
              type="button"
              v-for="y in yearRange"
              :key="y"
              :class="[e('year'), { [e('year--selected')]: selectedYear === y }]"
              role="option"
              :aria-selected="selectedYear === y"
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
          <div :class="e('months')" role="listbox" :aria-label="t('calendar.selectMonth')">
            <button
              type="button"
              v-for="(m, i) in months"
              :key="i"
              :class="[e('month'), { [e('month--selected')]: selectedMonth === i }]"
              role="option"
              :aria-selected="selectedYear === currentYear && selectedMonth === i"
              @click.stop="selectMonth(i)"
            >
              {{ m }}
            </button>
          </div>
        </div>
        <!-- Date selection -->
        <!-- role="grid" 只包住 weekdays + days：grid 的直接子元素必须是 row/rowgroup
             （第 201 轮判据），表头留在 grid 外 —— 与 calendar.vue 同一形态。 -->
        <div v-else :class="e('view')">
          <div :class="e('header')">
            <button
              type="button"
              :aria-label="t('datePicker.previousMonth')"
              @click.stop="prevMonth"
            >
              ‹
            </button>
            <span
              @click.stop="view = 'year'"
              @keydown.enter.prevent.stop="view = 'year'"
              @keydown.space.prevent.stop="view = 'year'"
              role="button"
              tabindex="0"
              style="cursor: pointer"
              >{{ t("datePicker.yearMonth", { year: currentYear, month: currentMonth + 1 }) }}</span
            >
            <button type="button" :aria-label="t('datePicker.nextMonth')" @click.stop="nextMonth">
              ›
            </button>
          </div>
          <div
            role="grid"
            :aria-label="t('datePicker.yearMonth', { year: currentYear, month: currentMonth + 1 })"
          >
            <div :class="e('weekdays')" role="row">
              <span v-for="(d, idx) in weekdays" :key="idx" role="columnheader">{{ d }}</span>
            </div>
            <div :class="e('days')" role="rowgroup">
              <div v-for="wi in 6" :key="wi" :class="e('week')" role="row">
                <button
                  type="button"
                  v-for="(day, di) in calendarDays.slice((wi - 1) * 7, wi * 7)"
                  :key="day.date.getTime()"
                  :class="[
                    e('day'),
                    {
                      [e('day--other')]: !day.currentMonth,
                      [e('day--selected')]: day.isSelected,
                      [e('day--today')]: day.isToday,
                      [e('day--focused')]: (wi - 1) * 7 + di === focusedDate && day.currentMonth,
                    },
                  ]"
                  role="gridcell"
                  :aria-selected="day.isSelected"
                  :aria-disabled="!day.currentMonth"
                  :aria-label="`${t('calendar.dateFormat', { year: day.date.getFullYear(), month: day.date.getMonth() + 1, day: day.date.getDate() })}${day.isToday ? t('calendar.todaySuffix') : ''}`"
                  :tabindex="(wi - 1) * 7 + di === focusedDate && day.currentMonth ? 0 : -1"
                  :disabled="!day.currentMonth"
                  @click.stop="selectDate(day)"
                >
                  {{ day.date.getDate() }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./date-picker.css";
import { computed, inject, nextTick, onUnmounted, ref, useAttrs, useId, watch } from "vue";
import { cn } from "../../../utils/core";
import { formatDate, parseDate } from "../../../utils/date";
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

defineOptions({ name: "YdDatePicker", inheritAttrs: false });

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
/** 根元素属性：剔除 `id`（已由 `mergedId` 落到内部 `<input>`），否则同一 id 会在文档里出现两次 */
const restAttrs = computed(() => {
  const { id: _ignored, ...rest } = attrs;
  void _ignored;
  return rest;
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
//
// ⚠️ 必须自己调 `updatePosition()`：composable 只在 scroll / resize 时重算，
// **打开时没有初始调用** —— 只解构 `style` 会拿到空对象，Teleport 到 body 的
// 面板按文档流排布（`position: static`），既不贴触发器、也逃出视口（真机实测：
// gap=21px、leftDelta=-21px）。
// `fitWidth: false` 因为日历面板有固有宽度 280px，跟随窄输入框会被压扁。
const { style: panelStyle, updatePosition: updatePanelPosition } = useDropdownPosition({
  targetRef: triggerRef,
  visibleRef: visible,
  offset: 4,
  zIndex: Z_INDEX.OVERLAY,
  fitWidth: false,
  panelRef,
});

// 首帧面板尚未挂载（`panelRef` 为空、测不到真实宽度），挂载后再算一次
watch(visible, (v) => {
  if (!v) return;
  updatePanelPosition();
  nextTick(updatePanelPosition);
});

/**
 * 已选日期。
 *
 * ⚠️ 走 `utils/date` 的 `parseDate` 而不是手写 `split("-")` + `new Date(y, m-1, d)`：
 * 后者对越界日期会被 `Date` **静默归一**（`"2024-02-31"` → 3 月 2 日），面板的高亮
 * 落到「2 月的 2 号」而输入框仍显示 `2024-02-31`，且 `maxDate` / `minDate` 的边界
 * 判定也按归一后的日期走。`parseDate` 用「回读年月日」校验归一化是否发生，非法即
 * 返回 `null`（与 `calendar.vue` / `use-calendar-grid` 同一实现）。
 */
const selectedDate = computed(() => (props.modelValue ? parseDate(props.modelValue) : null));

const { calendarDays } = useCalendarGrid({
  currentYear,
  currentMonth,
  selectedDate,
  minDate: ref(""),
  maxDate: ref(""),
});

/**
 * 打开面板前的状态初始化。
 *
 * ⚠️ 三条打开路径（点击 / 键盘 / `open()`）必须**共用**它：只写 `visible = true`
 * 会让面板停在当前年月、且 `focusedDate` 仍指向挂载时的索引 —— 此时按 Enter
 * 确认的是「今天所在月的那一格」，而不是已选值。实测已选 `2024-03-10` 的实例：
 * 点击打开 + Enter → `2024-03-10`；键盘打开 + Enter → **`2026-11-01`**（静默改写）。
 */
function initPanelState() {
  view.value = props.type === "year" ? "year" : props.type === "month" ? "month" : "date";
  if (props.modelValue) {
    const parts = props.modelValue.split("-").map(Number);
    const y = parts[0];
    const m = parts[1];
    // ⚠️ 月份存在但越界（如 "2024-13-01"）时**年月都不回填**，面板停在当前月。
    // 只判 `Number.isNaN` 不够：`new Date(2024, 12, i)` 会**静默归一**成 2025 年 1 月，
    // 网格画 2025/1 而表头按原值渲染「2024年13月」—— 同一面板自相矛盾（实测）。
    const monthInRange = m === undefined || (!Number.isNaN(m) && m >= 1 && m <= 12);
    // ⚠️ 年份与月份要**分开判空**：`type="year"` 的 modelValue 只有年份（"2019"），
    // 若和月份共用 `m !== undefined` 的闸门，已选年份永远回填不上，
    // 面板会高亮「当前年」而不是「已选年」（用户可见错值）。
    if (monthInRange && y !== undefined && !Number.isNaN(y)) {
      selectedYear.value = y;
      currentYear.value = y;
      yearRangeStart.value = Math.floor(y / 12) * 12;
    }
    if (monthInRange && m !== undefined) {
      selectedMonth.value = m - 1;
      currentMonth.value = m - 1;
    }
  }
  resetCursor();
}

/**
 * 游标回落到「已选 → 今天 → 当月第一格」。
 *
 * `focusedDate` 是 42 格下标，而只有 `currentMonth` 的格子可聚焦；两个 findIndex
 * 都可能返回 -1（modelValue 畸形/跨月、今天不在当前面板月），旧实现直接落 -1
 * ⇒ 打开即零个 tabbable，方向键与 Enter 全部空转。
 */
function resetCursor() {
  const days = calendarDays.value;
  const selectedIdx = days.findIndex((d) => d.isSelected && d.currentMonth);
  const todayIdx = days.findIndex((d) => d.isToday && d.currentMonth);
  const firstIdx = days.findIndex((d) => d.currentMonth);
  focusedDate.value =
    selectedIdx >= 0 ? selectedIdx : todayIdx >= 0 ? todayIdx : Math.max(0, firstIdx);
}

/**
 * 切月后保证游标仍落在可聚焦格上。
 *
 * `focusedDate` 是 42 格下标，网格随年月整体重建 —— 旧下标可能指向填充格
 * （`:disabled` + `tabindex="-1"`），此时零个 tabbable，方向键与 Enter 全部空转。
 * 改年月的入口有三处（上/下月按钮、月视图选中、`moveFocus` 跨月），逐处复位必然
 * 漏第四处；`calendar.vue` 同样用一条 `flush: "post"` 的 watch 兜住（其注释写明
 * 「索引在切月后指向另一天」）。已就位的游标直接放行，不打断 `moveFocus` 的精确落点。
 */
watch(
  [currentYear, currentMonth],
  () => {
    const days = calendarDays.value;
    if (days.length === 0) return;
    const current = days[focusedDate.value];
    if (current && current.currentMonth) return;
    resetCursor();
  },
  { flush: "post" },
);

/**
 * 把游标移动 `offset` 天（可为负）。
 *
 * ⚠️ 不能直接在 42 格下标上加减再夹到 `[0, 41]`：越界后游标会落进上/下月的
 * 填充格，而模板只给 `day.currentMonth` 的格子 `tabindex="0"`、焦点环与可选中态，
 * 填充格还带 `:disabled` —— 结果是零个 tabbable、焦点环消失、Enter 因
 * `day.currentMonth` 为假而空转（实测从 2024-03-01 连按 ArrowLeft 后 tabbable=0，
 * Enter 不 emit）。跨月语义与 `calendar.vue` 的 `use-calendar-nav` 一致：
 * 切换面板年月，并把游标落到目标日在新网格里的位置。
 */
function moveFocus(offset: number) {
  const current = calendarDays.value[focusedDate.value];
  if (!current) return;
  const target = new Date(current.date);
  target.setDate(target.getDate() + offset);
  const targetYear = target.getFullYear();
  const targetMonth = target.getMonth();
  if (targetYear !== currentYear.value || targetMonth !== currentMonth.value) {
    currentYear.value = targetYear;
    currentMonth.value = targetMonth;
  }
  const idx = calendarDays.value.findIndex(
    (d) =>
      d.currentMonth &&
      d.date.getFullYear() === targetYear &&
      d.date.getMonth() === targetMonth &&
      d.date.getDate() === target.getDate(),
  );
  if (idx >= 0) focusedDate.value = idx;
}

function togglePicker() {
  if (!isDisabled.value) {
    visible.value = !visible.value;
    if (visible.value) initPanelState();
  }
}

// Keyboard navigation handler
function handleKeydown(e: KeyboardEvent) {
  if (isDisabled.value) return;

  if (!visible.value) {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
      e.preventDefault();
      visible.value = true;
      initPanelState();
    }
    return;
  }

  switch (e.key) {
    case "ArrowLeft":
      e.preventDefault();
      if (view.value === "date") {
        moveFocus(-1);
      } else if (view.value === "month") {
        prevMonth();
      } else {
        prevYearRange();
      }
      break;
    case "ArrowRight":
      e.preventDefault();
      if (view.value === "date") {
        moveFocus(1);
      } else if (view.value === "month") {
        nextMonth();
      } else {
        nextYearRange();
      }
      break;
    case "ArrowUp":
      e.preventDefault();
      if (view.value === "date") {
        moveFocus(-7);
      }
      break;
    case "ArrowDown":
      e.preventDefault();
      if (view.value === "date") {
        moveFocus(7);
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
    if (isDisabled.value) return;
    visible.value = true;
    initPanelState();
  },
  close: () => {
    visible.value = false;
  },
  focus: () => {
    triggerRef.value?.querySelector("input")?.focus();
  },
});
</script>
