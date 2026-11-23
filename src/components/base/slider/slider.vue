<template>
  <div
    :class="sliderClasses"
    role="slider"
    :aria-valuenow="clampedValue"
    :aria-valuemin="safeMin"
    :aria-valuemax="safeMax"
    :aria-valuetext="`${clampedValue}`"
    :aria-disabled="isDisabled"
    :aria-label="formItemContext?.labelId ? undefined : ariaLabel || undefined"
    :aria-labelledby="formItemContext?.labelId"
    v-bind="formItemContext?.errorAriaAttrs?.value"
    tabindex="0"
    @keydown="handleKeydown"
  >
    <div :class="e('rail')" @click="handleRailClick">
      <div :class="e('track')" :style="{ width: `${percent}%` }" />
      <div :class="e('handle')" :style="{ left: `${percent}%` }" @mousedown="handleDragStart" />
    </div>
    <div v-if="showTooltip" :class="e('tooltip')" :style="{ left: `${percent}%` }">
      {{ clampedValue }}
    </div>
  </div>
</template>

<script setup lang="ts">
import "./slider.css";
import { computed, inject, onBeforeUnmount, ref } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import type { FormItemContext } from "../../../constants/injection-keys";
const { b, e, m } = useNamespace("yd-slider");

defineOptions({ name: "YdSlider" });

interface Props {
  modelValue?: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  showTooltip?: boolean;
  size?: ComponentSize;
  ariaLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: 0,
  min: 0,
  max: 100,
  step: 1,
  disabled: false,
  showTooltip: true,
  size: undefined,
  ariaLabel: "",
});

interface Emits {
  (e: "update:modelValue", value: number): void;
  (e: "change", value: number): void;
}

const emit = defineEmits<Emits>();
const isDragging = ref(false);
let cleanupDrag: (() => void) | null = null;

const { size: configSize } = useConfig();
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

/**
 * `min` / `max` / `step` 的归一。
 *
 * 这三个 prop 既参与**除法**（`(v-min)/(max-min)`、「按 step 吸附」）又参与**钳制边界**，
 * 脏值的后果比 `modelValue` 更彻底 —— `clampedValue` 用 `props.min` 作回落值，
 * `min` 自身是 `NaN` 时「回落」也回落到脏值上。实测（点击轨道正中）：
 *
 * | 输入           | 发出的事件值 | 填充宽度 |
 * | -------------- | ------------ | -------- |
 * | 默认           | `50`         | `50%`    |
 * | `step` 0/NaN/null | **`null`**（不是数字） | `50%` |
 * | `max < min`    | `100`（超出声明范围的另一个端点） | `100%` |
 * | `max=NaN`      | **`null`**   | **无（填充消失）** |
 *
 * `step=0` 让 `Math.round(v / 0) * 0` = `Infinity * 0` = `NaN`，随后被 `Math.max/min`
 * 传播成 `null` 交给消费者 —— 受控用法下会把外部状态写成 `null`。
 * `step` 允许小数（`0.1`），只要求有限且 > 0。
 */
const safeMin = computed(() => {
  const v = props.min;
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
});
const safeMax = computed(() => {
  const v = props.max;
  // `max <= min` 时没有可用区间：回落默认 100，且必须严格大于 `safeMin`。
  if (typeof v !== "number" || !Number.isFinite(v)) return 100;
  return v > safeMin.value ? v : 100;
});
const safeStep = computed(() => {
  const v = props.step;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 1;
});

/**
 * 渲染与 ARIA 共用的取值：钳制到 [min, max]，非有限数（NaN / ±Infinity）回落到 min。
 * 直接读 `modelValue` 时：`aria-valuenow` 会渲染成字面量 "NaN"（ARIA 要求必须是数字），
 * 且越界值会把 handle 与 track 推出轨道；两个缺陷同源于「未归一」。
 */
const clampedValue = computed(() => {
  if (!Number.isFinite(props.modelValue)) return safeMin.value;
  return Math.min(safeMax.value, Math.max(safeMin.value, props.modelValue));
});

const percent = computed(() =>
  safeMax.value === safeMin.value
    ? 0
    : ((clampedValue.value - safeMin.value) / (safeMax.value - safeMin.value)) * 100,
);
const sliderClasses = computed(() =>
  cn(b(), m(resolvedSize.value), isDisabled.value && m("disabled")),
);

/**
 * `rect.width === 0` 时 `(x - left) / width` 是 `NaN`（`0/0`），且 **`Math.min/max`
 * 拦不住 NaN** —— 会一路穿透钳位、emit 出 `NaN` 污染消费者的 `v-model`。
 * 宽度为 0 的元素收不到正常点击，但 `width: 0` 初始态 / 折叠容器内 / 挂载首帧
 * 都可能命中；此时几何信息不可用，唯一合理的语义是**不改值**，返回 `null` 让调用方跳过。
 */
function getValueFromPosition(x: number, rect: DOMRect): number | null {
  if (!Number.isFinite(rect.width) || rect.width <= 0) return null;
  const ratio = Math.max(0, Math.min(1, (x - rect.left) / rect.width));
  let value = safeMin.value + ratio * (safeMax.value - safeMin.value);
  value = Math.round(value / safeStep.value) * safeStep.value;
  return Math.max(safeMin.value, Math.min(safeMax.value, value));
}

function handleRailClick(event: MouseEvent) {
  if (isDisabled.value) return;
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const value = getValueFromPosition(event.clientX, rect);
  if (value === null) return;
  emit("update:modelValue", value);
  emit("change", value);
}

function handleDragStart(event: MouseEvent) {
  if (isDisabled.value) return;
  isDragging.value = true;
  const rail = (event.target as HTMLElement).parentElement;
  if (!rail) return;
  const rect = rail.getBoundingClientRect();

  // 与 useDragSlider 相同的 latest-wins 合帧：move 事件可达 120Hz+，
  // 每次 emit 都会同步 v-model 并触发 percent 重算
  let pendingEvent: MouseEvent | null = null;
  let frame: number | null = null;

  const onMove = (e: MouseEvent) => {
    pendingEvent = e;
    if (frame !== null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      if (!pendingEvent) return;
      const current = pendingEvent;
      pendingEvent = null;
      const value = getValueFromPosition(current.clientX, rect);
      if (value === null) return;
      emit("update:modelValue", value);
    });
  };

  const onUp = (e: MouseEvent) => {
    isDragging.value = false;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    pendingEvent = null;
    const value = getValueFromPosition(e.clientX, rect);
    // 宽度为 0 时 `value` 为 `null`：不改值，但**仍需解绑监听**（否则拖动结束后
    // 两个 document 监听会永久驻留，下一次任何 mousemove 都继续触发）。
    document.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseup", onUp);
    if (value === null) return;
    emit("update:modelValue", value);
    emit("change", value);
  };

  document.addEventListener("mousemove", onMove);
  document.addEventListener("mouseup", onUp);
  cleanupDrag = () => {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    pendingEvent = null;
    document.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseup", onUp);
  };
}

// Keyboard navigation
function handleKeydown(e: KeyboardEvent) {
  if (isDisabled.value) return;

  switch (e.key) {
    case "ArrowLeft":
    case "ArrowDown":
      e.preventDefault();
      const newValueLeft = Math.max(safeMin.value, props.modelValue - safeStep.value);
      emit("update:modelValue", newValueLeft);
      emit("change", newValueLeft);
      break;
    case "ArrowRight":
    case "ArrowUp":
      e.preventDefault();
      const newValueRight = Math.min(safeMax.value, props.modelValue + safeStep.value);
      emit("update:modelValue", newValueRight);
      emit("change", newValueRight);
      break;
    case "Home":
      e.preventDefault();
      emit("update:modelValue", safeMin.value);
      emit("change", safeMin.value);
      break;
    case "End":
      e.preventDefault();
      emit("update:modelValue", safeMax.value);
      emit("change", safeMax.value);
      break;
  }
}

onBeforeUnmount(() => {
  cleanupDrag?.();
  isDragging.value = false;
});
</script>
