# ChartLine 折线图

用于展示数据随时间或类别变化的趋势。

<script setup lang="ts">
</script>

## 基本用法

`data` 是 `{ label, value }[]`：`label` 作类目轴、`value` 作数值。

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartLine :data="data" smooth show-point :height="300" />
  </div>
</template>

<script setup>
const data = [
  { label: "1月", value: 120 },
  { label: "2月", value: 200 },
  { label: "3月", value: 150 },
  { label: "4月", value: 80 },
  { label: "5月", value: 70 },
  { label: "6月", value: 110 },
  { label: "7月", value: 130 },
  { label: "8月", value: 160 },
];
</script>
```

:::

## 多系列

多系列用 `categories` + `series`（每项 `{ name, data: number[] }`）。

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartLine :categories="categories" :series="series" smooth :height="300" />
  </div>
</template>

<script setup>
const categories = ["1月", "2月", "3月", "4月"];
const series = [
  { name: "计划", data: [120, 200, 150, 80] },
  { name: "实际", data: [90, 180, 140, 110] },
];
</script>
```

:::

## 面积图模式

`area` 打开面积填充；`step` 改为阶梯折线。

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartLine :data="data" area smooth :height="300" />
  </div>
</template>

<script setup>
const data = [
  { label: "2019", value: 400 },
  { label: "2020", value: 600 },
  { label: "2021", value: 800 },
  { label: "2022", value: 700 },
  { label: "2023", value: 900 },
];
</script>
```

:::

## 属性

| 属性名                | 类型                                                       | 默认值           | 说明                                         |
| --------------------- | ---------------------------------------------------------- | ---------------- | -------------------------------------------- |
| data                  | `Array<{ label: string; value: number }>`                  | `[]`             | 单系列数据；与 `series` 二选一               |
| categories            | `string[]`                                                 | `[]`             | 类目轴；不传时由 `data[].label` 推导         |
| series                | `Array<{ name: string; data: number[] }>`                  | `[]`             | 多系列数据（优先于 `data`）                  |
| height                | `number`                                                   | `300`            | 图表高度（px），非有限值或 `<= 0` 回落 `400` |
| lineWidth             | `number`                                                   | `2`              | 线宽，非有限值或 `<= 0` 回落 `2`             |
| smooth                | `boolean`                                                  | `false`          | 是否平滑曲线                                 |
| step                  | `boolean`                                                  | `false`          | 是否阶梯折线                                 |
| showPoint             | `boolean`                                                  | `false`          | 是否显示数据点                               |
| area                  | `boolean`                                                  | `false`          | 是否填充面积                                 |
| dashed                | `boolean &#124; string`                                    | `false`          | 虚线；传字符串时作为 dasharray               |
| showGrid              | `boolean`                                                  | `true`           | 是否显示网格线                               |
| colors                | `string[]`                                                 | 内置 5 色        | 自定义颜色数组                               |
| showTooltip           | `boolean`                                                  | `true`           | 是否显示 tooltip                             |
| valueFormatter        | `(v: number) => string`                                    | —                | 数值格式化                                   |
| emptyText             | `string`                                                   | i18n「暂无数据」 | 空数据文案                                   |
| dataZoom              | `boolean`                                                  | `false`          | 是否启用刷选缩放                             |
| markLines             | `Array<{ value: number; label?: string; color?: string }>` | —                | 标记线                                       |
| markPoints            | `MarkPointConfig[]`                                        | —                | 标记点                                       |
| sampling              | `'lttb' &#124; 'minmax' &#124; 'none'`                     | `'none'`         | 大数据降采样策略                             |
| highlightedPointIndex | `number`                                                   | —                | 外部高亮某个数据点下标                       |
| animated              | `boolean`                                                  | `true`           | 是否启用入场动画                             |

## 插槽

| 插槽名 | 说明                                            |
| ------ | ----------------------------------------------- |
| empty  | 空数据状态；不传时渲染 `YdEmpty`（`emptyText`） |
