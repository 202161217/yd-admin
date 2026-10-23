# ChartBar 柱状图

用于展示分类数据的对比。

<script setup lang="ts">
</script>

## 基本用法

`data` 是 `{ label, value }[]`：`label` 作类目轴、`value` 作数值。

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartBar :data="data" :height="300" />
  </div>
</template>

<script setup>
const data = [
  { label: "A", value: 120 },
  { label: "B", value: 200 },
  { label: "C", value: 150 },
  { label: "D", value: 80 },
  { label: "E", value: 70 },
];
</script>
```

:::

## 分组柱状图

多系列用 `categories` + `series`（每项 `{ name, data: number[] }`）。`data` 与 `series` 二选一，`series` 优先。

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartBar :categories="categories" :series="series" :height="300" />
  </div>
</template>

<script setup>
const categories = ["Q1", "Q2", "Q3", "Q4"];
const series = [
  { name: "收入", data: [120, 200, 150, 80] },
  { name: "支出", data: [90, 160, 120, 70] },
];
</script>
```

:::

## 堆叠与数值标签

`stacked` 把多系列堆叠，`show-bar-label` 在柱体上直接标数值。

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartBar
      :categories="categories"
      :series="series"
      stacked
      show-bar-label
      bar-label-position="inside"
      :height="300"
    />
  </div>
</template>

<script setup>
const categories = ["Q1", "Q2", "Q3", "Q4"];
const series = [
  { name: "收入", data: [120, 200, 150, 80] },
  { name: "支出", data: [90, 160, 120, 70] },
];
</script>
```

:::

## 属性

| 属性名            | 类型                                                                 | 默认值           | 说明                                                                 |
| ----------------- | -------------------------------------------------------------------- | ---------------- | -------------------------------------------------------------------- |
| data              | `Array<{ label: string; value: number }>`                            | `[]`             | 单系列数据；与 `series` 二选一，`series` 优先                        |
| categories        | `string[]`                                                           | `[]`             | 类目轴；不传时由 `data[].label` 推导                                 |
| series            | `Array<{ name: string; data: number[] }>`                            | `[]`             | 多系列数据                                                           |
| height            | `number`                                                             | `300`            | 图表高度（px）                                                       |
| barRadius         | `number`                                                             | `2`              | 柱体圆角                                                             |
| barWidth          | `number`                                                             | 自动计算         | 柱宽（px）；不传按类目间距推导                                       |
| showGrid          | `boolean`                                                            | `true`           | 是否显示网格线                                                       |
| showAxis          | `boolean`                                                            | `true`           | 是否显示坐标轴                                                       |
| showLabel         | `boolean`                                                            | `true`           | 是否显示类目轴文案（关掉仍保留刻度线）                               |
| labelPosition     | `'top' &#124; 'inside'`                                              | `'top'`          | 类目轴文案位置：`top` 轴外侧旋转 -30°；`inside` 绘图区内侧居中不旋转 |
| showBarLabel      | `boolean`                                                            | `false`          | 是否在柱体上显示数值                                                 |
| barLabelPosition  | `'top' &#124; 'inside'`                                              | `'top'`          | 柱体数值标签位置                                                     |
| stacked           | `boolean`                                                            | `false`          | 是否堆叠                                                             |
| colors            | `string[]`                                                           | 内置 4 色        | 自定义颜色数组                                                       |
| showTooltip       | `boolean`                                                            | `true`           | 是否显示 tooltip                                                     |
| valueFormatter    | `(v: number) => string`                                              | —                | 数值格式化（轴 / 标签 / tooltip 共用）                               |
| emptyText         | `string`                                                             | i18n「暂无数据」 | 空数据文案                                                           |
| animationDuration | `number`                                                             | `300`            | 入场动画时长（ms）                                                   |
| animated          | `boolean`                                                            | `true`           | 是否启用入场动画                                                     |
| dataZoom          | `boolean`                                                            | `false`          | 是否启用刷选缩放                                                     |
| markLines         | `Array<{ value: number; label?: string; color?: string }>`           | —                | 标记线                                                               |
| markPoints        | `MarkPointConfig[]`                                                  | —                | 标记点                                                               |
| sampling          | `'lttb' &#124; 'minmax' &#124; 'none'`                               | `'none'`         | 大数据降采样策略                                                     |
| highlightedIndex  | `number`                                                             | —                | 外部高亮某个柱体下标                                                 |
| racingData        | `Array<{ time?: string; data: { label: string; value: number }[] }>` | —                | 动态柱状赛数据（传入后隐藏常规柱体）                                 |
| racingInterval    | `number`                                                             | `500`            | 赛跑帧间隔（ms）                                                     |
| racingAutoPlay    | `boolean`                                                            | `false`          | 挂载后自动播放                                                       |
