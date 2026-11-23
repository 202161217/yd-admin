# ChartDonut 环形图

饼图的变体，中心区域可展示文字信息。

<script setup lang="ts">
</script>

## 基本用法

`data` 是 `{ label, value }[]`：`label` 作分类名、`value` 决定扇区角度。中心区可用 `center-text` 或 `#center` 插槽。

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartDonut :data="data" center-text="总访问量" :height="300">
      <template #center>
        <div style="text-align: center">
          <div style="font-size: 24px; font-weight: bold">3,526</div>
          <div style="font-size: 12px; color: #888">总访问量</div>
        </div>
      </template>
    </YdChartDonut>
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
| innerRadius      | `number`                                  | `0.6`            | 内半径比例（0~1），越大环越细                |
| colors           | `string[]`                                | 内置 8 色        | 自定义颜色数组                               |
| showLabel        | `boolean`                                 | `true`           | 是否显示扇区标签                             |
| showLabelLine    | `boolean`                                 | `true`           | 是否显示标签引导线                           |
| labelFontSize    | `number`                                  | `12`             | 标签字号，非有限值或 `<= 0` 回落 `12`        |
| labelColor       | `string`                                  | 主题次要文字色   | 标签颜色                                     |
| roseType         | `boolean`                                 | `false`          | 是否南丁格尔玫瑰图                           |
| centerText       | `string`                                  | `''`             | 中心文案（`#center` 插槽优先）               |
| centerFontSize   | `number`                                  | `20`             | 中心文案字号，非有限值或 `<= 0` 回落 `20`    |
| centerColor      | `string`                                  | 主题正文色       | 中心文案颜色                                 |
| showTooltip      | `boolean`                                 | `true`           | 是否显示 tooltip                             |
| valueFormatter   | `(v: number) => string`                   | —                | 数值格式化                                   |
| emptyText        | `string`                                  | i18n「暂无数据」 | 空数据文案                                   |
| highlightedIndex | `number`                                  | —                | 外部高亮某个扇区下标                         |
| animated         | `boolean`                                 | `true`           | 是否启用入场动画                             |

## 插槽

| 插槽名 | 作用域参数 | 说明               |
| ------ | ---------- | ------------------ |
| center | —          | 环形中心自定义内容 |
| empty  | —          | 空数据自定义内容   |
