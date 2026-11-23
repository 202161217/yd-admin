# ChartFunnel 漏斗图

用于展示转化率或流程中各环节的数值递变。

<script setup lang="ts">
</script>

## 基本用法

`data` 是 `{ label, value }[]`：`label` 作环节名、`value` 决定该层宽度。

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartFunnel :data="data" :height="400" />
  </div>
</template>

<script setup>
const data = [
  { label: "访问", value: 10000 },
  { label: "注册", value: 6000 },
  { label: "下单", value: 3000 },
  { label: "支付", value: 2000 },
  { label: "复购", value: 800 },
];
</script>
```

:::

## 排序与对齐

`sort` 控制环节顺序（`none` 保持数据顺序），`align` 控制整体水平对齐。

:::demo

```vue
<template>
  <div style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; padding: 24px">
    <YdChartFunnel :data="data" sort="desc" align="left" :height="400" />
  </div>
</template>

<script setup>
const data = [
  { label: "访问", value: 10000 },
  { label: "注册", value: 6000 },
  { label: "下单", value: 3000 },
  { label: "支付", value: 2000 },
  { label: "复购", value: 800 },
];
</script>
```

:::

## 属性

| 属性名           | 类型                                      | 默认值           | 说明                                           |
| ---------------- | ----------------------------------------- | ---------------- | ---------------------------------------------- |
| data             | `Array<{ label: string; value: number }>` | `[]`             | 数据源                                         |
| height           | `number`                                  | `300`            | 图表高度（px）                                 |
| colors           | `string[]`                                | 内置 5 色        | 自定义颜色数组                                 |
| showPercent      | `boolean`                                 | `true`           | 是否显示占比                                   |
| labelFontSize    | `number`                                  | `12`             | 标签字号                                       |
| stageOpacity     | `number`                                  | `0.85`           | 层块不透明度，钳制在 `[0,1]`，非有限值回落 `1` |
| sort             | `'desc' &#124; 'asc' &#124; 'none'`       | `'none'`         | 环节排序                                       |
| align            | `'center' &#124; 'left' &#124; 'right'`   | `'center'`       | 整体水平对齐                                   |
| showTooltip      | `boolean`                                 | `true`           | 是否显示 tooltip                               |
| valueFormatter   | `(v: number) => string`                   | —                | 数值格式化                                     |
| emptyText        | `string`                                  | i18n「暂无数据」 | 空数据文案                                     |
| highlightedIndex | `number`                                  | —                | 外部高亮某一层下标                             |

## 插槽

| 插槽名 | 作用域参数 | 说明             |
| ------ | ---------- | ---------------- |
| empty  | —          | 空数据自定义内容 |
