# ChartPie 饼图

用于展示各项数据的占比关系。

<script setup lang="ts">
</script>

## 基本用法

`data` 是 `{ label, value }[]`：`label` 作分类名、`value` 决定扇区角度。

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartPie :data="data" :height="300" />
  </div>
</template>

<script setup>
const data = [
  { label: "直接访问", value: 335 },
  { label: "邮件营销", value: 310 },
  { label: "联盟广告", value: 234 },
  { label: "视频广告", value: 135 },
  { label: "搜索引擎", value: 1548 },
];
</script>
```

:::

## 南丁格尔玫瑰图

`rose-type` 让扇区半径随数值变化。

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartPie :data="data" rose-type :height="300" />
  </div>
</template>

<script setup>
const data = [
  { label: "直接访问", value: 335 },
  { label: "邮件营销", value: 310 },
  { label: "联盟广告", value: 234 },
  { label: "视频广告", value: 135 },
  { label: "搜索引擎", value: 1548 },
];
</script>
```

:::

## 属性

| 属性名           | 类型                                      | 默认值           | 说明                                         |
| ---------------- | ----------------------------------------- | ---------------- | -------------------------------------------- |
| data             | `Array<{ label: string; value: number }>` | `[]`             | 数据源                                       |
| height           | `number`                                  | `300`            | 图表高度（px），非有限值或 `<= 0` 回落 `400` |
| innerRadius      | `number`                                  | `0`              | 内半径比例（>0 时变环形）                    |
| colors           | `string[]`                                | 内置 8 色        | 自定义颜色数组                               |
| showLabel        | `boolean`                                 | `true`           | 是否显示扇区标签                             |
| showLabelLine    | `boolean`                                 | `true`           | 是否显示标签引导线                           |
| showPercent      | `boolean`                                 | `true`           | 标签是否带百分比                             |
| labelFontSize    | `number`                                  | `12`             | 标签字号，非有限值或 `<= 0` 回落 `12`        |
| labelColor       | `string`                                  | 主题次要文字色   | 标签颜色                                     |
| roseType         | `boolean`                                 | `false`          | 是否南丁格尔玫瑰图                           |
| showTooltip      | `boolean`                                 | `true`           | 是否显示 tooltip                             |
| valueFormatter   | `(v: number) => string`                   | —                | 数值格式化                                   |
| emptyText        | `string`                                  | i18n「暂无数据」 | 空数据文案                                   |
| highlightedIndex | `number`                                  | —                | 外部高亮某个扇区下标                         |
| animated         | `boolean`                                 | `true`           | 是否启用入场动画                             |

## 插槽

| 插槽名 | 作用域参数 | 说明             |
| ------ | ---------- | ---------------- |
| empty  | —          | 空数据自定义内容 |
