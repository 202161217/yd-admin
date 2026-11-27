<template>
  <div
    ref="pickerRef"
    :class="wrapperClasses"
    role="combobox"
    tabindex="0"
    :aria-expanded="visible"
    aria-haspopup="dialog"
    :aria-controls="visible ? panelId : undefined"
    :aria-label="formItemContext?.labelId ? undefined : label || t('colorPicker.ariaLabel')"
    :aria-labelledby="formItemContext?.labelId"
    v-bind="restAttrs"
    @click="togglePicker"
  >
    <div v-if="label" :class="e('label')">
      <label>{{ label }}</label>
      <span v-if="required" :class="e('required')">*</span>
    </div>

    <div :class="e('control')">
      <!-- Color preview -->
      <div v-if="showPreview" :class="e('preview')" :style="{ backgroundColor: displayValue }" />
      <!-- Input -->
      <input
        v-if="editable"
        :id="mergedId"
        :class="e('input')"
        :value="modelValue"
        :placeholder="placeholder"
        :disabled="isDisabled"
        @input="handleInput"
        @focus="handleFocus"
        @blur="handleBlur"
      />
      <!-- Clear button -->
      <span
        v-if="clearable && modelValue && !isDisabled"
        :class="e('clear')"
        role="button"
        tabindex="0"
        :aria-label="t('colorPicker.clear')"
        @click.stop="handleClear"
        @keydown.enter.prevent.stop="handleClear"
        @keydown.space.prevent.stop="handleClear"
      >
        <YdIcon name="close" :size="14" />
      </span>
      <!-- Trigger button -->
      <span :class="e('trigger')">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M12 2a10 10 0 0 1 0 20" :fill="modelValue || '#ffffff'" />
        </svg>
      </span>
    </div>

    <div v-if="error || hint" :class="[e('message'), { [e('message--error')]: error }]">
      {{ error || hint }}
    </div>

    <!-- Picker dropdown -->
    <Teleport to="body">
      <Transition name="yd-color-picker-dropdown">
        <div
          v-if="visible"
          :id="panelId"
          :class="e('dropdown')"
          role="dialog"
          :aria-label="label || t('colorPicker.ariaLabel')"
          :style="dropdownStyle"
          @click.stop
        >
          <!-- Saturation/Brightness area -->
          <div
            ref="saturationRef"
            :class="e('saturation')"
            :style="{ backgroundColor: hueColor }"
            @mousedown="handleSaturationStart"
          >
            <div :class="e('saturation-white')" />
            <div :class="e('saturation-black')" />
            <div
              :class="e('saturation-cursor')"
              :style="{
                left: `${saturationPosition.x}%`,
                top: `${saturationPosition.y}%`,
              }"
            />
          </div>

          <!-- Hue slider -->
          <div ref="hueRef" :class="e('hue')" @mousedown="handleHueStart">
            <div :class="e('hue-cursor')" :style="{ left: `${(hueValue / 360) * 100}%` }" />
          </div>

          <!-- Alpha slider -->
          <div v-if="showAlpha" ref="alphaRef" :class="e('alpha')" @mousedown="handleAlphaStart">
            <div :class="e('alpha-bg')" />
            <div
              :class="e('alpha-fill')"
              :style="{
                width: `${alphaValue * 100}%`,
                backgroundColor: `hsl(${hueValue}, 100%, 50%)`,
              }"
            />
            <div :class="e('alpha-cursor')" :style="{ left: `${alphaValue * 100}%` }" />
          </div>

          <!-- Color values -->
          <div :class="e('values')">
            <div :class="e('value-item')">
              <span :class="e('value-label')">HEX</span>
              <input :class="e('value-input')" :value="hexValue" @input="handleHexInput" />
            </div>
            <div :class="e('value-item')">
              <span :class="e('value-label')">R</span>
              <input
                :class="e('value-input')"
                type="number"
                :min="0"
                :max="255"
                :value="rgbValue.r"
                @input="(e) => handleRgbInput('r', e)"
              />
            </div>
            <div :class="e('value-item')">
              <span :class="e('value-label')">G</span>
              <input
                :class="e('value-input')"
                type="number"
                :min="0"
                :max="255"
                :value="rgbValue.g"
                @input="(e) => handleRgbInput('g', e)"
              />
            </div>
            <div :class="e('value-item')">
              <span :class="e('value-label')">B</span>
              <input
                :class="e('value-input')"
                type="number"
                :min="0"
                :max="255"
                :value="rgbValue.b"
                @input="(e) => handleRgbInput('b', e)"
              />
            </div>
            <div v-if="showAlpha" :class="e('value-item')">
              <span :class="e('value-label')">A</span>
              <input
                :class="e('value-input')"
                type="number"
                :min="0"
                :max="100"
                :value="Math.round(alphaValue * 100)"
                @input="handleAlphaInput"
              />
            </div>
          </div>

          <!-- Preset colors -->
          <div v-if="showPreset" :class="e('presets')">
            <div
              v-for="(color, index) in presetColors"
              :key="index"
              :class="e('preset-item')"
              :style="{ backgroundColor: color }"
              @click="handlePresetClick(color)"
            />
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./color-picker.css";
import { computed, inject, nextTick, onUnmounted, ref, useAttrs, useId, watch } from "vue";
import { cn } from "../../../utils/core";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import { useDragSlider } from "../../../composables/use-drag-slider";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
import { useDismissOnEscape } from "../../../composables/use-dismiss-on-escape";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import YdIcon from "../icon/icon.vue";
import { Z_INDEX } from "../../../styles/tokens";
import { onEvent } from "../../../utils/event-registry";
import { t } from "../../../locales";
const { e } = useNamespace("yd-color-picker");

defineOptions({ name: "YdColorPicker", inheritAttrs: false });

interface Props {
  modelValue?: string;
  placeholder?: string;
  disabled?: boolean;
  size?: ComponentSize;
  variant?: "outlined" | "default" | "bordered" | "filled";
  label?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  showAlpha?: boolean;
  showPreset?: boolean;
  showPreview?: boolean;
  editable?: boolean;
  clearable?: boolean;
  presetColors?: string[];
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  placeholder: "#ffffff",
  disabled: false,
  size: undefined,
  variant: "outlined",
  label: "",
  required: false,
  error: "",
  hint: "",
  showAlpha: false,
  showPreset: true,
  showPreview: true,
  editable: true,
  clearable: true,
  presetColors: () => [
    "#ffffff",
    "#000000",
    "#FF4500",
    "#FF8C00",
    "#FFD700",
    "#9ACD32",
    "#00FF00",
    "#00CED1",
    "#1E90FF",
    "#0000FF",
    "#8B008B",
    "#FF1493",
  ],
});

interface Emits {
  (e: "update:modelValue", value: string): void;
  (e: "change", value: string): void;
  (e: "focus", event: FocusEvent): void;
  (e: "blur", event: FocusEvent): void;
}

const emit = defineEmits<Emits>();

const pickerRef = ref<HTMLElement>();
const saturationRef = ref<HTMLElement>();
const hueRef = ref<HTMLElement>();
const alphaRef = ref<HTMLElement>();
const visible = ref(false);

/**
 * 面板走 Teleport；此前本组件**完全没有** Escape 处理 —— 面板打开后
 * 无论焦点在触发器还是面板内，按 Escape 都毫无反应。
 */
const escapeLayer = useEscapeLayer(() => visible.value);
useDismissOnEscape(
  () => visible.value,
  () => {
    visible.value = false;
  },
  escapeLayer.isTopmost,
);

// Color state
const hueValue = ref(0);
const saturationValue = ref(100);
const brightnessValue = ref(100);
const alphaValue = ref(1);

// Dropdown position cache
const cachedDropdownStyle = ref<Record<string, string>>({});

// Drag sliders (extracted to useDragSlider composable for leak-safe mouse tracking)
const { handleStart: handleSaturationStart } = useDragSlider(updateSaturation);
const { handleStart: handleHueStart } = useDragSlider(updateHue);
const { handleStart: handleAlphaStart } = useDragSlider(updateAlpha);

// Parse initial color
watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      const parsed = parseColor(val);
      if (parsed) {
        hueValue.value = parsed.h;
        saturationValue.value = parsed.s;
        brightnessValue.value = parsed.b;
        alphaValue.value = parsed.a;
      }
    }
  },
  { immediate: true },
);

function parseColor(color: string): { h: number; s: number; b: number; a: number } | null {
  if (!color) return null;
  // Handle hex
  if (color.startsWith("#")) {
    const hex = color.slice(1);
    /**
     * ⚠️ `parseInt(…, 16)` 对非十六进制字符返回 **`NaN`**，而长度是合法的
     * （`"#gggggg"`）→ 旧实现把 `NaN` 一路带进 `rgbToHsv`：`Math.max/min(NaN…)` 是 `NaN`、
     * `max !== min` 恒真、`case r/g/b` 全不匹配 ⇒ 返回 `[NaN, NaN, NaN]`。
     * 于是 `hueValue/saturationValue/brightnessValue` 被污染，`hexValue` 变成 `"#NaNNaNNaN"`，
     * `emitColor()` 把 **`"#NaNNaNNaN80"`** 交给消费者 `v-model` —— 浏览器静默忽略这个色值，
     * 颜色选择器看起来「点了没反应」。
     * 判据：`parseInt` 的结果必须校验，任何一位解不出来就整条判为非法颜色。
     */
    let r: number,
      g: number,
      b: number,
      a = 1;
    if (hex.length === 3) {
      r = parseInt((hex[0] || "0") + (hex[0] || "0"), 16);
      g = parseInt((hex[1] || "0") + (hex[1] || "0"), 16);
      b = parseInt((hex[2] || "0") + (hex[2] || "0"), 16);
    } else if (hex.length === 6) {
      r = parseInt(hex.slice(0, 2), 16);
      g = parseInt(hex.slice(2, 4), 16);
      b = parseInt(hex.slice(4, 6), 16);
    } else if (hex.length === 8) {
      r = parseInt(hex.slice(0, 2), 16);
      g = parseInt(hex.slice(2, 4), 16);
      b = parseInt(hex.slice(4, 6), 16);
      a = parseInt(hex.slice(6, 8), 16) / 255;
    } else {
      return null;
    }
    if (![r, g, b, a].every(Number.isFinite)) return null;
    const [h, s, v] = rgbToHsv(r, g, b);
    return { h, s: s * 100, b: v * 100, a };
  }
  // Handle rgb / rgba
  const rgbMatch = color.match(
    /^rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)$/,
  );
  if (rgbMatch) {
    const r = Math.min(255, Math.max(0, parseInt(rgbMatch[1] || "0")));
    const g = Math.min(255, Math.max(0, parseInt(rgbMatch[2] || "0")));
    const b = Math.min(255, Math.max(0, parseInt(rgbMatch[3] || "0")));
    const a = rgbMatch[4] !== undefined ? Math.min(1, Math.max(0, parseFloat(rgbMatch[4]))) : 1;
    const [h, s, v] = rgbToHsv(r, g, b);
    return { h, s: s * 100, b: v * 100, a };
  }
  return null;
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;
  if (max !== min) {
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s, v];
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  h /= 360;
  s /= 100;
  v /= 100;
  let r = 0,
    g = 0,
    b = 0;
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  switch (i % 6) {
    case 0:
      r = v;
      g = t;
      b = p;
      break;
    case 1:
      r = q;
      g = v;
      b = p;
      break;
    case 2:
      r = p;
      g = v;
      b = t;
      break;
    case 3:
      r = p;
      g = q;
      b = v;
      break;
    case 4:
      r = t;
      g = p;
      b = v;
      break;
    case 5:
      r = v;
      g = p;
      b = q;
      break;
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

// Computed values
const hexValue = computed(() => {
  const [r, g, b] = hsvToRgb(hueValue.value, saturationValue.value, brightnessValue.value);
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`.toUpperCase();
});

const rgbValue = computed(() => {
  const [r, g, b] = hsvToRgb(hueValue.value, saturationValue.value, brightnessValue.value);
  return { r, g, b };
});

const displayValue = computed(() => {
  const hex = hexValue.value;
  if (props.showAlpha && alphaValue.value < 1) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alphaValue.value})`;
  }
  return hex;
});

const hueColor = computed(() => {
  return `hsl(${hueValue.value}, 100%, 50%)`;
});

const saturationPosition = computed(() => ({
  x: saturationValue.value,
  y: 100 - brightnessValue.value,
}));

function updateDropdownPosition() {
  if (!pickerRef.value || !visible.value) return;
  const rect = pickerRef.value.getBoundingClientRect();
  cachedDropdownStyle.value = {
    position: "fixed",
    top: `${rect.bottom + 4}px`,
    left: `${rect.left}px`,
    zIndex: String(Z_INDEX.OVERLAY),
  };
}

function handleWindowScroll() {
  if (visible.value) updateDropdownPosition();
}
function handleWindowResize() {
  if (visible.value) updateDropdownPosition();
}

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const attrs = useAttrs();
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const mergedId = computed<string | undefined>(() => {
  if (attrs.id !== undefined && attrs.id !== null) return String(attrs.id);
  return formItemContext?.inputId;
});

/**
 * 根元素属性。
 * ⚠️ 必须剔除 `id`：它已由 `mergedId` 消费并落到内部 `<input>`；
 *    若同时透传到根 div，同一份 id 会在文档里出现两次（重复 id）。
 * `class` / `style` 与根上的 `:class` 由 Vue 自动合并，不需要特殊处理。
 *
 * 校验错误态（`aria-invalid` / `aria-describedby`）挂到**根交互元素**
 * （`div[role="combobox"]`，`tabindex="0"`）—— 不能只挂内部 `<input>`：
 * `editable=false` 时那个 input 根本不渲染。外部显式传入的同名属性优先。
 * 合并进同一个对象而不是模板里再加一条 `v-bind`：同一元素上两个 `v-bind`
 * 会让 Vue 抛 `Duplicate attribute`。
 */
const restAttrs = computed(() => {
  const { id: _ignored, ...rest } = attrs;
  void _ignored;
  return { ...formItemContext?.errorAriaAttrs?.value, ...rest };
});
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

/** 面板 id（`aria-controls` 的目标；关闭时撤销引用） */
const a11yUid = useId();
const panelId = computed(() => `yd-color-picker-panel-${a11yUid}`);

// Wrapper classes
const wrapperClasses = computed(() => {
  const resolvedVariant = props.variant === "default" ? "outlined" : props.variant;
  return cn(
    "yd-color-picker-wrapper",
    `yd-color-picker-wrapper--${resolvedSize.value}`,
    `yd-color-picker-wrapper--${resolvedVariant}`,
    isDisabled.value && "yd-color-picker-wrapper--disabled",
    props.error && "yd-color-picker-wrapper--error",
  );
});

const dropdownStyle = cachedDropdownStyle;

function emitColor() {
  let color = hexValue.value;
  if (props.showAlpha && alphaValue.value < 1) {
    /**
     * ⚠️ `hexValue` 由内部 h/s/v 构造，正常路径一定合法；但 `parseInt(…,16)` 对任何
     * 意外字符都返回 `NaN`，而下游 `NaN.toString(16)` 是 `"NaN"` —— 直接把
     * `"#NaNNaNNaN80"` 交给消费者的 `v-model`（第九十二轮）。宁可原样回退到 hex，
     * 也不要把非法值写进用户的表单数据。
     */
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    if ([r, g, b].every(Number.isFinite)) {
      const a = Math.round(alphaValue.value * 255)
        .toString(16)
        .padStart(2, "0");
      color = `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}${a}`;
    }
  }
  emit("update:modelValue", color);
  emit("change", color);
}

function handleInput(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  const parsed = parseColor(value);
  if (parsed) {
    hueValue.value = parsed.h;
    saturationValue.value = parsed.s;
    brightnessValue.value = parsed.b;
    emitColor();
  }
}

function handleHexInput(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  const parsed = parseColor(value);
  if (parsed) {
    hueValue.value = parsed.h;
    saturationValue.value = parsed.s;
    brightnessValue.value = parsed.b;
    emitColor();
  }
}

function handleRgbInput(channel: "r" | "g" | "b", event: Event) {
  const value = parseInt((event.target as HTMLInputElement).value) || 0;
  const rgb = rgbValue.value;
  const newRgb = { ...rgb, [channel]: Math.min(255, Math.max(0, value)) };
  const [h, s, v] = rgbToHsv(newRgb.r, newRgb.g, newRgb.b);
  hueValue.value = h;
  saturationValue.value = s * 100;
  brightnessValue.value = v * 100;
  emitColor();
}

function handleAlphaInput(event: Event) {
  const value = parseInt((event.target as HTMLInputElement).value) || 0;
  alphaValue.value = Math.min(100, Math.max(0, value)) / 100;
  emitColor();
}

function handlePresetClick(color: string) {
  const parsed = parseColor(color);
  if (parsed) {
    hueValue.value = parsed.h;
    saturationValue.value = parsed.s;
    brightnessValue.value = parsed.b;
    alphaValue.value = parsed.a;
    emitColor();
  }
}

function handleClear() {
  emit("update:modelValue", "");
  emit("change", "");
}

function togglePicker() {
  if (isDisabled.value) return;
  visible.value = !visible.value;
  if (visible.value) {
    nextTick(() => updateDropdownPosition());
  }
}

function handleFocus(event: FocusEvent) {
  emit("focus", event);
}
function handleBlur(event: FocusEvent) {
  emit("blur", event);
}

/**
 * `(clientX - rect.left) / rect.width` 在宽度为 0 时是 `NaN`（`0/0`），而
 * **`Math.min/max` 拦不住 NaN** —— 会一路写进 `saturationValue` / `hueValue` /
 * `alphaValue`，再由 `emitColor()` 拼成 `hsla(NaN, …)` 发给消费者，**污染的是数据**。
 * 面板初次展开 / `width: 0` 过渡态都可能命中，此时几何不可用，唯一合理语义是不更新。
 */
function ratioFromRect(position: number, start: number, size: number): number | null {
  if (!Number.isFinite(size) || size <= 0) return null;
  return Math.min(100, Math.max(0, ((position - start) / size) * 100));
}

function updateSaturation(e: MouseEvent) {
  if (!saturationRef.value) return;
  const rect = saturationRef.value.getBoundingClientRect();
  const x = ratioFromRect(e.clientX, rect.left, rect.width);
  const y = ratioFromRect(e.clientY, rect.top, rect.height);
  if (x === null || y === null) return;
  saturationValue.value = x;
  brightnessValue.value = 100 - y;
  emitColor();
}

function updateHue(e: MouseEvent) {
  if (!hueRef.value) return;
  const rect = hueRef.value.getBoundingClientRect();
  const x = ratioFromRect(e.clientX, rect.left, rect.width);
  if (x === null) return;
  hueValue.value = x * 3.6;
  emitColor();
}

function updateAlpha(e: MouseEvent) {
  if (!alphaRef.value) return;
  const rect = alphaRef.value.getBoundingClientRect();
  const x = ratioFromRect(e.clientX, rect.left, rect.width);
  if (x === null) return;
  alphaValue.value = x / 100;
  emitColor();
}

function handleClickOutside(event: MouseEvent) {
  if (pickerRef.value && !pickerRef.value.contains(event.target as Node)) visible.value = false;
}

const unsubscribeClick = onEvent("click", (e) => handleClickOutside(e as MouseEvent));
const unsubscribeScroll = onEvent("scroll", handleWindowScroll, true);
const unsubscribeResize = onEvent("resize", handleWindowResize);

onUnmounted(() => {
  unsubscribeClick();
  unsubscribeScroll();
  unsubscribeResize();
});
</script>
