# Statistic 统计数字

<script setup>
import YdStatistic from '../../src/components/data-display/statistic/statistic.vue'
</script>

用于展示统计数值的组件。

## 基本用法

:::demo
<ClientOnly>

<div style="display: flex; gap: 24px;">
  <YdStatistic title="总销售额" :value="12680" prefix="$" />
  <YdStatistic title="访问量" :value="45678" />
</div>
</ClientOnly>
:::

## 格式化数字

数值格式化通过 `precision`（小数位）、`group-separator`（千位分隔符）、`decimal-separator`（小数分隔符）组合实现，
组件**没有** `formatter` 回调 prop。

:::demo
<ClientOnly>

<div style="display: flex; gap: 24px;">
  <YdStatistic title="总销售额" :value="12680" prefix="$" :precision="2" />
  <YdStatistic title="访问量" :value="45678" group-separator="," />
</div>
</ClientOnly>
:::

## 属性

| 属性名            | 类型                           | 默认值 | 说明                        |
| ----------------- | ------------------------------ | ------ | --------------------------- |
| title             | `string`                       | -      | 标题                        |
| value             | `string \| number`             | -      | 数值                        |
| prefix            | `string`                       | -      | 前缀                        |
| suffix            | `string`                       | -      | 后缀                        |
| subTotal          | `string \| number`             | -      | 副数值（显示在数值下方）    |
| status            | `"up" \| "down"`               | -      | 趋势状态（带趋势箭头）      |
| precision         | `number`                       | -      | 小数精度                    |
| decimalSeparator  | `string`                       | -      | 小数分隔符                  |
| groupSeparator    | `string`                       | -      | 千位分隔符                  |
| valueStyle        | `string`                       | -      | 数值字体大小                |
| animation         | `boolean`                      | -      | 是否启用动画                |
| animationDuration | `number`                       | -      | 动画持续时间（ms）          |
| layout            | `"row" \| "column"`            | -      | 布局方向                    |
| align             | `"start" \| "center" \| "end"` | -      | 对齐方式                    |
| bgDecor           | `string`                       | -      | 背景装饰图                  |
| bgDecorColor      | `string`                       | -      | 背景装饰颜色（精灵图 4 色） |

## 插槽

| 插槽名     | 说明                                                     |
| ---------- | -------------------------------------------------------- |
| default    | 数值区之后的附加内容                                     |
| prefix     | 数值前缀；不传时回落到 `prefix` prop                     |
| suffix     | 数值后缀；不传时回落到 `suffix` prop                     |
| trend-icon | 替换 `subTotal` 旁的趋势箭头（默认按 `status` 渲染升降） |
