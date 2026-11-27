<template>
  <div
    :class="cn('yd-time-picker', `yd-time-picker--${resolvedSize}`)"
    ref="triggerRef"
    v-bind="restAttrs"
  >
    <input
      :id="mergedId"
      v-bind="formItemContext?.errorAriaAttrs?.value"
      :class="e('input')"
      :value="modelValue"
      :placeholder="placeholder || t('timePicker.placeholder')"
      :disabled="isDisabled"
      readonly
      tabindex="0"
      role="combobox"
      :aria-expanded="visible"
      aria-haspopup="dialog"
      :aria-controls="visible ? panelId : undefined"
      :aria-activedescendant="visible ? activeOptionId : undefined"
      :aria-label="formItemContext?.labelId ? undefined : t('timePicker.placeholder')"
      @click.stop="togglePanel"
      @keydown="handleKeydown"
    />
    <Teleport to="body">
      <div
        v-if="visible"
        ref="panelRef"
        :id="panelId"
        :class="e('panel')"
        role="dialog"
        :aria-label="t('timePicker.placeholder')"
        :style="panelStyle"
        @click.stop
      >
        <div :class="e('columns')" ref="columnsRef">
          <div
            :class="[e('column'), { [e('column--active')]: activeColumn === 0 }]"
            role="listbox"
            :aria-label="t('timePicker.hour')"
          >
            <div
              v-for="h in 24"
              :id="optionId(0, h - 1)"
              :key="h - 1"
              :class="[e('item'), { [e('item--active')]: selectedHour === h - 1 }]"
              role="option"
              :aria-selected="selectedHour === h - 1"
              @click="selectHour(h - 1)"
            >
              {{ String(h - 1).padStart(2, "0") }}
            </div>
          </div>
          <div
            :class="[e('column'), { [e('column--active')]: activeColumn === 1 }]"
            role="listbox"
            :aria-label="t('timePicker.minute')"
          >
            <div
              v-for="m in 60"
              :id="optionId(1, m - 1)"
              :key="m - 1"
              :class="[e('item'), { [e('item--active')]: selectedMinute === m - 1 }]"
              role="option"
              :aria-selected="selectedMinute === m - 1"
              @click="selectMinute(m - 1)"
            >
              {{ String(m - 1).padStart(2, "0") }}
            </div>
          </div>
          <div
            v-if="showSeconds"
            :class="[e('column'), { [e('column--active')]: activeColumn === 2 }]"
            role="listbox"
            :aria-label="t('timePicker.second')"
          >
            <div
              v-for="s in 60"
              :id="optionId(2, s - 1)"
              :key="s - 1"
              :class="[e('item'), { [e('item--active')]: selectedSecond === s - 1 }]"
              role="option"
              :aria-selected="selectedSecond === s - 1"
              @click="selectSecond(s - 1)"
            >
              {{ String(s - 1).padStart(2, "0") }}
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./time-picker.css";
import { onUnmounted, ref, nextTick, watch, computed, inject, useAttrs, useId } from "vue";
import { cn } from "../../../utils/core";
import { clamp } from "../../../utils/number";
import { useNamespace } from "../../../composables/use-namespace";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
import { useDismissOnEscape } from "../../../composables/use-dismiss-on-escape";
import { useConfig } from "../../../composables/use-config";
import { onEvent } from "../../../utils/event-registry";
import { useDropdownPosition } from "../../../composables/use-dropdown-position";
import { Z_INDEX } from "../../../styles/tokens";
import { t } from "../../../locales";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
const { e } = useNamespace("yd-time-picker");
defineOptions({ name: "YdTimePicker", inheritAttrs: false });
interface Props {
  modelValue?: string;
  placeholder?: string;
  disabled?: boolean;
  showSeconds?: boolean;
  format?: string;
  size?: ComponentSize;
}
const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  placeholder: "",
  disabled: false,
  showSeconds: true,
  format: "HH:mm:ss",
  size: undefined,
});
interface Emits {
  (e: "update:modelValue", value: string): void;
  (e: "change", value: string): void;
}
const emit = defineEmits<Emits>();
const visible = ref(false);
// 下拉独立成层：宿主弹层内按 Escape 只关下拉（五审 H）
const escapeLayer = useEscapeLayer(() => visible.value);
/** 面板走 Teleport，焦点落进面板后触发器收不到 keydown —— document 级兜底 */
useDismissOnEscape(
  () => visible.value,
  (event) => {
    event.preventDefault();
    visible.value = false;
  },
  escapeLayer.isTopmost,
);
const triggerRef = ref<HTMLElement>();
const panelRef = ref<HTMLElement>();
const columnsRef = ref<HTMLElement>();
const selectedHour = ref(0);
const selectedMinute = ref(0);
const selectedSecond = ref(0);
const activeColumn = ref(0); // 0=hour, 1=minute, 2=second

/** 秒列是否参与键盘游标：`showSeconds` 关掉时最后一列是分钟 */
const lastColumnIndex = computed(() => (props.showSeconds ? 2 : 1));

/**
 * 三列各自的选中值 —— 键盘游标与 `aria-activedescendant` 都按这个顺序取。
 */
const columnValues = computed(() => [
  selectedHour.value,
  selectedMinute.value,
  selectedSecond.value,
]);

/**
 * 每个 option 的 id。
 *
 * ⚠️ 三列各有自己的 0~59 区间，同一个数值会在三列里各出现一次；`aria-activedescendant`
 * 指向重复 id 时读屏取第一个命中项，等于永远播报小时列。必须按「列 + 值」拼。
 */
function optionId(column: number, value: number) {
  return `yd-time-picker-option-${a11yUid}-${column}-${value}`;
}

/**
 * 当前列选中项对应的 option id（`aria-activedescendant` 的值）。
 *
 * 焦点始终留在触发器 `<input>` 上（面板是 Teleport 出去的滚轮，项本身不可聚焦），
 * 所以「用户正在改哪一列、改到了哪个值」唯一的播报通道就是这条属性 ——
 * 缺了它读屏只知道面板开着，听不出方向键动了什么。
 */
const activeOptionId = computed<string | undefined>(() => {
  const column = activeColumn.value;
  if (column > lastColumnIndex.value) return undefined;
  return optionId(column, columnValues.value[column] ?? 0);
});

/**
 * 把三列各自的选中项滚进视野。
 *
 * ⚠️ 列是 `height: 180px; overflow-y: auto`、每项 32px —— 一屏只露 5 项余，而小时有
 * 24 项、分/秒各 60 项。不做这件事时 `scrollTop` 恒为 0：已选 `18:45:30` 的实例
 * 打开面板只见 00~04，**当前值完全不可见**；键盘上下改值同样没有任何视觉反馈。
 *
 * 手算 `scrollTop`（与 `select.vue` 的 `scrollToIndex` / `tree-select.vue` 的键盘
 * 滚动同族）而不是 `scrollIntoView`：后者会连带滚动祖先与页面。
 */
function scrollActiveIntoView() {
  const columns = columnsRef.value?.children;
  if (!columns) return;
  const indices = [selectedHour.value, selectedMinute.value, selectedSecond.value];
  // `showSeconds` 关掉时第三列不存在，索引自然越界跳过
  for (let i = 0; i < columns.length && i < indices.length; i++) {
    const column = columns[i] as HTMLElement;
    const active = column.querySelector<HTMLElement>(`.${e("item--active")}`);
    if (!active) continue;
    const itemTop = active.offsetTop;
    const itemBottom = itemTop + active.offsetHeight;
    if (itemTop < column.scrollTop) {
      column.scrollTop = itemTop;
    } else if (itemBottom > column.scrollTop + column.clientHeight) {
      column.scrollTop = itemBottom - column.clientHeight;
    }
  }
}

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const attrs = useAttrs();
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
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

/** 面板 id（`aria-controls` 的目标；关闭时撤销引用，避免悬空） */
const a11yUid = useId();
const panelId = computed(() => `yd-time-picker-panel-${a11yUid}`);
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

/**
 * 时间格式化 / 解析。
 *
 * ⚠️ 刻意不用 `new Date` / date-fns：TimePicker 处理的是「一天内的时刻」，
 * 不是绝对时间点，套上日期与时区会引入跨日偏移。
 */
const TIME_TOKEN_RE = /HH|H|mm|m|ss|s/g;

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

/** 把 format 里的 `HH` / `H` / `mm` / `m` / `ss` / `s` 替换为实际值（单趟替换，避免二次命中） */
function formatTime(hour: number, minute: number, second: number, format: string) {
  return format.replace(TIME_TOKEN_RE, (token) => {
    switch (token) {
      case "HH":
        return pad2(hour);
      case "H":
        return String(hour);
      case "mm":
        return pad2(minute);
      case "m":
        return String(minute);
      case "ss":
        return pad2(second);
      case "s":
        return String(second);
      default:
        return token;
    }
  });
}

/**
 * 实际生效的格式串。
 *
 * `showSeconds` 是「是否显示秒」的总开关，优先级高于 `format`：
 * 关掉秒时即便 `format` 里写了 `ss` 也不能输出秒，否则与面板少一列自相矛盾。
 *
 * `withDefaults` 只兜 `undefined`：`:format="null"`（后端配置字段为空是常态）
 * 会让 `.replace` 与下游 `formatTime` 在**用户点选时间的那一刻**抛
 * `TypeError: Cannot read properties of null (reading 'replace')` —— 挂载不崩，
 * 所以「组件能渲染」的用例看不见它。同文件的 `parseTime` 早就有
 * `typeof value !== "string"` 守卫，这里此前落单。
 */
const effectiveFormat = computed(() => {
  const raw = typeof props.format === "string" && props.format ? props.format : "HH:mm:ss";
  if (props.showSeconds) return raw;
  // 去掉结尾的秒 token 及其前置分隔符；format 只写了秒（异常用法）时兜底成 HH:mm
  return raw.replace(/[:.\s-]?(ss|s)\s*$/, "") || "HH:mm";
});

/** 从 modelValue 反解时分秒，供面板高亮 */
function parseTime(value: string) {
  // `withDefaults` 只兜 `undefined`：`:modelValue="null"`（后端时间字段为空是常态）
  // 会让下面的 `.split` 在 setup 阶段抛 TypeError，整个选择器挂载即崩。
  if (typeof value !== "string") return;
  const parts = value
    .split(/\D+/)
    .filter((p) => p !== "")
    .map(Number);
  if (parts.length === 0) return;
  selectedHour.value = clamp(parts[0] ?? 0, 0, 23);
  selectedMinute.value = clamp(parts[1] ?? 0, 0, 59);
  selectedSecond.value = clamp(parts[2] ?? 0, 0, 59);
}

// 外部传入的 modelValue 必须回填到面板，否则面板恒从 00:00:00 起选（静默错值）
watch(
  () => props.modelValue,
  (value) => {
    parseTime(value);
    // 面板开着时程序化改值（受控回写 / 联动）同样要把新高亮滚进视野
    if (visible.value) nextTick(scrollActiveIntoView);
  },
  { immediate: true },
);

// 秒列被关掉时游标要跟着回落，否则它停在已不存在的第三列：
// `ArrowUp` 会走 `else` 分支改 `selectedSecond`，而那一列根本不渲染 ——
// 表现是「方向键完全没反应」，`modelValue` 若 format 含秒还会被静默改写。
watch(
  () => props.showSeconds,
  (show) => {
    if (!show && activeColumn.value > 1) activeColumn.value = 1;
  },
);

// 浮层定位统一走 useDropdownPosition（2026-11-02）。
//
// 此前是手写三件套：`updatePanelPosition()` + `startPositionTracking()` /
// `stopPositionTracking()` 手工管理 scroll/resize 订阅（每个开关周期重新订阅、
// 卸载时再兜底停止），且**没有「下方空间不足自动上翻」**能力。
// useDropdownPosition 内部用 onEvent 注册一次、onUnmounted 自动清理，
// 并在 visibleRef 为 false 时早退 —— 与这里「面板隐藏就不必重算」的语义一致。
// `fitWidth: false`：三列各 56px 是固定宽度，若面板被锁成触发器宽度（默认 140px），
// flex 会把每列压到 38px —— 真机实测 `colsScrollWidth=114`（3×38），列内数字挤在一起。
const { style: panelStyle, updatePosition } = useDropdownPosition({
  targetRef: triggerRef,
  visibleRef: visible,
  offset: 4,
  zIndex: Z_INDEX.OVERLAY,
  fitWidth: false,
  panelRef,
});

// 打开面板后首帧补一次定位与滚动（此时 triggerRef / 列已挂载、visible 已为 true）
watch(visible, (v) => {
  if (v)
    nextTick(() => {
      updatePosition();
      scrollActiveIntoView();
    });
});

function togglePanel() {
  if (!isDisabled.value) visible.value = !visible.value;
}

// Keyboard navigation handler
function handleKeydown(e: KeyboardEvent) {
  if (isDisabled.value) return;
  // 输入法组合期间的回车/空格属于候选词确认，不能当选择指令
  if (e.isComposing || e.keyCode === 229) return;

  if (!visible.value) {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
      e.preventDefault();
      visible.value = true;
    }
    return;
  }

  switch (e.key) {
    case "ArrowLeft":
      e.preventDefault();
      if (activeColumn.value > 0) activeColumn.value--;
      break;
    case "ArrowRight":
      e.preventDefault();
      if (activeColumn.value < lastColumnIndex.value) activeColumn.value++;
      break;
    case "ArrowUp":
      e.preventDefault();
      // 已不存在的列（`showSeconds` 中途关掉且游标尚未回落）不能落到 else 分支，
      // 否则改的是不渲染的 `selectedSecond` —— 界面上完全没反应。
      if (activeColumn.value > lastColumnIndex.value) break;
      if (activeColumn.value === 0) {
        selectedHour.value = (selectedHour.value - 1 + 24) % 24;
      } else if (activeColumn.value === 1) {
        selectedMinute.value = (selectedMinute.value - 1 + 60) % 60;
      } else {
        selectedSecond.value = (selectedSecond.value - 1 + 60) % 60;
      }
      updateValue();
      // 键盘改值后选中项会移出可视区（分/秒 60 项、一屏 5 项），必须跟手滚动
      nextTick(scrollActiveIntoView);
      break;
    case "ArrowDown":
      e.preventDefault();
      if (activeColumn.value > lastColumnIndex.value) break;
      if (activeColumn.value === 0) {
        selectedHour.value = (selectedHour.value + 1) % 24;
      } else if (activeColumn.value === 1) {
        selectedMinute.value = (selectedMinute.value + 1) % 60;
      } else {
        selectedSecond.value = (selectedSecond.value + 1) % 60;
      }
      updateValue();
      nextTick(scrollActiveIntoView);
      break;
    case "Enter":
      e.preventDefault();
      visible.value = false;
      break;
    case "Escape":
      if (!escapeLayer.claim(e)) break;
      e.preventDefault();
      visible.value = false;
      break;
    case "Tab":
      visible.value = false;
      break;
  }
}
/**
 * 点击某一列时把键盘游标一并移过去。
 *
 * 游标原本只由方向键改，于是「鼠标点了分钟列的 45、随手按上下键」改的仍是小时列
 * （实测 `10:45:30` 按 `ArrowUp` 得到 `09:45:30`）—— 用户刚用鼠标指定了列，
 * 键盘却按自己记住的那一列走，两条输入通道各说各话。
 */
function selectHour(h: number) {
  activeColumn.value = 0;
  selectedHour.value = h;
  updateValue();
}
function selectMinute(m: number) {
  activeColumn.value = 1;
  selectedMinute.value = m;
  updateValue();
}
function selectSecond(s: number) {
  activeColumn.value = 2;
  selectedSecond.value = s;
  updateValue();
}
function updateValue() {
  const val = formatTime(
    selectedHour.value,
    selectedMinute.value,
    selectedSecond.value,
    effectiveFormat.value,
  );
  emit("update:modelValue", val);
  emit("change", val);
}
function handleClickOutside(event: MouseEvent) {
  if (triggerRef.value && !triggerRef.value.contains(event.target as Node)) visible.value = false;
}
const unsubscribeClick = onEvent("click", handleClickOutside as (e: Event) => void);
onUnmounted(() => {
  unsubscribeClick();
});
</script>
