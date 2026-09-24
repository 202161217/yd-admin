# ChartFunnel 漏斗图

用于展示转化率或流程中各环节的数值递变。

## 基本用法

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartFunnel :data="data" stageField="stage" valueField="value" height="400" />
  </div>
</template>

<script setup>
const data = [
  { stage: "访问", value: 10000 },
  { stage: "注册", value: 6000 },
  { stage: "下单", value: 3000 },
  { stage: "支付", value: 2000 },
  { stage: "复购", value: 800 },
];
</script>
```

:::

## 属性

| 属性名     | 类型               | 默认值    | 说明           |
| ---------- | ------------------ | --------- | -------------- |
| data       | `array`            | `[]`      | 图表数据源     |
| stageField | `string`           | `'stage'` | 阶段字段名     |
| valueField | `string`           | `'value'` | 数值字段名     |
| height     | `number \| string` | `'auto'`  | SVG 高度       |
| colors     | `string[]`         | `—`       | 自定义颜色数组 |
