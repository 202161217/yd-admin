<template>
  <div :class="rateClasses" role="radiogroup" :aria-label="t('rate.ratingLabel')">
    <template v-for="i in count" :key="i">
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
        :aria-checked="i <= modelValue"
        :aria-label="t('rate.starLabel', { n: i })"
        :tabindex="isDisabled ? -1 : 0"
        @click="handleClick(i, $event)"
        @mouseenter="handleHover(i)"
        @mouseleave="handleHover(0)"
        @keydown.enter="handleClick(i, $event)"
        @keydown.space.prevent="handleClick(i, $event)"
      >
        <YdIcon name="star" :size="iconSize" />
      </span>
    </template>
    <span v-if="showText" :class="e('text')">{{
      texts[Math.ceil(modelValue) - 1] || t("rate.score", { value: modelValue })
    }}</span>
  </div>
</template>

<script setup lang="ts">
import "./rate.css";
import { computed, inject, ref } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import { t } from "../../../locales";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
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
  size: "medium",
});

interface Emits {
  (e: "update:modelValue", value: number): void;
  (e: "change", value: number): void;
}

const emit = defineEmits<Emits>();
const hoverValue = ref(0);

const { size: configSize } = useConfig();
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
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
</script>
