<template>
  <div :class="cn('yd-time-picker', `yd-time-picker--${resolvedSize}`)" ref="triggerRef">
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
      :aria-label="formItemContext?.labelId ? undefined : t('timePicker.placeholder')"
      @click.stop="togglePanel"
      @keydown="handleKeydown"
    />
    <Teleport to="body">
      <div
        v-if="visible"
        :id="panelId"
        :class="e('panel')"
        role="dialog"
        :aria-label="t('timePicker.placeholder')"
        :style="panelStyle"
      >
        <div :class="e('columns')">
          <div :class="e('column')" role="listbox" :aria-label="t('timePicker.hour')">
            <div
              v-for="h in 24"
              :key="h - 1"
              :class="[e('item'), { [e('item--active')]: selectedHour === h - 1 }]"
              role="option"
              :aria-selected="selectedHour === h - 1"
              @click="selectHour(h - 1)"
            >
              {{ String(h - 1).padStart(2, "0") }}
            </div>
          </div>
          <div :class="e('column')" role="listbox" :aria-label="t('timePicker.minute')">
            <div
              v-for="m in 60"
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
            :class="e('column')"
            role="listbox"
            :aria-label="t('timePicker.second')"
          >
            <div
              v-for="s in 60"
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
defineOptions({ name: "YdTimePicker" });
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
const selectedHour = ref(0);
const selectedMinute = ref(0);
const selectedSecond = ref(0);
const activeColumn = ref(0); // 0=hour, 1=minute, 2=second

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const attrs = useAttrs();
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const mergedId = computed<string | undefined>(() => {
  if (attrs.id !== undefined && attrs.id !== null) return String(attrs.id);
  return formItemContext?.inputId;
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
 */
const effectiveFormat = computed(() => {
  if (props.showSeconds) return props.format;
  // 去掉结尾的秒 token 及其前置分隔符；format 只写了秒（异常用法）时兜底成 HH:mm
  return props.format.replace(/[:.\s-]?(ss|s)\s*$/, "") || "HH:mm";
});

/** 从 modelValue 反解时分秒，供面板高亮 */
function parseTime(value: string) {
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
watch(() => props.modelValue, parseTime, { immediate: true });

// 浮层定位统一走 useDropdownPosition（2026-11-02）。
//
// 此前是手写三件套：`updatePanelPosition()` + `startPositionTracking()` /
// `stopPositionTracking()` 手工管理 scroll/resize 订阅（每个开关周期重新订阅、
// 卸载时再兜底停止），且**没有「下方空间不足自动上翻」**能力。
// useDropdownPosition 内部用 onEvent 注册一次、onUnmounted 自动清理，
// 并在 visibleRef 为 false 时早退 —— 与这里「面板隐藏就不必重算」的语义一致。
const { style: panelStyle, updatePosition } = useDropdownPosition({
  targetRef: triggerRef,
  visibleRef: visible,
  offset: 4,
  zIndex: Z_INDEX.OVERLAY,
});

// 打开面板后首帧补一次定位（此时 triggerRef 已挂载、visible 已为 true）
watch(visible, (v) => {
  if (v) nextTick(updatePosition);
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
      if (activeColumn.value < (props.showSeconds ? 2 : 1)) activeColumn.value++;
      break;
    case "ArrowUp":
      e.preventDefault();
      if (activeColumn.value === 0) {
        selectedHour.value = (selectedHour.value - 1 + 24) % 24;
      } else if (activeColumn.value === 1) {
        selectedMinute.value = (selectedMinute.value - 1 + 60) % 60;
      } else {
        selectedSecond.value = (selectedSecond.value - 1 + 60) % 60;
      }
      updateValue();
      break;
    case "ArrowDown":
      e.preventDefault();
      if (activeColumn.value === 0) {
        selectedHour.value = (selectedHour.value + 1) % 24;
      } else if (activeColumn.value === 1) {
        selectedMinute.value = (selectedMinute.value + 1) % 60;
      } else {
        selectedSecond.value = (selectedSecond.value + 1) % 60;
      }
      updateValue();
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
function selectHour(h: number) {
  selectedHour.value = h;
  updateValue();
}
function selectMinute(m: number) {
  selectedMinute.value = m;
  updateValue();
}
function selectSecond(s: number) {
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
