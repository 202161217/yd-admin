# ChartHeatmap 热力图

用于展示二维数据的密度分布。

<script setup lang="ts">
</script>

## 基本用法

用 `data`（`{ x, y, value }[]`）+ `columns` 声明列：`x` 必须命中 `columns` 里的某一项，`y` 决定行。

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartHeatmap :columns="hours" :data="data" :height="320" />
  </div>
</template>

<script setup>
const hours = ["8:00", "10:00", "14:00", "16:00", "18:00"];
const days = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
const data = [];
for (const d of days) {
  for (const h of hours) {
    data.push({ x: h, y: d, value: Math.floor(Math.random() * 100) });
  }
}
</script>
```

:::

## 矩阵式数据

已有「行 × 列」矩阵时，直接用 `columns` + `rows`（每行 `{ name, data: number[] }`），无需拍平。

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartHeatmap :columns="columns" :rows="rows" show-visual-map :height="320" />
  </div>
</template>

<script setup>
const columns = ["A", "B", "C", "D"];
const rows = [
  { name: "行 1", data: [12, 45, 78, 33] },
  { name: "行 2", data: [56, 23, 90, 61] },
  { name: "行 3", data: [34, 67, 12, 88] },
];
</script>
```

:::

## 属性

| 属性名           | 类型                                              | 默认值           | 说明                                 |
| ---------------- | ------------------------------------------------- | ---------------- | ------------------------------------ |
| columns          | `string[]`                                        | `[]`             | 列名（必填，缺失时整图不渲染）       |
| data             | `Array<{ x: string; y: string; value: number }>`  | `[]`             | 扁平三元组数据                       |
| rows             | `Array<{ name: string; data: number[] }>`         | `[]`             | 矩阵式数据（优先于 `data`）          |
| height           | `number`                                          | `350`            | 图表高度（px）                       |
| colors           | `string[]`                                        | 内置色带         | 自定义色带                           |
| showVisualMap    | `boolean`                                         | `false`          | 是否显示色阶图例                     |
| colorScale       | `'sequential' &#124; 'diverging' &#124; 'custom'` | `'sequential'`   | 配色策略                             |
| customColors     | `string[]`                                        | —                | `colorScale='custom'` 时的自定义色带 |
| showTooltip      | `boolean`                                         | `true`           | 是否显示 tooltip                     |
| emptyText        | `string`                                          | i18n「暂无数据」 | 空数据文案                           |
| highlightedIndex | `number`                                          | —                | 外部高亮某个单元格下标               |

## 插槽

| 插槽名 | 说明                                            |
| ------ | ----------------------------------------------- |
| empty  | 空数据状态；不传时渲染 `YdEmpty`（`emptyText`） |
