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

<script setup>
import YdTokenCounter from '../../src/components/base/token-counter/token-counter.vue'
</script>

## 属性

| 属性名           | 类型            | 默认值      | 说明                                                           |
| ---------------- | --------------- | ----------- | -------------------------------------------------------------- |
| count            | `number`        | -           | Token 数量（必填）                                             |
| label            | `string`        | `''`        | 标签文本（如「本次回答」）                                     |
| showEstimate     | `boolean`       | `false`     | 是否显示预估费用                                               |
| pricePer1kTokens | `number`        | `0`         | 每 1000 token 的价格（美元）                                   |
| contextLength    | `number`        | `undefined` | 上下文窗口，**单位千 token**（`128` = 128k）；不传则不渲染占条 |
| size             | `ComponentSize` | config.size | 尺寸                                                           |

## 说明

- `count >= 1000` 时格式化为 `x.xk`（整数不保留小数：`2000` → `2k`），`count >= 1000000` 时格式化为 `x.xM`
- 仅当 `showEstimate` 为 `true` 且 `pricePer1kTokens > 0` 时显示费用估算（低于 `$0.01` 显示 `$0.01`）
- `pricePer1kTokens` 仅用于展示估算，费用计算：`(count / 1000) * pricePer1kTokens`
- 窗口未知（`contextLength` 缺省 / `0` / 非法值）时**不渲染占条** —— 一根 0% 的条会被读成「窗口很大、几乎没用」，与「不知道窗口多大」是两件事

## 无障碍

占用条是 `role="progressbar"`，带 `aria-valuemin/max/now` 与 `aria-valuetext`（如 `64k / 128k（50%）`）；未传 `label` 时以 i18n 的「上下文占用」作为 `aria-label`。

## 与其它组件联动

`YdModelSelector` 的 `change` 事件会回传完整的 `ModelOption`（含 `meta`），直接透传即可，无需自己换算：

```vue
<YdModelSelector v-model="model" :options="models" @change="onModelChange" />
<YdTokenCounter :count="used" :context-length="meta?.context_length" />
<YdKnowledgeChip label="知识库" :used-tokens="used" :context-length="meta?.context_length" />
```

`YdTokenCounter` / `YdKnowledgeChip` / `YdModelSelector` 共用 `utils/context-window` 的同一份单位换算与分档阈值，因此同一个窗口不会在两个组件里算出不同档位。
