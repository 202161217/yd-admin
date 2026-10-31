<template>
  <div :class="rootClasses">
    <div v-if="title || $slots.title" :class="e('title')">
      <slot name="title">{{ title }}</slot>
    </div>
    <div v-if="$slots.extra" :class="e('extra')">
      <slot name="extra" />
    </div>

    <div :class="e('body')">
      <template v-for="(row, rowIndex) in rows" :key="rowIndex">
        <!-- horizontal：标签与内容同行 -->
        <div v-if="direction === 'horizontal'" :class="e('row')">
          <template v-for="(cell, cellIndex) in row" :key="cellIndex">
            <div
              :class="[e('label'), em('label', size)]"
              :style="{ width: bordered ? undefined : labelWidth }"
            >
              {{ cell.item.label }}
            </div>
            <div
              :class="[
                e('content'),
                em('content', size),
                { [em('content', 'bordered')]: bordered },
              ]"
              :style="{ gridColumn: `span ${cell.span}` }"
            >
              <slot name="content" :item="cell.item">{{ cell.item.value }}</slot>
            </div>
          </template>
        </div>
        <!-- vertical：标签与内容分两行 -->
        <template v-else>
          <div :class="e('row')">
            <div
              v-for="(cell, cellIndex) in row"
              :key="cellIndex"
              :class="[e('label'), em('label', size)]"
              :style="{ gridColumn: `span ${cell.span}` }"
            >
              {{ cell.item.label }}
            </div>
          </div>
          <div :class="e('row')">
            <div
              v-for="(cell, cellIndex) in row"
              :key="cellIndex"
              :class="[
                e('content'),
                em('content', size),
                { [em('content', 'bordered')]: bordered },
              ]"
              :style="{ gridColumn: `span ${cell.span}` }"
            >
              <slot name="content" :item="cell.item">{{ cell.item.value }}</slot>
            </div>
          </div>
        </template>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./descriptions.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import type { DescriptionsItem, DescriptionsProps } from "./types";

defineOptions({
  name: "YdDescriptions",
});

interface Props extends DescriptionsProps {}

const props = withDefaults(defineProps<Props>(), {
  title: "",
  items: () => [],
  bordered: false,
  column: 3,
  direction: "horizontal",
  size: "medium",
});

const { b, e, m, em } = useNamespace("yd-descriptions");

const rootClasses = computed(() =>
  cn(b(), m(`direction-${props.direction}`), props.bordered && m("bordered-root")),
);

const labelWidth = computed(() =>
  props.size === "small" ? "72px" : props.size === "large" ? "112px" : "96px",
);

/** 按 column 与 span 将 items 切分为行（span 超出行宽时截断到行尾） */
const rows = computed<{ item: DescriptionsItem; span: number }[][]>(() => {
  const result: { item: DescriptionsItem; span: number }[][] = [];
  let row: { item: DescriptionsItem; span: number }[] = [];
  let used = 0;
  for (const item of props.items ?? []) {
    const span = Math.min(Math.max(item.span ?? 1, 1), props.column);
    if (used + span > props.column && row.length > 0) {
      result.push(row);
      row = [];
      used = 0;
    }
    const effective = Math.min(span, props.column - used) || 1;
    row.push({ item, span: effective });
    used += effective;
    if (used >= props.column) {
      result.push(row);
      row = [];
      used = 0;
    }
  }
  if (row.length > 0) result.push(row);
  return result;
});
</script>
