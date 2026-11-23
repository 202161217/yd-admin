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
      :aria-checked="index === selectedIndex"
      :aria-label="opt.label"
      :class="[
        e('item'),
        {
          [em('item', 'selected')]: index === selectedIndex,
          [em('item', 'disabled')]: opt.disabled,
        },
      ]"
      :disabled="opt.disabled || isDisabled"
      :tabindex="index === tabbableIndex ? 0 : -1"
      @click="select(opt)"
    >
      <slot name="item" :option="opt" :index="index">{{ opt.label }}</slot>
    </button>
  </div>
</template>

<script setup lang="ts">
import "./segmented.css";
import { computed, inject } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
import type { FormContext } from "../../form/types";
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

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
/** `<YdForm disabled>` 的全局禁用；同族控件都走这条链，本组件原先漏了 */
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);

const rootClasses = computed(() =>
  cn(b(), m(props.size), props.block && m("block"), isDisabled.value && m("disabled")),
);

const normalized = computed<{ label: string; value: string | number; disabled: boolean }[]>(() =>
  (props.options ?? []).map((opt) =>
    typeof opt === "object"
      ? { label: opt.label ?? String(opt.value), value: opt.value, disabled: !!opt.disabled }
      : { label: String(opt), value: opt, disabled: false },
  ),
);

function select(opt: { value: string | number; disabled: boolean }) {
  if (opt.disabled || isDisabled.value) return;
  // 与 tabbableIndex 同口径：内部按字符串比对，emit 仍回写原值类型
  if (String(opt.value) === String(props.modelValue)) return;
  emit("update:modelValue", opt.value);
  emit("change", opt.value);
}

/** 选中项下标（-1 = 无选中）。供 aria-checked / 选中类 / tabindex 落点共用同一口径 */
const selectedIndex = computed(() => {
  const list = normalized.value;
  return list.findIndex((o) => String(o.value) === String(props.modelValue));
});

/**
 * roving tabindex 的落点：选中项优先；未选中（或选中项被禁用）时回落到首个可用项。
 * 否则整组所有按钮都是 -1，键盘永远 Tab 不进这组控件。
 */
const tabbableIndex = computed(() => {
  if (isDisabled.value) return -1;
  const list = normalized.value;
  const selected = selectedIndex.value;
  if (selected >= 0 && !list[selected]!.disabled) return selected;
  return list.findIndex((o) => !o.disabled);
});

/** 键盘左右导航（WAI-ARIA radiogroup 模式）：移动到相邻可用选项并选中 */
function move(delta: number) {
  if (isDisabled.value) return;
  const list = normalized.value;
  if (list.length === 0) return;
  const startIndex = selectedIndex.value;
  // 无选中时按 APG：方向键直接选中首个可用项（而不是从回落项再跳一格跳过它）
  if (startIndex < 0) {
    const first = list.find((o) => !o.disabled);
    if (first) select(first);
    return;
  }
  for (let step = 1; step <= list.length; step++) {
    const next = list[(startIndex + delta * step + list.length * step) % list.length];
    if (next && !next.disabled) {
      select(next);
      return;
    }
  }
}
</script>
