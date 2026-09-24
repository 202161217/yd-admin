# ChartTree 树图

用于展示层次结构数据的占比关系。

## 基本用法

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartTree
      :data="data"
      nameField="name"
      valueField="value"
      categoryField="category"
      height="400"
    />
  </div>
</template>

<script setup>
const data = [
  { name: "React", value: 120, category: "前端" },
  { name: "Vue", value: 98, category: "前端" },
  { name: "Angular", value: 60, category: "前端" },
  { name: "Node.js", value: 140, category: "后端" },
  { name: "Python", value: 130, category: "后端" },
  { name: "Go", value: 80, category: "后端" },
  { name: "Java", value: 100, category: "后端" },
  { name: "MySQL", value: 95, category: "数据库" },
  { name: "MongoDB", value: 70, category: "数据库" },
  { name: "Redis", value: 55, category: "数据库" },
];
</script>
```

:::

## 属性

| 属性名        | 类型               | 默认值       | 说明           |
| ------------- | ------------------ | ------------ | -------------- |
| data          | `array`            | `[]`         | 图表数据源     |
| nameField     | `string`           | `'name'`     | 名称字段名     |
| valueField    | `string`           | `'value'`    | 数值字段名     |
| categoryField | `string`           | `'category'` | 分类字段名     |
| height        | `number \| string` | `'auto'`     | SVG 高度       |
| colors        | `string[]`         | `—`          | 自定义颜色数组 |
