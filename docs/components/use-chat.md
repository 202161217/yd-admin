# useChat AI 对话状态管理

`useChat` 是 AI 聊天页面（`YdChatPage`）配套的状态管理 composable：负责消息列表、输入框、流式追加、**消息生命周期状态**、多模态分片内容、中止（stop）、原地重跑（retry）、重新生成（regenerate）、**工具审批挂起与续跑（interrupt / resume）**与错误处理。

## 基本用法

```ts
import { useChat } from "../../src/composables/use-chat";

const {
  messages,
  input,
  isStreaming,
  error,
  lastMessage,
  send,
  stop,
  regenerate,
  clearConversation,
  removeMessage,
  setMessages,
  pushMessage,
} = useChat({
  initialMessages: [],
  request: async ({ messages, signal, updateAssistant, setError }) => {
    const res = await fetch("/api/chat", {
      method: "POST",
      body: JSON.stringify({ messages }),
      signal,
    });
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let content = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      content += decoder.decode(value, { stream: true });
      // 增量更新当前这条 assistant 消息
      updateAssistant({ content });
    }
  },
});
```

## 流式分块（结构化）

`request` 也可返回 `AsyncIterable` / `Iterable` 分块，`useChat` 会自行累积：

```ts
const chat = useChat({
  request: async function* ({ updateAssistant }) {
    yield { type: "reasoning", content: "让我思考一下..." };
    yield { type: "text", content: "答案" };
    yield { type: "text", content: "详情" };
  },
});
```

分块类型：

| 类型                                                    | 说明            |
| ------------------------------------------------------- | --------------- |
| `string`                                                | 文本增量        |
| `{ type: 'text', content }`                             | 文本增量        |
| `{ type: 'reasoning', content }`                        | 深度思考增量    |
| `{ type: 'error', message }`                            | 抛出错误        |
| `{ type: 'tool_call', id?, name, arguments?, status? }` | 工具调用增量    |
| `{ type: 'sources', items: SourceItem[] }`              | 引用来源增量    |
| `{ type: 'token', usage: { input?, output?, total? } }` | 消耗 token 统计 |

新分块会累积到 assistant 消息的 `toolCalls` / `sources` / `usage` 字段，供 `YdToolCall` / `YdSources` / `YdTokenCounter` 增量渲染。

## 消息生命周期状态

`AiChatMessageStatus` 描述一条消息从插入到定稿的过程：

| 状态        | 含义                                      |
| ----------- | ----------------------------------------- |
| `pending`   | 已乐观插入、请求尚未开始                  |
| `streaming` | 流式接收中                                |
| `complete`  | 正常完成                                  |
| `error`     | 失败（内容原地保留，可 `retry` 原地重跑） |
| `aborted`   | 被用户主动中止（已收到的部分内容保留）    |

`useChat` 产出的消息**一定**带 `status`；手工构造时可省略，用 `getMessageStatus(message)` 读取会按 `error` 推导缺省值（有 `error` → `error`，否则 → `complete`）。

```ts
import { getMessageStatus, isAiChatMessageTerminal } from "../../src/types/ai-message";

const status = getMessageStatus(message);
if (isAiChatMessageTerminal(status)) {
  // 已定稿，不再变化
}
```

该枚举**刻意与 `AiNodeStatus`（节点执行态）分开**：`aborted` / `streaming` 在节点侧没有对应语义。需要统一判态时用 `toAiNodeStatus(status)` 跨映射（`aborted` 映射为 `null`）。

## 多模态内容（parts）

`content` 支持两种形态：

- **纯文本**：`string`。没有图片 / 文件附件时始终以此形态存储，老代码读 `msg.content` 拿到字符串的行为不变；
- **分片数组**：`AiMessagePart[]`。带上图片 / 文件附件时使用。

读取侧**不要**直接按字符串用 `content`，统一走投影函数：

```ts
import {
  getMessageText,
  getMessageImageParts,
  getMessageFileParts,
  buildMessageContent,
} from "../../src/types/ai-message";

getMessageText(message.content); // 所有 text 分片按序拼接
getMessageImageParts(message.content); // AiImagePart[]
getMessageFileParts(message.content); // AiFilePart[]
```

发送时可直接传附件，`useChat` 会按 `type` 前缀自动归类：

```ts
await send("看一下这张图", {
  files: [{ name: "chart.png", type: "image/png", url: "/chart.png" }],
});
```

也可以自己组装分片：

```ts
await send([
  { type: "text", text: "对比这两份材料" },
  { type: "file", name: "a.pdf", url: "/a.pdf" },
  { type: "file", name: "b.pdf", url: "/b.pdf" },
]);
```

分片类型：

| 分片                                       | 说明                                          |
| ------------------------------------------ | --------------------------------------------- |
| `{ type: 'text', text }`                   | 文本                                          |
| `{ type: 'image', url, alt?, name?, ... }` | 图片（`url` 支持 objectURL / dataURL / http） |
| `{ type: 'file', name, url?, size?, ... }` | 文件附件                                      |

> ⚠️ **破坏性变更**：`content` 的类型由 `string` 变为 `string | AiMessagePart[]`。
> 直接按字符串使用（`msg.content.length`、`msg.content.slice()` 等）需改为 `getMessageText(msg.content)`。

## 工具审批（interrupt / resume）

对标 Qoder / Trae 的权限确认闭环：模型发起敏感工具调用（删文件、跑命令、发请求）时先挂起回合，等用户确认后再继续。**库本身对后端零假设**——不要求长连接，也不要求服务端能暂停。

### 协议

1. 后端在流里发一个 `tool_call` 分片，带 `requiresApproval: true`（建议同时给 `id` 与 `approvalReason`）：
   ```ts
   { type: "tool_call", id: "t1", name: "delete_file", arguments: { path: "/tmp/a.txt" }, requiresApproval: true, approvalReason: "将删除 3 个文件" }
   ```
2. `useChat` 把该工具调用置为 `approval` 态，并在消息上写 `interrupt`，然后**挂起当前回合**（消息 `status` 仍是 `streaming`，`isStreaming` 仍为 `true`）。
3. 用户确认后调用 `approve(toolCallId, result)` 或 `reject(toolCallId, reason)`：决议立即落到对应工具调用（`success` + `output` / `error` + `error`），挂起点清除。
4. `useChat` 随即**续跑本回合**——把决议交给 `resume` 回调，消费其返回的分片并追加到**同一条** assistant 消息（不新增气泡）。续跑段里若再次出现 `requiresApproval`，会继续挂起，直到本回合不再有待审批项。

### 续跑回调

`resume` 缺省复用 `request`。对**无状态后端**这就是正确实现：重新读取 `messages` 即可——此时最后一条 assistant 消息的 `toolCalls` 已带上决议结果，服务端据此继续生成。有状态后端（如 SSE 长连接等待回灌）可传入自定义实现，从 `options.decision` 取本次决议。

```ts
const chat = useChat({
  request: ({ messages, signal }) => fetchStream("/api/chat", { messages, signal }),
  // 可选：走独立通道续跑
  resume: ({ decision, signal }) => fetchStream("/api/chat/resume", { decision, signal }),
});

// 组件里（YdChatPage 只派发事件，接线由消费方决定）
// <YdChatPage :messages="chat.messages.value"
//   @approve="(_m, id) => chat.approve(id)"
//   @reject="(_m, id) => chat.reject(id, '用户拒绝')" />
```

### 相关类型

```ts
type AiToolCallStatus = "pending" | "running" | "success" | "error" | "approval";

interface AiToolCall {
  id?: string;
  name: string;
  arguments?: Record<string, unknown> | string;
  output?: unknown;
  error?: string;
  status?: AiToolCallStatus;
  requiresApproval?: boolean;
  approvalReason?: string;
}

/** 消息上的待审批挂起点 */
interface AiMessageInterrupt {
  toolCallId: string;
  toolName: string;
  arguments?: Record<string, unknown> | string;
  approvalReason?: string;
}

/** 一次审批决议 */
interface AiToolDecision {
  toolCallId: string;
  approved: boolean;
  result?: unknown;
  reason?: string;
}
```

配套导出的纯函数（便于在组件 / 测试里自行推演状态）：

| 函数                         | 签名                                    | 说明                                                                                 |
| ---------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------ |
| `applyToolDecision`          | `(toolCalls, decision) => AiToolCall[]` | 把决议落到工具调用数组上；未命中 `toolCallId` 时原样返回入参引用。纯函数，不修改入参 |
| `getPendingApprovalToolCall` | `(message) => AiToolCall \| null`       | 按 `message.interrupt.toolCallId` 定位挂起项                                         |

### 边界行为

- **`toolCallId` 可省略**：同一时刻只有一个待审批项时，`approve()` / `reject()` 不传 id 也能命中；传入不匹配的 id 则**不产生决议**，保持挂起。
- **挂起期间 `stop()`**：按「拒绝」收尾（`reason: "aborted"`），消息转 `aborted`，run-loop 不会永久停在 `await` 上，也不会再续跑。
- **`requiresApproval` 但缺 `id`**：无法回灌决议，因此**不挂起**，按普通工具调用处理（如实保留 `approval` 态，但不写 `interrupt`）。
- **续跑出错**：消息落 `error`，但挂起点已清除、决议本身已落地。
- **新回合开始**会清掉上一回合遗留的挂起点与决议队列。

## 与 ChatPage 联动

将 `messages` / `streamingContent` / `streaming` 传入 `YdChatPage`：

```vue
<template>
  <YdChatPage
    :messages="messages"
    :streaming="isStreaming"
    :streaming-content="streamingContent"
    :streaming-reason="streamingReason"
    @send="send"
    @stop="stop"
    @regenerate="regenerate"
    @switch-version="switchVersion"
    @edit-message-commit="editMessage"
    @approve="(_messageId, toolCallId) => approve(toolCallId)"
    @reject="(_messageId, toolCallId) => reject(toolCallId, '用户拒绝')"
  />
</template>

<script setup>
import { computed } from "vue";
import { useChat } from "../../src/composables/use-chat";
import YdChatPage from "../../src/components/base/chat-page/chat-page.vue";

const {
  messages,
  input,
  isStreaming,
  lastMessage,
  send,
  stop,
  regenerate,
  switchVersion,
  editMessage,
  approve,
  reject,
} = useChat({
  request: async ({ updateAssistant }) => {
    updateAssistant({ content: "这是模拟的流式回复" });
  },
});

const streamingContent = computed(() => {
  const last = lastMessage.value;
  return isStreaming.value && last?.role === "assistant" ? last.content : "";
});

const streamingReason = computed(() => {
  const last = lastMessage.value;
  return isStreaming.value && last?.role === "assistant" ? (last.reasoning ?? "") : "";
});
</script>
```

## 多版本回答与分支树（R15）

### 为什么

旧版 `regenerate()` 会把这条回答**整条裁掉再新建**，于是「上一版说了什么」永久丢失，
用户也没法在两个回答之间比较。R15 改成在同一槽位上**追加版本**。

### 数据模型

```
AiChatMessage
├─ versions: AiChatVersion[]   // ≥ 2 时才有意义
├─ activeVersion: number       // 当前展示的是哪一版
└─ content / status / …        // 恒为 versions[activeVersion] 的镜像
```

镜像不变式由 `useChat` 内部单点维护（`patchMessage` 在写顶层的同时写活动版本），
因此**流式增量也会落到版本里**，切一次版本不会丢内容。

### 三种重跑语义的对比

| 方法                           | 消息 id | 消息条数 | 版本数    | 适用场景                            |
| ------------------------------ | ------- | -------- | --------- | ----------------------------------- |
| `retry(messageId?)`            | 不变    | 不变     | 不变      | 网络失败，原样再来一次              |
| `regenerate(messageId?)`       | 不变    | 不变     | **+1**    | 想看另一个回答，并保留旧的          |
| `editMessage(messageId, text)` | 不变    | 不变     | **+1 ×2** | 改一句再问：user 与 assistant 各 +1 |

`editMessage` 只接受**用户消息**，且只改文本——原消息上的图片 / 文件分片会保留
（`replaceMessageText()`）。编辑点**之后**的消息会被丢弃：单层分支，不做无限深度。

### 纯函数

| 函数                                        | 说明                                                   |
| ------------------------------------------- | ------------------------------------------------------ |
| `getMessageVersionCount(message)`           | 版本总数（无 `versions` / 空数组视为 `1`）             |
| `getActiveVersionIndex(message)`            | 活动版本下标（越界 / `NaN` 夹取到合法范围）            |
| `versionToMessagePatch(version)`            | 版本负载 → 可直接 `Object.assign` 到消息上的补丁       |
| `createVersionFromMessage(message, patch?)` | 从消息当前负载抽取一个版本（可覆盖字段造空版本）       |
| `setActiveMessageVersion(message, index)`   | 就地切版本（镜像顶层字段），返回是否**真的**发生了切换 |
| `pushMessageVersion(message, version)`      | 追加版本并切过去；首次追加会先把当前负载快照成版本 0   |
| `replaceMessageText(content, text)`         | 替换内容里的文本，保留图片 / 文件分片                  |

`versionToMessagePatch()` 会**逐字段显式写出**（含值为 `undefined` 的字段），
所以切到「没有 `error`」的版本时，上一版的报错会被清掉而不是残留。

### 边界行为

- **流式中禁止切换**：`switchVersion()` 直接返回 `false`，UI 侧应传
  `versionsDisabled`。否则后续增量会写进刚切过去的旧版本，污染那一版的内容。
- **越界下标一律夹取**，不抛错：UI 的上一版 / 下一版按钮无需自己判边界。
- `regenerate` 指向 user 消息或省略时，取该提问对应的回答（其后第一条 assistant）；
  若该槽位还不存在（提问后就被中止），则新建一条 assistant 消息。
- `editMessage` 对空文本 / 非 user 消息 / 未知 id / 流式中一律**静默忽略**。

### 滚动位置保持

切换版本时列表条数不变、但某条消息的高度会变。浏览器只保证 `scrollTop` 不变，
一旦被切的那条消息**上方**高度变化，视口就会被推移。

`YdChatPage` 的做法是：先量该消息根节点的 `top`，改完数据后按位移校正 `scrollTop`
（由 `YdConversation` 暴露的 `preserveScroll()` 承担）。消息行带 `data-message-id`
供定位。

## API

### `useChat(options)`

| 参数            | 类型                  | 说明                                                               |
| --------------- | --------------------- | ------------------------------------------------------------------ |
| initialMessages | `AiChatMessage[]`     | 初始消息列表                                                       |
| request         | `AiChatStreamRequest` | 流式请求回调（必填）                                               |
| resume          | `AiChatResumeRequest` | 审批决议后的续跑回调（可选）。缺省复用 `request`，见下「工具审批」 |

### 返回值

| 方法 / 属性                     | 类型                                                                                  | 说明                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `messages`                      | `Ref<AiChatMessage[]>`                                                                | 消息列表                                                                         |
| `input`                         | `Ref<string>`                                                                         | 输入框内容（配合 v-model）                                                       |
| `isStreaming`                   | `Ref<boolean>`                                                                        | 是否正在流式输出                                                                 |
| `error`                         | `Ref<string \| null>`                                                                 | 全局错误                                                                         |
| `lastMessage`                   | `ComputedRef<AiChatMessage \| undefined>`                                             | 当前最后一条消息                                                                 |
| `send(content?, options?)`      | `(content?: string \| AiMessagePart[], options?: { files?, data? }) => Promise<void>` | 发送消息（纯文本或分片数组）                                                     |
| `stop()`                        | `() => void`                                                                          | 中止当前流式请求（当前 assistant 转 `aborted`，已收到内容保留）                  |
| `pendingInterrupt`              | `ComputedRef<AiMessageInterrupt \| null>`                                             | 当前待审批挂起点（无则 `null`）                                                  |
| `approve(toolCallId?, result?)` | `(toolCallId?: string, result?: unknown) => void`                                     | 批准挂起的工具调用，并把 `result` 写入其 `output`，随后续跑                      |
| `reject(toolCallId?, reason?)`  | `(toolCallId?: string, reason?: string) => void`                                      | 拒绝挂起的工具调用，`reason` 写入其 `error`，随后续跑                            |
| `retry(messageId?)`             | `(messageId?: string) => void`                                                        | 原地重跑：复用**同一条** assistant 消息 id，不新增消息、不闪烁；**不产生新版本** |
| `regenerate(messageId?)`        | `(messageId?: string) => void`                                                        | 重新生成：在**同一条** assistant 消息上**追加一个版本**（R15 起不再删除重发）    |
| `switchVersion(messageId, i)`   | `(messageId: string, index: number) => boolean`                                       | 切换显示版本（R15）；越界夹取，流式期间直接返回 `false`                          |
| `editMessage(messageId, text)`  | `(messageId: string, content: string) => void`                                        | 编辑用户消息并重跑（R15）：同一槽位追加 user 版本 + 回答版本                     |
| `clearConversation()`           | `() => void`                                                                          | 清空对话（同时中止）                                                             |
| `removeMessage(messageId)`      | `(id: string) => void`                                                                | 删除单条消息                                                                     |
| `setMessages(next)`             | `(messages: AiChatMessage[]) => void`                                                 | 整体替换消息列表                                                                 |
| `pushMessage(message)`          | `(message: AiChatMessage) => void`                                                    | 追加一条消息                                                                     |

### `AiChatMessage`

```ts
interface AiChatMessage {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  /** 文本内容，或分片数组（带图片 / 文件附件时）。读取请用 getMessageText() 等投影函数 */
  content: string | AiMessagePart[];
  /** 生命周期状态。useChat 产出的消息一定带此字段；手工构造可省略 */
  status?: AiChatMessageStatus;
  reasoning?: string; // 深度思考内容
  toolCalls?: AiToolCall[]; // 工具调用列表
  /** 待用户审批的挂起点（仅审批期间存在，决议后自动清除） */
  interrupt?: AiMessageInterrupt;
  sources?: AiSourceItem[]; // 引用来源
  usage?: AiTokenUsage; // 消耗 token 统计
  files?: AiFileItem[]; // 附件文件（派生字段，等价于 content 中的 image / file 分片）
  error?: string; // 错误信息（status === 'error' 时同时存在）
  createdAt?: number; // 创建时间戳
  /** 多版本回答（R15）。长度 > 1 时消费方可渲染 < 2/3 > 切换器 */
  versions?: AiChatVersion[];
  /** 当前活动版本下标（versions 非空时有效；缺省 0，越界会被夹取） */
  activeVersion?: number;
}
```

### `AiChatVersion`（R15）

一条消息的**一个版本**。只承载「会随重新生成而变化的负载」，不含 `id` / `role` /
`versions` 自身，因此不存在递归、可直接 JSON 序列化。

```ts
interface AiChatVersion {
  id: string;
  content: string | AiMessagePart[];
  status?: AiChatMessageStatus;
  reasoning?: string;
  toolCalls?: AiToolCall[];
  sources?: AiSourceItem[];
  usage?: AiTokenUsage;
  files?: AiFileItem[];
  error?: string;
  createdAt?: number;
}
```

⚠️ **版本不是一条独立可渲染的消息。** 消息顶层字段恒等于
`versions[activeVersion]` 的镜像，读顶层即可——只有渲染切换器时才需要读
`versions.length` / `activeVersion`。

⚠️ `interrupt`（审批挂起点）**刻意不属于版本**：它绑定「当前正在跑的回合」，
是运行时状态，切到历史版本后没有任何意义。
