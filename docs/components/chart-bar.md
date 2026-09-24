# ChartBar 柱状图

用于展示分类数据的对比。

## 基本用法

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartBar :data="data" xField="category" yField="value" height="300" />
  </div>
</template>

<script setup>
const data = [
  { category: "A", value: 120 },
  { category: "B", value: 200 },
  { category: "C", value: 150 },
  { category: "D", value: 80 },
  { category: "E", value: 70 },
];
</script>
```

:::

## 分组柱状图

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartBar :data="data" xField="category" yField="value" seriesField="type" height="300" />
  </div>
</template>

<script setup>
const data = [
  { category: "Q1", value: 120, type: "收入" },
  { category: "Q2", value: 200, type: "收入" },
  { category: "Q3", value: 150, type: "收入" },
  { category: "Q4", value: 80, type: "收入" },
  { category: "Q1", value: 90, type: "支出" },
  { category: "Q2", value: 160, type: "支出" },
  { category: "Q3", value: 120, type: "支出" },
  { category: "Q4", value: 70, type: "支出" },
];
</script>
```

:::

## 属性

| 属性名      | 类型               | 默认值   | 说明           |
| ----------- | ------------------ | -------- | -------------- |
| data        | `array`            | `[]`     | 图表数据源     |
| xField      | `string`           | `'x'`    | X 轴字段名     |
| yField      | `string`           | `'y'`    | Y 轴字段名     |
| seriesField | `string`           | `''`     | 分组字段名     |
| height      | `number \| string` | `'auto'` | SVG 高度       |
| colors      | `string[]`         | `—`      | 自定义颜色数组 |
