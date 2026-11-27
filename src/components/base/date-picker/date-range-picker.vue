<template>
  <div :class="cn('yd-date-range', `yd-date-range--${resolvedSize}`)" ref="triggerRef">
    <input
      :class="e('input')"
      :id="formItemContext?.inputId"
      :value="displayValue"
      :placeholder="Array.isArray(placeholder) ? placeholder.join(' ~ ') : placeholder"
      :disabled="isDisabled"
      readonly
      tabindex="0"
      role="combobox"
      :aria-expanded="visible"
      aria-haspopup="dialog"
      :aria-controls="visible ? panelId : undefined"
      :aria-label="formItemContext?.labelId ? undefined : t('datePicker.rangePlaceholderText')"
      v-bind="formItemContext?.errorAriaAttrs?.value"
      @click.stop="togglePanel"
      @keydown="handleKeydown"
    />
    <YdIcon :class="e('icon')" name="calendar" :size="16" @click.stop="togglePanel" />
    <Teleport to="body">
      <div
        v-if="visible"
        ref="panelRef"
        :id="panelId"
        :class="e('panel')"
        role="dialog"
        :aria-label="t('datePicker.rangePlaceholderText')"
        :style="panelStyle"
        @click.stop
      >
        <div :class="e('panels')">
          <!-- Left panel -->
          <!-- 每侧一个独立 grid（weekdays + days）：grid 的直接子元素必须是 row/rowgroup
               （第 201 轮判据），表头留在 grid 外；左右两侧各自带年月标签。 -->
          <div :class="e('panel-side')">
            <div :class="e('header')">
              <button
                type="button"
                :aria-label="t('datePicker.previousMonth')"
                @click.stop="prevLeftMonth"
              >
                ‹
              </button>
              <span
                >{{ leftYear }}{{ t("datePicker.year") }}{{ leftMonth + 1
                }}{{ t("datePicker.month") }}</span
              >
              <span />
            </div>
            <div
              role="grid"
              :aria-label="t('datePicker.yearMonth', { year: leftYear, month: leftMonth + 1 })"
            >
              <div :class="e('weekdays')" role="row">
                <span v-for="(d, idx) in weekdays" :key="idx" role="columnheader">{{ d }}</span>
              </div>
              <div :class="e('days')" role="rowgroup">
                <div v-for="wi in 6" :key="wi" :class="e('week')" role="row">
                  <button
                    type="button"
                    v-for="day in leftCalendarDays.slice((wi - 1) * 7, wi * 7)"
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
                    role="gridcell"
                    :aria-selected="day.isStart || day.isEnd"
                    :aria-disabled="!day.current || day.disabled"
                    :aria-label="`${t('calendar.dateFormat', { year: day.date.getFullYear(), month: day.date.getMonth() + 1, day: day.date.getDate() })}${day.today ? t('calendar.todaySuffix') : ''}`"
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
          <!-- Right panel -->
          <div :class="e('panel-side')">
            <div :class="e('header')">
              <span />
              <span
                >{{ rightYear }}{{ t("datePicker.year") }}{{ rightMonth + 1
                }}{{ t("datePicker.month") }}</span
              >
              <button
                type="button"
                :aria-label="t('datePicker.nextMonth')"
                @click.stop="nextRightMonth"
              >
                ›
              </button>
            </div>
            <div
              role="grid"
              :aria-label="t('datePicker.yearMonth', { year: rightYear, month: rightMonth + 1 })"
            >
              <div :class="e('weekdays')" role="row">
                <span v-for="(d, idx) in weekdays" :key="idx" role="columnheader">{{ d }}</span>
              </div>
              <div :class="e('days')" role="rowgroup">
                <div v-for="wi in 6" :key="wi" :class="e('week')" role="row">
                  <button
                    type="button"
                    v-for="day in rightCalendarDays.slice((wi - 1) * 7, wi * 7)"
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
                    role="gridcell"
                    :aria-selected="day.isStart || day.isEnd"
                    :aria-disabled="!day.current || day.disabled"
                    :aria-label="`${t('calendar.dateFormat', { year: day.date.getFullYear(), month: day.date.getMonth() + 1, day: day.date.getDate() })}${day.today ? t('calendar.todaySuffix') : ''}`"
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
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./date-range-picker.css";
import { computed, inject, nextTick, onUnmounted, ref, useId, watch } from "vue";
import { cn } from "../../../utils/core";
import { formatDate, parseDate } from "../../../utils/date";
import { useNamespace } from "../../../composables/use-namespace";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
import { useDismissOnEscape } from "../../../composables/use-dismiss-on-escape";
import { restoreFocusFromPanel } from "../../../utils/restore-focus";
import { useConfig } from "../../../composables/use-config";
import { useDropdownPosition } from "../../../composables/use-dropdown-position";
import { onEvent } from "../../../utils/event-registry";
import { Z_INDEX } from "../../../styles/tokens";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import type { FormItemContext } from "../../../constants/injection-keys";
import YdIcon from "../icon/icon.vue";
import { t, tArray, safeIntlLocale } from "../../../locales/index.js";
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
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const modelValue = computed<[string, string]>(() => props.modelValue ?? ["", ""]);

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);
/** `<YdForm disabled>` 的全局禁用；同族 19 个控件都走这条链，本组件原先漏了 */
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);

/** 面板 id（`aria-controls` 的目标；关闭时撤销引用） */
const a11yUid = useId();
const panelId = computed(() => `yd-date-range-panel-${a11yUid}`);

const weekdays = computed(() => {
  // 未显式传 locale 时跟随当前 i18n 语言，避免与 t() 的月份文案语言混排（五审 E）
  // ⚠️ 必须过 safeIntlLocale：非法标签在**渲染期**抛 RangeError 会让整个选择器白屏。
  const formatter = new Intl.DateTimeFormat(safeIntlLocale(props.locale), { weekday: "short" });
  return Array.from({ length: 7 }, (_, i) => formatter.format(new Date(2024, 0, 7 + i)));
});

interface Emits {
  (e: "update:modelValue", value: [string, string]): void;
  (e: "change", value: [string, string]): void;
}

const emit = defineEmits<Emits>();
const visible = ref(false);
const panelRef = ref<HTMLElement>();

/**
 * 关闭面板并把焦点还给触发器（仅当焦点正在面板内 —— 点外部 / 滚动关闭时
 * 焦点已移走，不应抢回）。判断必须在置 `visible=false` 之前，之后面板已卸载。
 */
function closePanel() {
  restoreFocusFromPanel(panelRef.value, triggerRef.value?.querySelector("input"));
  visible.value = false;
}
// 下拉独立成层：宿主弹层内按 Escape 只关下拉（五审 H）
const escapeLayer = useEscapeLayer(() => visible.value);
/** 面板走 Teleport（日内全是真实 button），焦点进入后触发器收不到 keydown */
useDismissOnEscape(
  () => visible.value,
  (event) => {
    event.stopPropagation();
    closePanel();
  },
  escapeLayer.isTopmost,
);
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
  const s = modelValue.value[0];
  const ed = modelValue.value[1];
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
// ⚠️ 必须自己调 `updatePosition()`：composable 只在 scroll / resize 时重算，
// **打开时没有初始调用** —— 只解构 `style` 会拿到空对象，Teleport 到 body 的
// 面板按文档流排布（`position: static`），既不贴触发器、也逃出视口。
// `fitWidth: false` 因为双日历面板由两列 280px 撑开，跟随窄输入框会被压扁。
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
      // 与前导格同源判定：端点落在下月补白格时同样要标出 `--start/--end`
      // 与 `aria-selected`。此前这里硬编码 false，而同一数组的前导格是正常比对的，
      // 于是「区间终点是 2024-04-02、右面板显示 3 月」时该格既无高亮也不被读屏播报。
      isStart: s ? formatDate(d) === tempStart.value : false,
      isEnd: ed ? formatDate(d) === tempEnd.value : false,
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
    closePanel();
    selecting.value = "start";
  }
}

/**
 * 打开面板前的状态初始化。
 *
 * ⚠️ 点击与键盘两条打开路径必须共用它：只写 `visible = true` 时 `tempStart` /
 * `tempEnd` 仍是上一次的临时值、日历停在当前月 —— 已选区间的高亮整片消失，
 * 且 `selecting` 停在初始值 `"start"`，用户的第一次点击会把已有起点**覆盖**
 * 而不是补上终点。实测选中 `2024-01-01 ~ 2024-01-31` 后键盘打开：高亮 0 格、
 * 表头停在当前月，与点击打开的 32 格高亮完全不一致。
 */
function initPanelState() {
  tempStart.value = modelValue.value[0] || "";
  tempEnd.value = modelValue.value[1] || "";
  selecting.value =
    modelValue.value[0] && modelValue.value[1] ? "start" : modelValue.value[0] ? "end" : "start";
  if (tempStart.value) {
    const d = parseDate(tempStart.value);
    if (d) {
      leftYear.value = d.getFullYear();
      leftMonth.value = d.getMonth();
    }
  }
}

function togglePanel() {
  if (!isDisabled.value) {
    visible.value = !visible.value;
    if (visible.value) initPanelState();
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
  if (isDisabled.value) return;
  if (e.key === "Escape" && visible.value) {
    if (!escapeLayer.claim(e)) return;
    closePanel();
    e.stopPropagation();
  } else if (!visible.value && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) {
    // `role="combobox"` 的惯用行为：Enter / Space / ArrowDown 都展开面板。
    // 此前只认 ArrowDown，键盘用户按 Enter 在触发器上**毫无反应** ——
    // 同族 `date-picker` 三个键都能开，这里落单。
    e.preventDefault();
    visible.value = true;
    initPanelState();
  }
}
onUnmounted(() => {
  unsubscribeClick();
  unsubscribeScroll();
});
</script>
