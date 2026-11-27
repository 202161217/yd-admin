<template>
  <div
    :class="rateClasses"
    role="radiogroup"
    :aria-label="formItemContext?.labelId ? undefined : t('rate.ratingLabel')"
    :aria-labelledby="formItemContext?.labelId"
    v-bind="formItemContext?.errorAriaAttrs?.value"
  >
    <template v-for="i in safeCount" :key="i">
      <span
        :class="[
          e('star'),
          {
            [e('star--active')]: hoverValue ? i <= hoverValue : i <= modelValue,
            [e('star--half')]: hoverValue
              ? i - 0.5 <= hoverValue && i > hoverValue
              : i - 0.5 <= modelValue && i > modelValue,
          },
        ]"
        role="radio"
        :aria-checked="i === checkedIndex"
        :aria-label="t('rate.starLabel', { n: i })"
        :tabindex="isDisabled ? -1 : i === focusIndex ? 0 : -1"
        @click="handleClick(i, $event)"
        @mouseenter="handleHover(i)"
        @mouseleave="handleHover(0)"
        @keydown.enter="handleClick(i, $event)"
        @keydown.space.prevent="handleClick(i, $event)"
        @keydown="handleKeydown(i, $event)"
        @focus="focusIndex = i"
      >
        <YdIcon name="star" :size="iconSize" />
      </span>
    </template>
    <span v-if="showText" :class="e('text')">{{
      textsSafe[Math.ceil(modelValue) - 1] || t("rate.score", { value: modelValue })
    }}</span>
  </div>
</template>

<script setup lang="ts">
import "./rate.css";
import { computed, inject, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import { t } from "../../../locales";
import type { ComponentSize } from "../../../types";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import type { FormItemContext } from "../../../constants/injection-keys";
import type { FormContext } from "../../form/types";
import YdIcon from "../icon/icon.vue";
const { e } = useNamespace("yd-rate");

defineOptions({ name: "YdRate" });

interface Props {
  modelValue?: number;
  count?: number;
  disabled?: boolean;
  allowHalf?: boolean;
  showText?: boolean;
  texts?: string[];
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: 0,
  count: 5,
  disabled: false,
  allowHalf: false,
  showText: false,
  texts: () => [t("rate.terrible"), t("rate.bad"), t("rate.ok"), t("rate.good"), t("rate.great")],
  size: undefined,
});

interface Emits {
  (e: "update:modelValue", value: number): void;
  (e: "change", value: number): void;
}

const emit = defineEmits<Emits>();
const hoverValue = ref(0);

/**
 * 归一后的辅助文字表。
 *
 * 模板在 `showText` 为真时用 `texts[...]` 取值 —— `withDefaults` 只兜 `undefined`，
 * 消费者显式传 `:texts="null"` 时下标访问抛 `Cannot read properties of null (reading '0')`，
 * 整块评分挂载即崩（`showText` 默认 false，所以只有开启文字时才暴露）。
 */
const textsSafe = computed(() => (Array.isArray(props.texts) ? props.texts : []));

/**
 * 归一后的星数。
 *
 * `count` 直接驱动 `v-for`，三类脏值各有不同的坏结果（与 `pin-input.length` 同族）：
 *  - `NaN` / 负数 / `0` / `null` → 渲染 **0 颗星**，组件静默变成空 div，调用方看不出原因；
 *  - `Infinity` → `v-for` 无限循环（Vue 会抛 `Maximum recursive updates` 或直接卡死）；
 *  - 极大值 → 挂载数万个节点。
 * 取整并落到 `[1, 20]`：评分刻度超过 20 星在业务上没有意义（`pin-input` 定的上限是 32，那里是 OTP 格数）。
 *
 * ⚠️ 下限必须是 1 而不是 0：`count=0` 看似「合法」（用户可能想隐藏评分），
 * 但此时 `checkedIndex` / `focusIndex` / 半星计算全部无意义，且 `showText` 仍渲染文案 ——
 * 属于「藏着半个组件」的状态。要让评分不可见应该用 `v-if`，而不是把星数设成 0。
 */
const safeCount = computed(() => {
  const v = props.count;
  if (typeof v !== "number" || !Number.isFinite(v)) return 5;
  return Math.min(20, Math.max(1, Math.floor(v)));
});

/**
 * radiogroup 的 roving tabindex：整组只有一个 tab stop。
 * 没有选中值时落在第 1 颗，否则落在当前分值对应的那颗。
 */
const focusIndex = ref(1);
watch(
  () => props.modelValue,
  (v) => {
    if (v > 0) focusIndex.value = Math.min(Math.ceil(v), safeCount.value);
  },
  { immediate: true },
);

/**
 * 半星值 2.5 → 第 3 颗（向上取整）；0 → 无选中。
 *
 * ⚠️ 必须与 `focusIndex` 一样夹到 `safeCount`：`modelValue` 是受控 prop，
 * 消费者按自己的业务（如把评分从 5 星改成 `count=3` 的紧凑展示）传 `4` / `Infinity`
 * 时，`aria-checked` 只在「第 i 颗 === checkedIndex」时置真 —— 越界值让**每一颗都不匹配**，
 * 整个 radiogroup 一个选中项都没有，读屏无法播报当前分值，界面也零高亮。
 * `focusIndex` 的 watch 早就夹过，这里是同文件内的漏改。
 */
const checkedIndex = computed(() => {
  const v = props.modelValue;
  // `NaN` 无「饱和」语义（比较恒 false）⇒ 无选中；`Infinity` 是「远超上限」⇒ 饱和到最后一颗，
  // 与上面 `focusIndex` 的 `Math.min(Math.ceil(v), safeCount)` 同口径。
  if (typeof v !== "number" || Number.isNaN(v) || v <= 0) return 0;
  return Math.min(Math.ceil(v), safeCount.value);
});

const { size: configSize } = useConfig();
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const ICON_SIZE_MAP: Record<ComponentSize, number> = {
  mini: 12,
  small: 14,
  medium: 18,
  large: 22,
};
const iconSize = computed(() => ICON_SIZE_MAP[resolvedSize.value]);

const rateClasses = computed(() =>
  cn("yd-rate", `yd-rate--${resolvedSize.value}`, isDisabled.value && "yd-rate--disabled"),
);

function handleClick(index: number, event: MouseEvent | KeyboardEvent) {
  if (isDisabled.value) return;
  let value = index;
  if (props.allowHalf && event instanceof MouseEvent) {
    const starEl = event.currentTarget as HTMLElement;
    const rect = starEl.getBoundingClientRect();
    const isLeftHalf = event.clientX - rect.left < rect.width / 2;
    if (isLeftHalf) value = index - 0.5;
  }
  emit("update:modelValue", value);
  emit("change", value);
}

function handleHover(index: number) {
  if (!isDisabled.value) hoverValue.value = index;
}

/**
 * radiogroup 的方向键：左右/上下移动并**立即选中**（WAI-ARIA 单选组惯例）。
 * 焦点跟随移动，否则 roving tabindex 的基准会停在原处。
 */
function handleKeydown(index: number, event: KeyboardEvent) {
  if (isDisabled.value) return;
  const last = safeCount.value;
  let next: number | null = null;
  switch (event.key) {
    case "ArrowRight":
    case "ArrowDown":
      next = Math.min(index + 1, last);
      break;
    case "ArrowLeft":
    case "ArrowUp":
      next = Math.max(index - 1, 1);
      break;
    case "Home":
      next = 1;
      break;
    case "End":
      next = last;
      break;
  }
  if (next === null) return;
  event.preventDefault();
  focusIndex.value = next;
  const group = (event.currentTarget as HTMLElement).parentElement;
  group?.querySelectorAll<HTMLElement>('[role="radio"]')[next - 1]?.focus();
  emit("update:modelValue", next);
  emit("change", next);
}
</script>
