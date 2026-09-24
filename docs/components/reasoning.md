# Reasoning AI 推理过程展示

用于展示 AI 推理过程的组件。

## 基本用法

:::demo
<YdReasoning
  :content="reasoningContent"
  :duration="2300"
/>
:::

<script setup>
import YdReasoning from '../../src/components/base/reasoning/reasoning.vue'

const reasoningContent =
  '1. 用户询问如何实现某个功能\n2. 首先，我需要理解用户的需求\n3. 然后，我会分析可能的技术方案\n4. 最后，我会给出最佳实践建议'
</script>

## 属性

| 属性名      | 类型            | 默认值      | 说明                                     |
| ----------- | --------------- | ----------- | ---------------------------------------- |
| content     | `string`        | `''`        | 推理内容                                 |
| collapsible | `boolean`       | `true`      | 是否可折叠                               |
| label       | `string`        | `''`        | 标签（默认取自 i18n）                    |
| triggerText | `string`        | `''`        | 折叠时显示的提示文本                     |
| size        | `ComponentSize` | config.size | 尺寸                                     |
| streaming   | `boolean`       | `false`     | 是否正在流式输出                         |
| duration    | `number`        | `0`         | 推理耗时（毫秒）                         |
| expanded    | `boolean`       | `undefined` | 外部控制的展开状态（`v-model:expanded`） |

## 插槽

| 插槽名  | 说明                             |
| ------- | -------------------------------- |
| default | 推理内容（未传时使用 `content`） |

## 事件

| 事件名          | 参数               | 说明         |
| --------------- | ------------------ | ------------ |
| expand          | `()`               | 展开时       |
| collapse        | `()`               | 折叠时       |
| update:expanded | `(value: boolean)` | 展开状态变化 |

## 无障碍

折叠触发器/标题渲染为 `<button>`（含 `aria-expanded` / `aria-controls`），可用键盘操作展开与折叠。
