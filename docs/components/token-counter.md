# TokenCounter Token计数

用于展示 AI 请求/回复的 token 用量，支持数量格式化（`1.5k` / `2M`）、可选的价格估算，以及**上下文窗口占用条**。

## 基本用法

:::demo

<div style="display: flex; flex-direction: column; gap: 12px; align-items: flex-start;">
  <YdTokenCounter :count="1234" />
  <YdTokenCounter :count="1500000" label="本次会话" />
  <YdTokenCounter :count="3200" label="本次回答" :show-estimate="true" :price-per-1k-tokens="0.002" />
</div>
:::

## 上下文占用

`contextLength` 的单位是**千 token**（与 `ModelMeta.context_length` 同单位），可直接从模型选项透传：

:::demo

<div style="display: flex; flex-direction: column; gap: 12px; align-items: flex-start;">
  <YdTokenCounter :count="10000" label="gpt-4o" :context-length="128" />
  <YdTokenCounter :count="96000" label="gpt-4o" :context-length="128" />
  <YdTokenCounter :count="120000" label="gpt-4o" :context-length="128" />
</div>
:::

占用条按占用率分档着色，阈值只有一处（`utils/context-window`）：

| 占用率      | 档位      | 颜色      |
| ----------- | --------- | --------- |
| `< 75%`     | `normal`  | AI 强调色 |
| `75% ~ 90%` | `warning` | 警告色    |
| `>= 90%`    | `danger`  | 错误色    |

## 估算用量

拿不到后端返回的真实用量时，可以直接给 `text`，组件用内置启发式估算：

:::demo

<div style="display: flex; flex-direction: column; gap: 12px; align-items: flex-start;">
  <YdTokenCounter text="你好，请帮我总结这份文档。" />
  <YdTokenCounter text="Hello, please summarize this document for me." />
</div>
:::

估算值前面会带 `≈`，读屏用户听到的是「估算值，非精确用量」。**这是估算，不是分词**：内置规则只有「拉丁系 4 字符 ≈ 1 token、其它字符 1 字符 ≈ 1 token」，误差在 ±30% 量级 —— 不要用它做计费。

| 文本                       | 估算      | 说明                                   |
| -------------------------- | --------- | -------------------------------------- |
| `你好世界`                 | 4         | CJK 约 1 字 1 token                    |
| `abcdefgh`                 | 2         | 拉丁系 4 字符 1 token，向上取整        |
| `你好, world`              | 5         | 两段各自计算后相加                     |
| `👍🎉abcd`                 | 3         | 按**码点**迭代，代理对只算一个字符     |
| `Привет` / `αβγδ` / `café` | 2 / 1 / 1 | 西里尔 / 希腊 / 拉丁扩展同属「拉丁系」 |

已知偏差：emoji 按 1 计会**低估**（真实 2~3），CJK 标点按 1 计略**高估**。

要精确值就接外部分词器（`tokenizer` 钩子），它会优先于内置启发式，且结果不带 `≈`：

```vue
<script setup lang="ts">
import { encode } from "gpt-tokenizer";

const tokenize = (text: string) => encode(text).length;
</script>

<template>
  <YdTokenCounter :text="draft" :tokenizer="tokenize" label="草稿" />
</template>
```

优先级为 `count` → `tokenizer(text)` → 内置启发式。两点值得注意：

- `count: 0` 是**合法值**（本轮一条都没用），不会被当成「没传」而掉进估算分支；
- `tokenizer` 抛错或返回非法值时会回退到启发式，但结果仍标记为估算（界面上依然有 `≈`）—— 回退不是静默降级。

<script setup>
import YdTokenCounter from '../../src/components/base/token-counter/token-counter.vue'
</script>

## 属性

| 属性名           | 类型               | 默认值      | 说明                                                              |
| ---------------- | ------------------ | ----------- | ----------------------------------------------------------------- |
| count            | `number`           | `undefined` | 真实 Token 数量（后端 `usage`）；给了它就不再估算                 |
| text             | `string`           | `''`        | 待估算的文本；`count` 缺省时使用                                  |
| tokenizer        | `(text) => number` | `undefined` | 外部真分词器，优先于内置启发式；抛错时回退到启发式                |
| label            | `string`           | `''`        | 标签文本（如「本次回答」）                                        |
| showEstimate     | `boolean`          | `false`     | 是否显示预估费用                                                  |
| pricePer1kTokens | `number`           | `0`         | 每 1000 token 的价格（美元）                                      |     | pricePer1kTokens | `number` | `0` | 每 1000 token 的价格（美元） |
| currency         | `CurrencyCode`     | 'USD'       | 费用币种（USD/CNY/EUR/JPY/GBP）；JPY 等零小数币种按 ISO 4217 取整 |
| contextLength    | `number`           | `undefined` | 上下文窗口，**单位千 token**（`128` = 128k）；不传则不渲染占条    |
| size             | `ComponentSize`    | config.size | 尺寸                                                              |

## 说明

- `count >= 1000` 时格式化为 `x.xk`（整数不保留小数：`2000` → `2k`），`count >= 1000000` 时格式化为 `x.xM`
- 仅当 `showEstimate` 为 `true` 且 `pricePer1kTokens > 0` 时显示费用估算（低于 `$0.01` 显示 `$0.01`）
- `pricePer1kTokens` 仅用于展示估算，费用计算：`(count / 1000) * pricePer1kTokens`
- 窗口未知（`contextLength` 缺省 / `0` / 非法值）时**不渲染占条** —— 一根 0% 的条会被读成「窗口很大、几乎没用」，与「不知道窗口多大」是两件事
- 估算比例常量（`TOKEN_LATIN_CHARS_PER_TOKEN` / `TOKEN_OTHER_PER_CHAR`）与 `estimateTokens` / `resolveTokenCount` 一并从 `yd-admin/utils` 导出，便于在发请求前先预估用量

## 无障碍

占用条是 `role="progressbar"`，带 `aria-valuemin/max/now` 与 `aria-valuetext`（如 `64k / 128k（50%）`）；未传 `label` 时以 i18n 的「上下文占用」作为 `aria-label`。

估算标记同时覆盖视觉与读屏：`≈` 是给视觉用户的（`aria-hidden`，符号本身念不出来），另有一段仅读屏可见的说明文案 —— 只挂 `title` 不够，键盘与触屏用户根本触发不到 tooltip。

## 与其它组件联动

`YdModelSelector` 的 `option-change` 事件会回传完整的 `ModelOption`（含 `meta`），直接透传即可，无需自己换算：

```vue
<YdModelSelector v-model="model" :options="models" @option-change="onModelChange" />
<YdTokenCounter :count="used" :context-length="meta?.context_length" />
<YdKnowledgeChip label="知识库" :used-tokens="used" :context-length="meta?.context_length" />
```

`YdTokenCounter` / `YdKnowledgeChip` / `YdModelSelector` 共用 `utils/context-window` 的同一份单位换算与分档阈值，因此同一个窗口不会在两个组件里算出不同档位。
