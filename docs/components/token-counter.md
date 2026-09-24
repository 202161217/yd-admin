# TokenCounter Token计数

用于展示 AI 请求/回复的 token 用量，支持数量格式化（`1.5k` / `2.0M`）与可选的价格估算。

## 基本用法

:::demo

<div style="display: flex; flex-direction: column; gap: 12px; align-items: flex-start;">
  <YdTokenCounter :count="1234" />
  <YdTokenCounter :count="1500000" label="本次会话" />
  <YdTokenCounter :count="3200" label="本次回答" :show-estimate="true" :price-per-1k-tokens="0.002" />
</div>
:::

<script setup>
import YdTokenCounter from '../../src/components/base/token-counter/token-counter.vue'
</script>

## 属性

| 属性名           | 类型            | 默认值  | 说明                         |
| ---------------- | --------------- | ------- | ---------------------------- |
| count            | `number`        | -       | Token 数量（必填）           |
| label            | `string`        | `''`    | 标签文本（如「本次回答」）   |
| showEstimate     | `boolean`       | `false` | 是否显示预估费用             |
| pricePer1kTokens | `number`        | `0`     | 每 1000 token 的价格（美元） |
| size             | `ComponentSize` | config  | 尺寸                         |

## 说明

- `count >= 1000` 时格式化为 `x.xk`，`count >= 1000000` 时格式化为 `x.xM`
- 仅当 `showEstimate` 为 `true` 且 `pricePer1kTokens > 0` 时显示费用估算（低于 `$0.01` 显示 `$0.01`）
- `pricePer1kTokens` 仅用于展示估算，费用计算：`(count / 1000) * pricePer1kTokens`
