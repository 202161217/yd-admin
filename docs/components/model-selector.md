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
</script>

## Provider 分组

当 `options` 中存在 `provider` 时，下拉按 provider 分组（组名首字母大写）；没有 provider 的选项归入「其他 / Other」。全部无 provider 时则扁平展示。

## 模型信息

传入 `showInfo`（默认开启）后，选中模型下方会显示 `description` 与 `meta` 标签（上下文长度 / JSON 模式 / 函数调用）。

## 属性

| 属性名      | 类型            | 默认值      | 说明                       |
| ----------- | --------------- | ----------- | -------------------------- |
| modelValue  | `string`        | `''`        | 选中值（v-model）          |
| options     | `ModelOption[]` | `[]`        | 模型选项列表               |
| placeholder | `string`        | `''`        | 占位符（默认取自 i18n）    |
| disabled    | `boolean`       | `false`     | 是否禁用                   |
| clearable   | `boolean`       | `true`      | 是否可清除                 |
| showIcon    | `boolean`       | `true`      | 是否显示前缀模型图标       |
| showInfo    | `boolean`       | `false`     | 是否显示选中模型的详细信息 |
| size        | `ComponentSize` | config.size | 尺寸                       |

## ModelOption 类型

| 属性        | 类型        | 说明                         |
| ----------- | ----------- | ---------------------------- |
| label       | `string`    | 显示名称                     |
| value       | `string`    | 选中值                       |
| provider    | `string`    | 提供商（用于分组与颜色标识） |
| description | `string`    | 描述                         |
| meta        | `ModelMeta` | 元数据                       |

`ModelMeta`：`context_length?: number`、`json_mode?: boolean`、`function_calling?: boolean`。

## 事件

| 事件名            | 参数                    | 说明                             |
| ----------------- | ----------------------- | -------------------------------- |
| update:modelValue | `(value: string)`       | 选中值变化                       |
| change            | `(option: ModelOption)` | 选中完整选项（含 provider/meta） |
