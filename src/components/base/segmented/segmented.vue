<template>
  <div
    :class="rootClasses"
    ref="rootRef"
    role="radiogroup"
    :aria-label="formItemContext?.labelId ? undefined : ariaLabel || undefined"
    :aria-labelledby="formItemContext?.labelId"
    v-bind="formItemContext?.errorAriaAttrs?.value"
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
import { computed, inject, nextTick, ref } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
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
  ariaLabel: "",
});

const emit = defineEmits<SegmentedEmits>();

const { b, e, m, em } = useNamespace("yd-segmented");

const rootRef = ref<HTMLElement>();

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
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

/**
 * 键盘左右导航（WAI-ARIA radiogroup 模式）：移动到相邻可用选项并选中。
 *
 * ⚠️ 焦点必须跟着选中走 —— 这是 roving tabindex 的另一半。只 emit `update:modelValue`
 * 时新项变为 `tabindex=0`、旧项变 `-1`，但 `document.activeElement` 仍停在旧项上：
 * 读屏同时播报「未选中」与「已选中」，且焦点所在的元素已不可 Tab（下一次 Tab 直接
 * 跳出整组）。同族 `rate.vue` 一直是对的，`segmented` 此前漏了这一段。
 *
 * `nextTick` 是必须的：`tabindex` 由 `selectedIndex` 派生，DOM 要等受控回写后才更新。
 */
function move(delta: number) {
  if (isDisabled.value) return;
  const list = normalized.value;
  if (list.length === 0) return;
  const startIndex = selectedIndex.value;
  // 无选中时按 APG：方向键直接选中首个可用项（而不是从回落项再跳一格跳过它）
  if (startIndex < 0) {
    const firstIndex = list.findIndex((o) => !o.disabled);
    if (firstIndex >= 0) {
      select(list[firstIndex]!);
      focusItemAt(firstIndex);
    }
    return;
  }
  for (let step = 1; step <= list.length; step++) {
    const nextIndex = (startIndex + delta * step + list.length * step) % list.length;
    const next = list[nextIndex];
    if (next && !next.disabled) {
      select(next);
      focusItemAt(nextIndex);
      return;
    }
  }
}

/** 把焦点搬到第 index 个 `role="radio"` 上（不传则什么都不做） */
function focusItemAt(index: number) {
  void nextTick(() => {
    const root = rootRef.value;
    if (!root) return;
    root.querySelectorAll<HTMLElement>('[role="radio"]')[index]?.focus();
  });
}
</script>
