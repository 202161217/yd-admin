# ChatMessage 富消息

把**一条 `AiChatMessage`** 完整渲染成富消息：推理过程 + 气泡 + 多模态分片 + 正文 + 来源引用 + 工具调用与审批 + token 用量 + 状态条 + 反馈按钮。

数据**只有一个来源**：`message`（`AiChatMessage`）——它同时是 `useChat` 的产物、`YdChatPage` 的 `messages` 元素、以及持久化的序列化单位。因此本组件可以直接塞进 `YdChatPage` 的 `#message` 插槽，无需任何字段转换。

## 基本用法

:::demo

<div style="max-width: 680px;">
  <YdChatMessage :message="message" />
</div>
:::

<script setup>
import { ref } from 'vue'
import YdChatMessage from '../../src/components/base/chat-message/chat-message.vue'

const message = ref({
  id: 'm1',
  role: 'assistant',
  content: '已为您生成今日的数据分析报告。以下是关键发现：销售同比增长 **18%**。',
  reasoning: '检索到 3 份销售数据源，汇总后得出同比增速区间。',
  sources: [
    { title: '销售月报 Q3', url: 'https://example.com/sales', snippet: 'Q3 环比增长 6%' },
    { title: '渠道分析', url: 'https://example.com/channel', snippet: '线上渠道占比提升' },
  ],
  toolCalls: [{ name: 'querySalesData', status: 'success', arguments: { from: '2026-01-01' } }],
  status: 'complete',
})
</script>

## 属性

| 属性名         | 类型                     | 默认值      | 说明                                                      |
| -------------- | ------------------------ | ----------- | --------------------------------------------------------- |
| message        | `AiChatMessage`          | —（必填）   | 消息数据（唯一数据来源，见「消息契约」）                  |
| showReasoning  | `boolean`                | `true`      | 是否显示推理过程                                          |
| showSources    | `boolean`                | `true`      | 是否显示来源引用                                          |
| showToolCalls  | `boolean`                | `true`      | 是否显示工具调用区                                        |
| showUsage      | `boolean`                | `false`     | 是否显示 token 用量（`message.usage.total`）              |
| showFeedback   | `boolean`                | `true`      | 是否显示反馈按钮（仅 `assistant` 且非流式生效）           |
| showAvatar     | `boolean`                | `true`      | 是否显示头像                                              |
| showName       | `boolean`                | `false`     | 是否显示名称                                              |
| showTimestamp  | `boolean`                | `false`     | 是否显示时间（取自 `message.createdAt`）                  |
| avatarSize     | `number`                 | —           | 头像尺寸覆盖（像素）；不传则按 `size` 映射                |
| variant        | `'default' \| 'compact'` | `'default'` | `compact` 对齐 `YdChatPage` 会话流视觉                    |
| size           | `ComponentSize`          | —           | 尺寸档位（缺省取 ConfigProvider）                         |
| reasoningLabel | `string`                 | `''`        | 推理过程标题（缺省 i18n `chatMessage.reasoningLabel`）    |
| sourcesLabel   | `string`                 | `''`        | 来源区标题（缺省 i18n `sources.label`）                   |
| usageLabel     | `string`                 | `''`        | 用量标签（缺省 i18n `chatMessage.usageLabel`）            |
| streaming      | `boolean`                | `false`     | 是否处于流式输出（也认 `message.status === 'streaming'`） |

## 消息契约

组件**不重复声明**消息字段。以下字段直接读自 `message: AiChatMessage`：

| 字段               | 渲染位置                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| `role`             | 气泡角色（`user` / `assistant` / `system` / `tool`）                                                     |
| `content`          | `string` 走正文；`AiMessagePart[]` 时 `image` 分片在正文之上、`file` 分片在正文之下、`text` 分片按序拼接 |
| `parts`            | **有序序列**（L2）：含 `reasoning` / `tool` / `source` 分片时按到达顺序逐分片渲染，见下「渲染顺序」      |
| `reasoning`        | 气泡**之外**的推理折叠条（无 `parts` 时）                                                                |
| `toolCalls`        | 正文之上的工具调用链（`arguments` → `YdToolCall.input`，`output` 自动收敛类型；无 `parts` 时）           |
| `interrupt`        | 审批挂起点；命中时该工具默认展开并显示提示条                                                             |
| `sources`          | 正文之下的 `YdSources`（无 `parts` 时）                                                                  |
| `usage.total`      | token 计数（需 `showUsage`）                                                                             |
| `step`             | 多步 agent 的步骤序号（当前仅透出，未渲染 UI）                                                           |
| `status` / `error` | 状态条：`error` 可原地重试、`aborted` 显示已中止                                                         |
| `createdAt`        | 气泡时间戳（需 `showTimestamp`）                                                                         |

> 早期版本把这些字段各自做成 flat prop（`role` / `content` / `reasoning` / `sources` / `toolCalls` / `timestamp`），并自带工具调用类型。重复声明导致漂移：工具调用的 `input` 字段与 `AiToolCall.arguments` 不同名，消费方读错字段后工具入参恒为 `undefined`，且无守卫能发现。现在统一到 `AiChatMessage`。

### 渲染顺序（L2）

有两条渲染路径，**由 `parts` 是否存在自动选择**：

| 消息形态                                             | 走哪条 | 顺序                                                  |
| ---------------------------------------------------- | ------ | ----------------------------------------------------- |
| 无 `parts`（老数据 / 手工构造）                      | 固定   | 推理 → 工具 → 图片 → 正文 → 文件 → 来源 → 用量 → 状态 |
| 有 `parts` 且含 `reasoning` / `tool` / `source` 分片 | 有序   | 按分片在数组里的位置逐条渲染                          |

有序路径的两个约束：

- **仅 `assistant` 生效**。用户消息的 `content` 由 `buildMessageContent()` 组装成 `[text, image…, file…]`，那是「输入编排产物」而非模型输出序列；走有序会把附件从正文上方翻到下方。
- **连续的 `source` 分片聚合成一组**，否则 `YdSources` 的标题会重复 N 次。

典型收益：

```ts
// 服务端按此顺序发 chunk
yield { type: "text", content: "先查一下" };
yield { type: "tool_call", id: "c1", name: "search", arguments: { q: "vue" } };
yield { type: "tool_result", id: "c1", output: { hits: 3 } };
yield { type: "text", content: "查到了" };
// → 渲染顺序：正文 → 工具卡 → 正文（而不是工具卡全堆在正文上方）
```

> `parts` 与扁平字段（`reasoning` / `toolCalls` / `sources`）的等价性由
> `tests/chat-message-parts-sync.test.ts` 守卫。共存期里任何一边单独改动都会让那条测试变红。

## 事件

| 事件名     | 参数                                      | 说明                                     |
| ---------- | ----------------------------------------- | ---------------------------------------- |
| retry      | `(messageId: string)`                     | `status === 'error'` 的消息点击重试      |
| approve    | `(messageId: string, toolCallId: string)` | 批准挂起的工具调用                       |
| reject     | `(messageId: string, toolCallId: string)` | 拒绝挂起的工具调用                       |
| feedback   | `(value: boolean \| null)`                | 点赞 / 点踩（`null` 取消，`false` 点踩） |
| copy       | `(content: string)`                       | 复制正文                                 |
| regenerate | `(messageId: string)`                     | 请求重新生成                             |

组件**只派发事件、不修改 `message`**。接回 `useChat` 的典型写法：

```vue
<YdChatMessage
  :message="msg"
  @retry="chat.retry"
  @approve="(_id, toolCallId) => chat.approve(toolCallId)"
  @reject="(_id, toolCallId) => chat.reject(toolCallId, '用户拒绝')"
  @regenerate="chat.regenerate"
/>
```

## 插槽

| 插槽名  | 参数                | 说明                                                                                         |
| ------- | ------------------- | -------------------------------------------------------------------------------------------- |
| body    | `{ message }`       | 整体接管正文区（工具调用 / 图片 / 正文 / 文件 / 来源 / 用量 / 状态条），保留气泡外壳与操作区 |
| content | `{ message, text }` | 只替换正文，保留推理 / 工具调用 / 图片 / 文件 / 来源 / 状态条                                |
| actions | —                   | 操作区，渲染在气泡内正文之后（版本切换 / 编辑入口等页面级动作放这里）                        |

> `#content` 是内联编辑态的落点：「把正文换成一个 textarea」在语义上就是替换正文，
> 而不是替换整条消息 —— 推理条、工具调用卡、附件、状态条都应当继续可见。

## 方法

通过 `ref` 读取 `isStreaming`（只读）：当前消息是否处于流式输出中，等价于 `props.streaming || getMessageStatus(message) === "streaming"`。

```vue
<YdChatMessage ref="msgRef" :message="message" />
<script setup>
const msgRef = ref();
// msgRef.value.isStreaming === true 表示仍在流式输出
</script>
```

## 在 YdChatPage 中使用

`YdChatPage` 的 `#message` 插槽收到的是同一条 `AiChatMessage`，可以直接透传：

```vue
<YdChatPage :messages="messages">
  <template #message="{ message }">
    <YdChatMessage :message="message" :streaming="message.id === 'streaming'" />
  </template>
</YdChatPage>
```

> ⚠️ 用 `#message` 只接管**行内内容**：行容器（虚拟滚动测量点、滚动锚定定位、选中态、入场动画）仍由 `YdChatPage` 提供。详见 [ChatPage](./chat-page.md)。

## 无障碍

- 推理过程头部、反馈按钮均可聚焦并具备 `aria-*` 语义。
- 错误条 `role="alert"`，审批提示条 `role="status"`。
- 流式 Markdown 固定 `live="off"`：它会在流式结束的同一帧被 `YdMarkdown` 替换，交给外层消息列表（`YdConversation` 的 `role="log"`）统一播报，避免重复。
