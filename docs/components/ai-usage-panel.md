# AiUsagePanel Token 用量面板

消息级 / 会话级 token 用量与费用展示。数据可直接来自 `useChat` 消息上的 `usage`（流内 `token` chunk 落地），或传入消息列表自动汇总。费用按「每 1k token 单价 × 总 token」计算，币种可配（默认 `$`，与 `YdTokenCounter` 历史输出一致）。

## 基本用法

```vue
<script setup>
import { YdAiUsagePanel } from "yd-admin";

// 汇总整个会话
const price = 0.02; // 每 1k token 单价
</script>

<template>
  <YdAiUsagePanel
    :messages="chat.messages.value"
    :price-per-1k-tokens="price"
    currency="CNY"
    model="glm-4"
  />
</template>
```

## 属性

| 属性名           | 类型              | 默认值      | 说明                                                            |
| ---------------- | ----------------- | ----------- | --------------------------------------------------------------- |
| usage            | `AiTokenUsage`    | `null`      | 直接给用量（消息级 / 已汇总均可）                               |
| messages         | `AiChatMessage[]` | —           | 传消息列表自动累加各消息 `usage`（与 usage 二选一）             |
| model            | `string`          | `''`        | 模型名徽标                                                      |
| pricePer1kTokens | `number`          | `0`         | 每 1k token 单价；`<= 0` 时不显示费用行                         |
| currency         | `CurrencyCode`    | `'USD'`     | 币种（`USD/CNY/EUR/JPY/GBP`）；JPY 等零小数币种按 ISO 4217 取整 |
| title            | `string`          | `''`        | 面板标题（缺省走 i18n）                                         |
| size             | `ComponentSize`   | config.size | 尺寸                                                            |

## 插槽

| 插槽名 | 参数 | 说明     |
| ------ | ---- | -------- |
| empty  | —    | 空态内容 |

## 备注

- `total` 缺省时按 `input + output` 补齐；消息列表汇总时优先取各消息显式 `total` 之和；
- 币种工具为共享 util `formatTokenCost`（`yd-admin` 根导出），`YdTokenCounter` 的
  `currency` prop 同源 —— 费用展示口径全库一致。
