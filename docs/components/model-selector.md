# ModelSelector AI 模型选择器

用于选择不同 AI 模型的组件，支持按 provider 分组展示。

## 基本用法

:::demo

<div style="width: 300px;">
  <YdModelSelector v-model="selectedModel" :options="modelList" />
</div>
:::

<script setup>
import { ref } from 'vue'
import YdModelSelector from '../../src/components/base/model-selector/model-selector.vue'

const selectedModel = ref('gpt-4o')

const modelList = [
  { label: 'GPT-4o', value: 'gpt-4o', provider: 'openai', description: '高容量多模态', meta: { context_length: 128, json_mode: true } },
  { label: 'GPT-4o mini', value: 'gpt-4o-mini', provider: 'openai', meta: { context_length: 128 } },
  { label: 'Claude 3.5 Sonnet', value: 'claude-3.5', provider: 'anthropic', meta: { context_length: 200 } },
]

const modelParams = ref({ temperature: 0.7, stream: true, response_format: 'text' })

// 参数表由调用方提供：组件不内置任何厂商的参数集合与取值范围
const paramSchema = [
  { key: 'temperature', label: '温度', type: 'number', min: 0, max: 2, step: 0.1, default: 0.7, description: '越高越随机' },
  { key: 'stream', label: '流式输出', type: 'boolean', default: true },
  {
    key: 'response_format',
    label: '返回格式',
    type: 'enum',
    default: 'text',
    options: [
      { label: '文本', value: 'text' },
      { label: 'JSON', value: 'json_object' },
    ],
  },
]
</script>

## Provider 分组

当 `options` 中存在 `provider` 时，下拉按 provider 分组（组名首字母大写）；没有 provider 的选项归入「其他 / Other」。全部无 provider 时则扁平展示。

## 模型信息

传入 `showInfo` 后，选中模型下方会显示 `description` 与 `meta` 标签（上下文长度 / JSON 模式 / 函数调用）。上下文长度的换算与格式化走 `utils/context-window`，与 `YdTokenCounter` / `YdKnowledgeChip` 的分母同源。

## 参数编辑

传入 `paramSchema` 后，选择器下方会出现参数编辑区。**不传 schema（或传空数组）则整块不渲染** —— 参数集合、取值范围、可选项因模型而异，组件不内置任何厂商的参数表（内置表一定会过期，而且过期时不报错，只是静默给出错误的值）。

:::demo

<div style="width: 320px;">
  <YdModelSelector v-model="selectedModel" :options="modelList" :params="modelParams" :param-schema="paramSchema" />
  <pre style="margin-top: 8px; font-size: 12px;">{{ modelParams }}</pre>
</div>
:::

`type` 决定控件：`number` → `YdInputNumber`（用 `min` / `max` 夹紧，小数位数由 `step` 推导）、`boolean` → `YdSwitch`、`enum` → `YdSelect`。

参数写回走 `v-model:params`（配合 `params-change` 事件）：

```vue
<script setup lang="ts">
import { ref } from "vue";
import type { ModelParamSchema, ModelParams } from "yd-admin";

const params = ref<ModelParams>({ temperature: 0.7 });
const schema: ModelParamSchema[] = [
  { key: "temperature", label: "温度", type: "number", min: 0, max: 2, step: 0.1, default: 0.7 },
  {
    key: "max_tokens",
    label: "最大长度",
    type: "number",
    min: 1,
    max: 8192,
    step: 1,
    default: 2048,
  },
];
</script>

<template>
  <YdModelSelector
    v-model="model"
    :options="models"
    v-model:params="params"
    :param-schema="schema"
  />
</template>
```

两点容易踩的语义：

- **`params` 里的 `0` / `false` / `''` 是合法值**，不会被 schema 的 `default` 覆盖（`temperature: 0` 就是 0，不是 0.7）；
- **schema 之外的键原样保留**。你挂在 `params` 上的厂商专有参数（`seed` / `stop` …）不会因为用户动了一下温度就消失 —— 那会表现为「保存后行为变了」但零报错。

「重置」把 schema 里的键恢复为 `default`（`boolean` 缺省 `false`、`number` 缺省 `min`、`enum` 缺省首个选项），schema 之外的键不动。

## 提供商品牌色

`provider` 会先归一成 slug（小写、非字母数字换成 `-`），再取 `--yd-ai-provider-<slug>` token：

| provider    | slug        | token                        |
| ----------- | ----------- | ---------------------------- |
| `OpenAI`    | `openai`    | `--yd-ai-provider-openai`    |
| `Anthropic` | `anthropic` | `--yd-ai-provider-anthropic` |
| `Google`    | `google`    | `--yd-ai-provider-google`    |
| `Mistral`   | `mistral`   | `--yd-ai-provider-mistral`   |
| `Cohere`    | `cohere`    | `--yd-ai-provider-cohere`    |

颜色定义（含暗色覆盖）都在 `src/styles/tokens/ai.css`：**新增厂商只需加一条 token，不必改组件**。token 未定义（或选项没有 `provider`）时回落到 `--yd-ai-provider-default`。要完全自定义就传 `providerColor`。

## 与上下文占用组件联动

`option-change` 事件回传完整的 `ModelOption`（含 `meta`），把 `meta.context_length` 直接透传给占用组件即可 —— **单位是千 token**（`128` 表示 128k），占用组件用同一个单位，无需自己换算：

```vue
<script setup lang="ts">
import type { ModelMeta, ModelOption } from "yd-admin";

const meta = ref<ModelMeta>();
function onModelChange(option: ModelOption) {
  meta.value = option.meta;
}
</script>

<template>
  <YdModelSelector v-model="model" :options="models" show-info @option-change="onModelChange" />
  <YdTokenCounter :count="usedTokens" :context-length="meta?.context_length" />
  <YdKnowledgeChip
    label="知识库"
    :used-tokens="usedTokens"
    :context-length="meta?.context_length"
  />
</template>
```

`ModelMeta` / `ModelOption` 均已从组件包导出，可直接 `import type`。

## 视觉规范

触发区高度**按尺寸档位钉死**，取的是 `--yd-ai-control-*` 这把通用尺子，
所以它能和同行的图标按钮、输入控件天然对齐（不会因为选中项文字变长而长高）：

| size             | 触发区高度 | 令牌                 |
| ---------------- | ---------- | -------------------- |
| `mini` / `small` | `28px`     | `--yd-ai-control-sm` |
| `medium`（默认） | `32px`     | `--yd-ai-control`    |
| `large`          | `40px`     | `--yd-ai-control-lg` |

触发区由三部分构成：**模型图标 → 提供商品牌圆点 → 模型名**。
品牌圆点的颜色来自 `--yd-ai-provider-<provider>` token（组件不认识具体厂商），
下方信息卡与参数区统一用「低对比表面 + 发丝描边 + 8px 圆角」，
不再是无边界的纯灰块。

## 属性

| 属性名      | 类型                 | 默认值      | 说明                               |
| ----------- | -------------------- | ----------- | ---------------------------------- |
| modelValue  | `string`             | `''`        | 选中值（v-model）                  |
| options     | `ModelOption[]`      | `[]`        | 模型选项列表                       |
| params      | `ModelParams`        | `undefined` | 当前参数值（v-model:params）       |
| paramSchema | `ModelParamSchema[]` | `[]`        | 参数描述表；**不传则不渲染参数区** |
| placeholder | `string`             | `''`        | 占位符（默认取自 i18n）            |
| disabled    | `boolean`            | `false`     | 是否禁用                           |
| clearable   | `boolean`            | `true`      | 是否可清除                         |
| showIcon    | `boolean`            | `true`      | 是否显示前缀模型图标               |
| showInfo    | `boolean`            | `false`     | 是否显示选中模型的详细信息         |
| size        | `ComponentSize`      | config.size | 尺寸                               |

## ModelOption 类型

| 属性          | 类型        | 说明                                           |
| ------------- | ----------- | ---------------------------------------------- |
| label         | `string`    | 显示名称                                       |
| value         | `string`    | 选中值                                         |
| provider      | `string`    | 提供商（用于分组与品牌色 token）               |
| providerColor | `string`    | 品牌色覆盖值（任意 CSS 颜色），优先于 provider |
| description   | `string`    | 描述                                           |
| meta          | `ModelMeta` | 元数据                                         |

`ModelMeta`：`context_length?: number`（**单位千 token**，`128` = 128k）、`json_mode?: boolean`、`function_calling?: boolean`。

## ModelParamSchema 类型

| 属性        | 类型                              | 说明                                        |
| ----------- | --------------------------------- | ------------------------------------------- |
| key         | `string`                          | 写回 `params` 的键名                        |
| label       | `string`                          | 展示名，缺省用 `key`                        |
| type        | `"number" \| "boolean" \| "enum"` | 控件类型                                    |
| min / max   | `number`                          | `number` 的取值范围（含端点）               |
| step        | `number`                          | `number` 步长，默认 `0.1`；小数位数由它推导 |
| options     | `ModelParamOption[]`              | `enum` 的可选项                             |
| default     | `number \| boolean \| string`     | 缺省值，「重置」时回到这里                  |
| description | `string`                          | 参数行下方的说明文案                        |

## 事件

| 事件名            | 参数                    | 说明                             |
| ----------------- | ----------------------- | -------------------------------- |
| update:modelValue | `(value: string)`       | 选中值变化                       |
| change            | `(value: string)`       | 选中值变化（与 `YdSelect` 一致） |
| option-change     | `(option: ModelOption)` | 选中完整选项（含 provider/meta） |
| update:params     | `(value: ModelParams)`  | 参数变化（v-model:params）       |
| params-change     | `(value: ModelParams)`  | 参数变化（完整对象）             |
