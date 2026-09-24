# ChartPie 饼图

用于展示各项数据的占比关系。

## 基本用法

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartPie :data="data" angleField="value" colorField="type" height="300" />
  </div>
</template>

<script setup>
const data = [
  { type: "直接访问", value: 335 },
  { type: "邮件营销", value: 310 },
  { type: "联盟广告", value: 234 },
  { type: "视频广告", value: 135 },
  { type: "搜索引擎", value: 1548 },
];
</script>
```

:::

## 属性

| 属性名     | 类型               | 默认值    | 说明           |
| ---------- | ------------------ | --------- | -------------- |
| data       | `array`            | `[]`      | 图表数据源     |
| angleField | `string`           | `'value'` | 数值字段名     |
| colorField | `string`           | `'name'`  | 分类字段名     |
| height     | `number \| string` | `'auto'`  | SVG 高度       |
| colors     | `string[]`         | `—`       | 自定义颜色数组 |
