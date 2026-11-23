<template>
  <div :class="stepperClasses">
    <div
      v-for="(item, index) in items"
      :key="index"
      :class="[
        e('item'),
        {
          [e('item--active')]: index === current,
          [e('item--finish')]: index < current,
          [e('item--error')]: item.status === 'error',
          [e('item--clickable')]: clickable && index <= current,
        },
      ]"
      role="button"
      :tabindex="clickable && index <= current ? 0 : -1"
      :aria-current="index === current ? 'step' : undefined"
      @click="handleClick(index)"
      @keydown.enter="handleClick(index)"
      @keydown.space.prevent="handleClick(index)"
    >
      <div :class="e('icon')">
        <YdIcon v-if="index < current && item.status !== 'error'" name="check" :size="14" />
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

function handleClick(index: number) {
  if (props.readonly) return;
  if (props.clickable && index <= props.current && !props.items[index]?.disabled) {
    emit("click", index);
    if (index !== props.current) {
      emit("change", index);
    }
  }
}
</script>
