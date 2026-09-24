# Statistic 统计数字

<script setup>
import YdStatistic from '../../src/components/data-display/statistic/statistic.vue'

function formatter(value) {
  return `$${value.toLocaleString()}`
}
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

:::demo
<ClientOnly>

<div style="display: flex; gap: 24px;">
  <YdStatistic title="总销售额" :value="12680" :formatter="formatter" />
</div>
</ClientOnly>
:::

## 属性

| 属性名    | 类型                        | 默认值 | 说明       |
| --------- | --------------------------- | ------ | ---------- |
| title     | `string`                    | -      | 标题       |
| value     | `number`                    | -      | 数值       |
| prefix    | `string`                    | -      | 前缀       |
| suffix    | `string`                    | -      | 后缀       |
| formatter | `(value: number) => string` | -      | 格式化函数 |
