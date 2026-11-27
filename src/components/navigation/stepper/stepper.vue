<template>
  <div :class="stepperClasses">
    <div
      v-for="(item, index) in items"
      :key="index"
      :class="[
        e('item'),
        {
          [e('item--active')]: index === safeCurrent,
          [e('item--finish')]: index < safeCurrent,
          [e('item--error')]: item.status === 'error',
          [e('item--clickable')]: clickable && index <= safeCurrent,
        },
      ]"
      role="button"
      :tabindex="clickable && index <= safeCurrent ? 0 : -1"
      :aria-current="index === safeCurrent ? 'step' : undefined"
      @click="handleClick(index)"
      @keydown.enter="handleClick(index)"
      @keydown.space.prevent="handleClick(index)"
    >
      <div :class="e('icon')">
        <YdIcon v-if="index < safeCurrent && item.status !== 'error'" name="check" :size="14" />
        <YdIcon v-else-if="item.status === 'error'" name="alert-circle" :size="14" />
        <span v-else>{{ index + 1 }}</span>
      </div>
      <div v-if="index < items.length - 1" :class="e('line')" />
      <div :class="e('content')">
        <div :class="e('title')">{{ item.title }}</div>
        <div v-if="item.description" :class="e('description')">{{ item.description }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./stepper.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import YdIcon from "../../base/icon/icon.vue";
import type { ComponentSize } from "../../../types";
const { e } = useNamespace("yd-stepper");

defineOptions({ name: "YdStepper" });

export interface StepItem {
  title: string;
  description?: string;
  status?: "wait" | "process" | "finish" | "error";
  disabled?: boolean;
}

interface Props {
  items?: StepItem[];
  current?: number;
  direction?: "horizontal" | "vertical";
  size?: ComponentSize;
  clickable?: boolean;
  readonly?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  current: 0,
  direction: "horizontal",
  size: undefined,
  clickable: false,
  readonly: false,
});

const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? configSize.value);

const emit = defineEmits<{
  change: [index: number];
  click: [index: number];
}>();

const stepperClasses = computed(() =>
  cn(
    "yd-stepper",
    `yd-stepper--${props.direction}`,
    `yd-stepper--${resolvedSize.value}`,
    props.clickable && "yd-stepper--clickable",
  ),
);

/**
 * 归一后的当前步骤。
 *
 * `current` 是 `number` —— `NaN` / `±Infinity` / 负数 / 大于 `items.length` 全是合法值，
 * 而它同时驱动四件事：active 高亮、finish 打勾、`tabindex`、`handleClick` 的范围判断。
 * 未归一时三种取值走两个相反的失效方向：
 *
 * ① `current=-1` / `NaN` / `-Infinity`：`index <= current` 恒假 ⇒ **全部步骤 `tabindex="-1"`**，
 *    键盘完全无法到达任何一个，鼠标点击也被 `handleClick` 同样挡掉 ——
 *    文档承诺的 `clickable` 整体失效，且 DOM 上看起来完全正常；
 * ② `Infinity` / 大于总步数：该判据恒真 ⇒ **全部步骤（含 status=error 那一步）都被判为
 *    已完成且全部可点**，用户能"倒退"到任意一步。
 *
 * 两档的 `aria-current` 也都是 0，屏幕阅读器不知道当前在哪一步。
 *
 * `current === items.length`（全部完成、没有当前步）是**合法语义**，不夹到 length-1；
 * 上界取 `items.length` 正是为了保住它。非有限数与负数回落到 0（第一步）。
 */
/**
 * 归一 `items`（与 `context-menu` / `timeline` 等同一形态）。
 *
 * `withDefaults` 只兜 `undefined`：`:items="null"` 时 `null` 原样进来，
 * 下面几行 `.length` / 模板 `v-for` 都会抛 TypeError；数组项为 `null` 时
 * 模板读 `item.status` / `item.title` 同样抛错 —— 整条步骤条白屏。
 *
 * 上界口径不变：归一后 `safeCurrent` 读的是**过滤后**的长度，`null` 项不再占位，
 * 与「消费者本来就没传那一项」行为一致。
 */
const items = computed<StepItem[]>(() => {
  const list = Array.isArray(props.items) ? props.items : [];
  return list.some((item) => !item) ? list.filter(Boolean) : list;
});

const safeCurrent = computed(() => {
  const raw = props.current;
  const value = Number.isFinite(raw) ? Math.floor(raw) : 0;
  return Math.min(items.value.length, Math.max(0, value));
});

function handleClick(index: number) {
  if (props.readonly) return;
  if (props.clickable && index <= safeCurrent.value && !items.value[index]?.disabled) {
    emit("click", index);
    if (index !== safeCurrent.value) {
      emit("change", index);
    }
  }
}
</script>
