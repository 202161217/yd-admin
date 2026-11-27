# ChatPage AI聊天页面

AI 聊天页面组件：开箱即用的完整对话界面，覆盖流式输出、工具调用、权限确认与长会话虚拟滚动。

## 基本用法

:::demo

<div style="height: 500px;">
  <YdChatPage
    title="AI Assistant"
    :messages="[
      { id: '1', role: 'user', content: '你好，请介绍一下你自己' },
      { id: '2', role: 'assistant', content: '你好！我是 AI Assistant，一个智能助手。有什么我可以帮助你的吗？' }
    ]"
    :conversations="[
      { id: '1', title: '关于 Vue 3 的讨论' },
      { id: '2', title: 'JavaScript 学习笔记' }
    ]"
  />
</div>

:::

<script setup>
import YdChatPage from '../../src/components/base/chat-page/chat-page.vue'
</script>

## 属性

| 属性名                | 类型                                       | 默认值                     | 说明                                                               |
| --------------------- | ------------------------------------------ | -------------------------- | ------------------------------------------------------------------ |
| size                  | `'mini' \| 'small' \| 'medium' \| 'large'` | `'medium'`                 | 组件尺寸                                                           |
| title                 | `string`                                   | `''`                       | 页面标题                                                           |
| model                 | `string`                                   | `''`                       | 当前选中的模型                                                     |
| models                | `string[]`                                 | `[]`                       | 可选模型列表                                                       |
| showModelSelector     | `boolean`                                  | `true`                     | 是否显示模型选择器                                                 |
| showSidebar           | `boolean`                                  | `true`                     | 是否显示侧边栏                                                     |
| sidebarWidth          | `number \| string`                         | `280`                      | 侧边栏宽度                                                         |
| messages              | `AiChatMessage[]`                          | `[]`                       | 消息列表（`content` 支持纯文本或分片数组，见「多模态与消息状态」） |
| conversations         | `Array<{id, title}>`                       | `[]`                       | 会话历史列表                                                       |
| currentConversationId | `string`                                   | `''`                       | 当前会话 ID                                                        |
| userInfo              | `{ name: string, avatar: string }`         | `{ name: '', avatar: '' }` | 用户信息                                                           |
| streaming             | `boolean`                                  | `false`                    | 是否正在流式输出                                                   |
| streamingContent      | `string`                                   | `''`                       | 流式输出的内容                                                     |
| streamingReason       | `string`                                   | `''`                       | 流式输出的推理过程                                                 |
| showReasoning         | `boolean`                                  | `true`                     | 是否显示推理过程                                                   |
| placeholder           | `string`                                   | `''`                       | 输入框占位符（缺省时用 i18n 文案）                                 |
| disabled              | `boolean`                                  | `false`                    | 是否禁用输入                                                       |
| layout                | `'default' \| 'workspace'`                 | `'default'`                | 双栏工作区模式（右侧渲染 `#workspace`）                            |
| virtualThreshold      | `number`                                   | `200`                      | 长对话虚拟滚动阈值，消息数超过该值启用窗口化渲染（`0` 关闭）       |
| showUsage             | `boolean`                                  | `false`                    | 是否在消息下方渲染 token 用量（`message.usage.total`）             |

## 插槽

| 插槽名          | 参数                                                                                             | 说明                                            |
| --------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| welcome         | `{ select: (text: string) => void }`                                                             | 完全接管空态（不渲染 `YdChatWelcome`）          |
| message         | `{ message, index, selected, selectable }`                                                       | 接管**单条消息的行内内容**；行容器仍由组件提供  |
| message-content | `{ message, index }`                                                                             | 只替换气泡正文，保留头像 / 多选 / 操作区        |
| message-actions | `{ message, index, regenerate, edit, start-edit, version-count, version-index, switch-version }` | 只替换操作区，保留正文渲染                      |
| header-right    | —                                                                                                | 头部右侧扩展区                                  |
| workspace       | —                                                                                                | 双栏工作区的右栏（`layout="workspace"` 时渲染） |

> ⚠️ **`#message` 只接管行内内容，不接管行容器。** 行容器（`.yd-chat-page__message`）
> 始终由组件渲染，因为它承载虚拟滚动的测量点（`data-yd-virtual-index`）、滚动锚定的
> 定位（`data-message-id`）、选中态（`is-selected`）与入场动画（`--enter`）。
> 早期实现让插槽与行容器互斥，接上 `#message` 后这四项会**静默失效**：虚拟滚动高度
> 全按估算值、切版本时视口跳走、多选高亮与入场动画消失。
> 插槽额外收到 `selected` / `selectable`，便于自绘选中 UI。

## 消息内容渲染

内置行按以下顺序渲染一条 `AiChatMessage`（自上而下）：

1. **推理过程**（`reasoning`，`showReasoning` 控制）
2. **工具调用与审批**（`toolCalls` + `interrupt`）
3. **图片分片**（`content` 中的 `image` part）
4. **正文**（流式期走 `YdStreamingMarkdown` + 打字光标，否则 `YdMarkdown`）
5. **文件分片**（`content` 中的 `file` part，复用 `YdAttachmentPreview`）
6. **引用来源**（`sources`，渲染为 `YdSources`）
7. **token 用量**（`usage.total`，`showUsage` 开启时才渲染）
8. **状态条**（`status === 'error'` 时可原地重试；`'aborted'` 时显示已中止）

`sources` 与 `usage` 由 `useChat` 的 `sources` / `token` 增量自动累积，见
[useChat](./use-chat.md)。

## 事件

| 事件名              | 参数                                                   | 说明                           |
| ------------------- | ------------------------------------------------------ | ------------------------------ |
| send                | `(message: string, files: File[])`                     | 发送消息时触发                 |
| select-conversation | `(id: string)`                                         | 选择会话时触发                 |
| new-conversation    | `()`                                                   | 点击新建会话时触发             |
| delete-conversation | `(id: string)`                                         | 删除会话时触发                 |
| select-model        | `(model: string)`                                      | 选择模型时触发                 |
| logout              | `()`                                                   | 点击登出时触发                 |
| settings            | `()`                                                   | 点击设置时触发                 |
| toggle-sidebar      | `()`                                                   | 切换侧边栏显示时触发           |
| regenerate          | `(messageId: string)`                                  | 回溯重新生成消息时触发         |
| permissions         | `()`                                                   | 点击权限入口时触发             |
| usage               | `()`                                                   | 点击用量入口时触发             |
| switch-version      | `(messageId: string, index: number)`                   | 切换消息显示版本时触发（R15）  |
| retry               | `(messageId: string)`                                  | 失败消息上点击「重试」时触发   |
| approve             | `(messageId: string, toolCallId: string)`              | 批准挂起的工具调用时触发       |
| reject              | `(messageId: string, toolCallId: string)`              | 拒绝挂起的工具调用时触发       |
| stop                | `()`                                                   | 流式输出时点击停止生成         |
| edit-message        | `(messageId: string)`                                  | 请求编辑消息时触发             |
| edit-message-commit | `(messageId: string, text: string)`                    | 内联编辑提交（作为新分支发送） |
| selection-action    | `(action: 'ask' \| 'edit' \| 'explain', text: string)` | 选中文本后点击浮动工具条时触发 |
| delete-messages     | `(ids: string[])`                                      | 批量删除所选消息               |
| export-messages     | `(format: 'json' \| 'markdown', payload: string)`      | 导出所选消息                   |

## 深度交互

- **选区浮动工具条**：在助手消息文本上选中内容后，会在选区上方浮现玻璃拟态工具条（问 / 改 / 释），触发 `selection-action`。组件**只派发事件、不代为发送**（避免与父级处理重复发消息）；`edit` 会回填输入框并聚焦，其余动作由消费方决定如何处置。
- **内联编辑 / 分支**：用户消息气泡右上角铅笔按钮进入编辑态，提交后触发 `edit-message-commit`，由调用方决定是否以新分支发送，组件不直接修改 `messages`。
- **回到底部浮钮**：长对话向上滚动离开底部时，右下角淡入玻璃拟态浮钮，点击平滑回到底部。
- **快捷键体系**：`⌘K` / `Ctrl+K` 聚焦输入框，`⌘↵` / `Ctrl+Enter` 发送，`Esc` 退出编辑 / 清除选区。
- **流式打字机光标**：流式输出末尾显示闪烁竖线，`requestAnimationFrame` 合帧渲染，避免高频 SSE chunk 触发频繁重渲染。
- **长对话虚拟滚动**：消息数超过 `virtualThreshold`（默认 200）时启用变高窗口化渲染，仅渲染视口内条目并缓存实测高度；`ResizeObserver` 动态测量条目高度（流式输出、图片加载后自动校正），切换会话时记忆并恢复滚动位置。
- **消息多选 / 批量操作**：头部按钮进入多选模式，可全选、导出（Markdown / JSON）或批量删除，分别触发 `export-messages` / `delete-messages`。

## 方法

通过组件 `ref` 调用：

| 方法           | 签名         | 说明                                   |
| -------------- | ------------ | -------------------------------------- |
| scrollToBottom | `() => void` | 平滑滚动到消息列表底部（转发给会话区） |

## 多模态与消息状态

`messages` 中的 `content` 有两种形态，组件会自动分派渲染：

- `string` — 纯文本，按原路径渲染 Markdown；
- `AiMessagePart[]` — 分片数组，`image` 分片渲染为缩略图（正文之上），`file` 分片复用 `YdAttachmentPreview` 的 card 变体（正文之下），`text` 分片按序拼接后渲染 Markdown。

```vue
<YdChatPage
  :messages="[
    {
      id: '1',
      role: 'user',
      content: [
        { type: 'text', text: '帮我看看这张图' },
        // url 为你的静态资源地址（public 目录或 CDN），此处以占位路径示意
        { type: 'image', url: '/your-image.png', alt: '折线图' },
        { type: 'file', name: 'spec.pdf', url: '/your-spec.pdf' },
      ],
    },
  ]"
/>
```

消息状态 `status`（`pending` / `streaming` / `complete` / `error` / `aborted`）驱动气泡内的状态条：

| 状态      | 表现                                                                   |
| --------- | ---------------------------------------------------------------------- |
| `error`   | 红色错误条（`role="alert"`）+「重试」按钮，点击触发 `retry(messageId)` |
| `aborted` | 灰色「已中止」标记，已收到的部分内容保留                               |
| 其余      | 不渲染状态条                                                           |

`retry` 只派发事件，由消费方调用 `useChat` 的 `retry(messageId)` 完成原地重跑（复用同一条消息 id，不新增消息、不闪烁）。详见 [useChat](./use-chat.md)。

## 工具调用与审批

消息上的 `toolCalls` 逐条渲染为 `YdToolCall`（复用其自带的 `approval` 态 UI：盾牌图标 + 批准 / 拒绝按钮），并按数组下标自动编号。

**位置**：工具调用卡排在**正文之上**（推理之下）。这是有意为之——审批入口必须显眼，若排在长正文之后，用户很可能根本看不到确认按钮。代价是：当一段回复「先出文本、再调工具、再续写」时，文本在消息模型里是一个整体，无法还原真实的交错顺序。

**挂起时的表现**（消息带 `interrupt` 且工具调用 `status === 'approval'`）：

- 卡片上方显示一条琥珀色提示条（`chatPage.approvalRequired`，`role="status"`）；
- 该工具调用**默认展开**（折叠的话按钮等于不存在），并把 `approvalReason` 显示为副标题；
- 点击「批准」/「拒绝」分别派发 `approve` / `reject`。

组件**只派发事件、不修改 `messages`**，需由消费方接回 `useChat`：

```vue
<YdChatPage
  :messages="chat.messages.value"
  @approve="(_msgId, toolCallId) => chat.approve(toolCallId)"
  @reject="(_msgId, toolCallId) => chat.reject(toolCallId, '用户拒绝')"
/>
```

决议落地后 `toolCalls` 的 `status` 转 `success` / `error`，审批提示与按钮随之消失（续跑文本追加进同一条消息，不会新增气泡）。

> 边界：上游只发 `requiresApproval` 却没给工具调用 `id` 时，`useChat` 无法回灌决议，消息上不会出现 `interrupt`。此时卡片如实保持 `approval` 态但**不默认展开**，且即使手动展开后点击按钮，组件也会拦下事件（否则消费方会收到 `toolCallId` 为 `undefined` 的无效事件）。

## 多版本回答（R15）

消息带 `versions` 且长度 > 1 时，组件会在操作区渲染版本切换器：

- **assistant 消息**：由 `YdMessageActions` 承载，位于复制 / 重新生成等按钮**之后**；
- **user 消息**：用户消息不走 `YdMessageActions`，改为一个与编辑入口同几何的紧凑切换器。

点击上一版 / 下一版派发 `switch-version(messageId, index)`，参数是**目标下标**（不是位移）。
组件**只派发事件、不修改 `messages`**：

```vue
<YdChatPage
  :messages="chat.messages.value"
  :streaming="chat.isStreaming.value"
  @switch-version="chat.switchVersion"
/>
```

### 切换时保持滚动位置

列表条数不变、但消息高度会变。若不做处理，被切消息**上方**的高度变化会把视口推移，
用户读到的位置就跳走了。

组件在派发事件前先量该消息根节点（`data-message-id` 定位）的 `top`，改完数据后
通过 `YdConversation` 暴露的 `preserveScroll()` 按位移校正 `scrollTop`，把这条消息
钉在原处。若消费方替换了 `YdConversation` 实现（没有 `preserveScroll`），
事件仍会照常派发，只是不做校正。

> ⚠️ 流式进行中切换器整体禁用（`versionsDisabled`），`handleSwitchVersion` 也会提前返回：
> 否则后续流式增量会写进刚切过去的旧版本，污染那一版的内容。

## 布局结构

组件包含三个主要区域：

1. **Header** - 顶部导航栏，包含标题、模型选择器、设置和登出按钮
2. **Sidebar** - 左侧会话列表，包含新建会话按钮和历史会话
3. **Content** - 右侧聊天区域，包含消息列表和输入框

## 无障碍

- 消息列表（`YdConversation`）是 `role="log"` + `aria-live`，流式期间用 `aria-busy` 挂起播报、结束后整体播报一次。
- **选区浮动工具条**是 `role="toolbar"`，可访问名走语言包（键 `chatPage.selectionActions`）。⚠️ 它 `Teleport` 到 `body`，因此不被消息区的 `overflow` 裁剪，但也意味着它不在消息列表的 DOM 子树里——不要指望它被列表的 live region 带播。
- 「回到底部」悬浮按钮的可访问名为 `chatPage.backToBottom`。
