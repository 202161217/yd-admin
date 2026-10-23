# ChartTree 树图

用于展示层次结构数据的占比关系（矩形树图 / treemap）。

<script setup lang="ts">
</script>

## 基本用法

`data` 是**层次结构**的单个根节点：`{ name, value?, children? }`。叶子节点用 `value` 决定面积，非叶节点的值由子节点累加。

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartTree :data="data" :height="400" />
  </div>
</template>

<script setup>
const data = {
  name: "技术栈",
  children: [
    {
      name: "前端",
      children: [
        { name: "React", value: 120 },
        { name: "Vue", value: 98 },
        { name: "Angular", value: 60 },
      ],
    },
    {
      name: "后端",
      children: [
        { name: "Node.js", value: 140 },
        { name: "Python", value: 130 },
        { name: "Go", value: 80 },
        { name: "Java", value: 100 },
      ],
    },
    {
      name: "数据库",
      children: [
        { name: "MySQL", value: 95 },
        { name: "MongoDB", value: 70 },
        { name: "Redis", value: 55 },
      ],
    },
  ],
};
</script>
```

:::

## 下钻

`drillable` 打开后，点击非叶节点会下钻到该子树（再点面包屑返回）。

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartTree :data="data" drillable :height="400" />
  </div>
</template>

<script setup>
const data = {
  name: "技术栈",
  children: [
    {
      name: "前端",
      children: [
        { name: "React", value: 120 },
        { name: "Vue", value: 98 },
        { name: "Angular", value: 60 },
      ],
    },
    {
      name: "后端",
      children: [
        { name: "Node.js", value: 140 },
        { name: "Python", value: 130 },
        { name: "Go", value: 80 },
      ],
    },
  ],
};
</script>
```

:::

## 属性

| 属性名           | 类型                    | 默认值           | 说明                                         |
| ---------------- | ----------------------- | ---------------- | -------------------------------------------- |
| data             | `TreeNode`              | —                | 层次数据根节点 `{ name, value?, children? }` |
| height           | `number`                | `400`            | 图表高度（px）                               |
| colors           | `string[]`              | 内置 7 色        | 自定义颜色数组                               |
| padding          | `number`                | `10`             | 节点内边距（px）                             |
| drillable        | `boolean`               | `false`          | 是否支持点击下钻                             |
| showTooltip      | `boolean`               | `true`           | 是否显示 tooltip                             |
| valueFormatter   | `(v: number) => string` | —                | 数值格式化                                   |
| emptyText        | `string`                | i18n「暂无数据」 | 空数据文案                                   |
| highlightedIndex | `number`                | —                | 外部高亮某个叶子下标                         |

## 插槽

| 插槽名 | 作用域参数 | 说明             |
| ------ | ---------- | ---------------- |
| empty  | —          | 空数据自定义内容 |
