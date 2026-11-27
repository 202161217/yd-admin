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

/**
 * 归一后的每行列数。
 *
 * `column` 同时是**除数之外的分组边界**：它既被写进 `grid-template-columns`（模板的
 * `repeat(column, 1fr)`），又是 `span` 的钳制上界。脏值实测：
 *  - `column=-2` → 单元格内联 `grid-column: span -2`（**非法 CSS**，整表布局错乱）；
 *  - `NaN` → 所有 `span` 变 `NaN`（同样非法）；
 *  - `0` → `used >= 0` 恒真，**每项单独占一整行**（列宽塌成一列）。
 * 下限取 1：0 列没有可渲染的网格。
 */
const safeColumn = computed(() => {
  const v = props.column;
  if (typeof v !== "number" || !Number.isFinite(v)) return 3;
  return Math.max(1, Math.floor(v));
});

/** 按 column 与 span 将 items 切分为行（span 超出行宽时截断到行尾） */
const rows = computed<{ item: DescriptionsItem; span: number }[][]>(() => {
  const result: { item: DescriptionsItem; span: number }[][] = [];
  const column = safeColumn.value;
  let row: { item: DescriptionsItem; span: number }[] = [];
  let used = 0;
  for (const item of props.items ?? []) {
    // 数组项为 `null`（后端稀疏结果、`any` 化的接口层）时 `item.span` 直接抛
    // TypeError，整块描述列表挂载即崩。null 项没有可渲染内容，跳过。
    if (!item) continue;
    const span = Math.min(Math.max(item.span ?? 1, 1), column);
    if (used + span > column && row.length > 0) {
      result.push(row);
      row = [];
      used = 0;
    }
    const effective = Math.min(span, column - used) || 1;
    row.push({ item, span: effective });
    used += effective;
    if (used >= column) {
      result.push(row);
      row = [];
      used = 0;
    }
  }
  if (row.length > 0) result.push(row);
  return result;
});
</script>
