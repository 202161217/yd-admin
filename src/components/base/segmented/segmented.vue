<template>
  <div
    :class="rootClasses"
    role="radiogroup"
    @keydown.left.prevent="move(-1)"
    @keydown.right.prevent="move(1)"
  >
    <button
      v-for="(opt, index) in normalized"
      :key="String(opt.value)"
      type="button"
      role="radio"
      :aria-checked="opt.value === modelValue"
      :aria-label="opt.label"
      :class="[
        e('item'),
        {
          [em('item', 'selected')]: opt.value === modelValue,
          [em('item', 'disabled')]: opt.disabled,
        },
      ]"
      :disabled="opt.disabled || disabled"
      :tabindex="opt.value === modelValue ? 0 : -1"
      @click="select(opt)"
    >
      <slot name="item" :option="opt" :index="index">{{ opt.label }}</slot>
    </button>
  </div>
</template>

<script setup lang="ts">
import "./segmented.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import type { SegmentedEmits, SegmentedProps } from "./types";

defineOptions({
  name: "YdSegmented",
});

interface Props extends SegmentedProps {}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  options: () => [],
  block: false,
  size: "medium",
  disabled: false,
});

const emit = defineEmits<SegmentedEmits>();

const { b, e, m, em } = useNamespace("yd-segmented");

const rootClasses = computed(() =>
  cn(b(), m(props.size), props.block && m("block"), props.disabled && m("disabled")),
);

const normalized = computed<{ label: string; value: string | number; disabled: boolean }[]>(() =>
  (props.options ?? []).map((opt) =>
    typeof opt === "object"
      ? { label: opt.label ?? String(opt.value), value: opt.value, disabled: !!opt.disabled }
      : { label: String(opt), value: opt, disabled: false },
  ),
);

function select(opt: { value: string | number; disabled: boolean }) {
  if (opt.disabled || props.disabled) return;
  if (opt.value === props.modelValue) return;
  emit("update:modelValue", opt.value);
  emit("change", opt.value);
}

/** 键盘左右导航（WAI-ARIA radiogroup 模式）：移动到相邻可用选项并选中 */
function move(delta: number) {
  if (props.disabled) return;
  const list = normalized.value;
  if (list.length === 0) return;
  const currentIndex = list.findIndex((o) => o.value === props.modelValue);
  for (let step = 1; step <= list.length; step++) {
    const next = list[(currentIndex + delta * step + list.length * step) % list.length];
    if (next && !next.disabled) {
      select(next);
      return;
    }
  }
}
</script>
