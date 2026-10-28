# ChatMessage 富消息

将**推理过程 + 消息气泡 + 正文/代码块 + 来源引用 + 工具调用 + 反馈按钮**收敛为一条富消息的完整渲染组件，供 `YdChatPage` 的 `#message` 插槽或独立使用。

## 基本用法

:::demo

<div style="max-width: 680px;">
  <YdChatMessage
    role="assistant"
    content="已为您生成今日的数据分析报告。以下是关键发现：销售同比增长 **18%**。"
    :sources="sources"
    :tool-calls="toolCalls"
    reasoning="检索到 3 份销售数据源，汇总后得出同比增速区间。"
  />
</div>
:::

<script setup>
import { ref } from 'vue'
import YdChatMessage from '../../src/components/base/chat-message/chat-message.vue'

const sources = ref([
  { title: '销售月报 Q3', url: 'https://example.com/sales', snippet: 'Q3 环比增长 6%' },
  { title: '渠道分析', url: 'https://example.com/channel', snippet: '线上渠道占比提升' },
])
const toolCalls = ref([
  { name: 'querySalesData', status: 'success', input: { from: '2026-01-01' } },
])
</script>

## 属性

| 属性名               | 类型                       | 默认值      | 说明                                           |
| -------------------- | -------------------------- | ----------- | ---------------------------------------------- |
| role                 | `ChatMessageRole`          | `assistant` | 消息角色（`user`/`assistant`/`system`/`tool`） |
| content              | `string`                   | `''`        | 正文（Markdown 文本）                          |
| code                 | `string`                   | `''`        | 代码块内容（存在时优先渲染代码块）             |
| language             | `string`                   | `''`        | 代码块语言                                     |
| reasoning            | `string`                   | `''`        | 推理过程文本                                   |
| reasoningLabel       | `string`                   | `''`        | 推理过程标题（默认取自 i18n）                  |
| collapsibleReasoning | `boolean`                  | `true`      | 推理过程是否可折叠                             |
| showReasoning        | `boolean`                  | `true`      | 是否显示推理过程                               |
| sources              | `SourceItem[]`             | `[]`        | 来源引用                                       |
| toolCalls            | `ChatMessageToolCall[]`    | `[]`        | 工具调用列表                                   |
| timestamp            | `Date \| string \| number` | `-`         | 时间戳                                         |
| streaming            | `boolean`                  | `false`     | 是否处于流式输出（流式时隐藏来源/工具调用）    |
| showAvatar           | `boolean`                  | `true`      | 是否显示头像                                   |
| showTimestamp        | `boolean`                  | `true`      | 是否显示时间                                   |
| showFeedback         | `boolean`                  | `true`      | 是否显示反馈按钮（仅 `assistant` 生效）        |
| showSources          | `boolean`                  | `true`      | 是否显示来源区                                 |
| showToolCalls        | `boolean`                  | `true`      | 是否显示工具调用区                             |

## 类型

### ChatMessageRole

```ts
type ChatMessageRole = "user" | "assistant" | "system" | "tool";
```

### ChatMessageToolCall

| 属性     | 类型                                | 说明             |
| -------- | ----------------------------------- | ---------------- |
| name     | `string`                            | 工具名称         |
| status   | `ToolCallStatus`                    | 工具状态         |
| input    | `Record<string, unknown> \| string` | 输入参数         |
| output   | `Record<string, unknown> \| string` | 输出结果         |
| duration | `number`                            | 执行耗时（毫秒） |

## 事件

本组件为展示型组件，自身不派发业务事件；反馈交互由内部 `YdFeedbackButtons` 通过 i18n 文案渲染，业务接入请直接使用 `YdFeedbackButtons` 或自行扩展。

## 无障碍

推理过程头部、反馈按钮均可聚焦并具备 `aria-*` 语义；来源与工具调用区域仅渲染安全协议链接。
