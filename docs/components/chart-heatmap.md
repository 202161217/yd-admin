# ChartHeatmap 热力图

用于展示二维数据的密度分布。

## 基本用法

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartHeatmap :data="data" xField="x" yField="y" colorField="value" height="320" />
  </div>
</template>

<script setup>
const data = [];
const days = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
const hours = ["8:00", "10:00", "14:00", "16:00", "18:00"];
for (const d of days) {
  for (const h of hours) {
    data.push({ x: d, y: h, value: Math.floor(Math.random() * 100) });
  }
}
</script>
```

:::

## 属性

| 属性名     | 类型               | 默认值    | 说明           |
| ---------- | ------------------ | --------- | -------------- |
| data       | `array`            | `[]`      | 图表数据源     |
| xField     | `string`           | `'x'`     | X 轴字段名     |
| yField     | `string`           | `'y'`     | Y 轴字段名     |
| colorField | `string`           | `'value'` | 颜色映射字段名 |
| height     | `number \| string` | `'auto'`  | SVG 高度       |
| colors     | `string[]`         | `—`       | 自定义颜色数组 |
