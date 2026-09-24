# ChartLine 折线图

用于展示数据随时间或类别变化的趋势。

## 基本用法

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartLine :data="data" xField="month" yField="sales" smooth :showPoint="true" height="300" />
  </div>
</template>

<script setup>
const data = [
  { month: "1月", sales: 120 },
  { month: "2月", sales: 200 },
  { month: "3月", sales: 150 },
  { month: "4月", sales: 80 },
  { month: "5月", sales: 70 },
  { month: "6月", sales: 110 },
  { month: "7月", sales: 130 },
  { month: "8月", sales: 160 },
];
</script>
```

:::

## 多系列

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartLine
      :data="data"
      xField="month"
      yField="value"
      seriesField="type"
      smooth
      height="300"
    />
  </div>
</template>

<script setup>
const data = [
  { month: "1月", value: 120, type: "计划" },
  { month: "2月", value: 200, type: "计划" },
  { month: "3月", value: 150, type: "计划" },
  { month: "4月", value: 80, type: "计划" },
  { month: "1月", value: 90, type: "实际" },
  { month: "2月", value: 180, type: "实际" },
  { month: "3月", value: 140, type: "实际" },
  { month: "4月", value: 110, type: "实际" },
];
</script>
```

:::

## 面积图模式

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartLine :data="data" xField="year" yField="value" :showArea="true" smooth height="300" />
  </div>
</template>

<script setup>
const data = [
  { year: "2019", value: 400 },
  { year: "2020", value: 600 },
  { year: "2021", value: 800 },
  { year: "2022", value: 700 },
  { year: "2023", value: 900 },
];
</script>
```

:::

## 属性

| 属性名      | 类型               | 默认值   | 说明                 |
| ----------- | ------------------ | -------- | -------------------- |
| data        | `array`            | `[]`     | 图表数据源           |
| xField      | `string`           | `'x'`    | X 轴字段名           |
| yField      | `string`           | `'y'`    | Y 轴字段名           |
| seriesField | `string`           | `''`     | 分组字段名（多系列） |
| height      | `number \| string` | `'auto'` | SVG 高度             |
| smooth      | `boolean`          | `false`  | 是否平滑曲线         |
| showPoint   | `boolean`          | `true`   | 是否显示数据点       |
| showArea    | `boolean`          | `false`  | 是否显示面积填充     |
| colors      | `string[]`         | `—`      | 自定义颜色数组       |
