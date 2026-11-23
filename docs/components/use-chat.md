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

| 类型                                                    | 说明                                         |
| ------------------------------------------------------- | -------------------------------------------- |
| `string`                                                | 文本增量                                     |
| `{ type: 'text', content }`                             | 文本增量                                     |
| `{ type: 'reasoning', content }`                        | 深度思考增量                                 |
| `{ type: 'error', message }`                            | 抛出错误                                     |
| `{ type: 'tool_call', id?, name, arguments?, status? }` | 工具调用增量                                 |
| `{ type: 'tool_result', id, output?, status?, error? }` | 工具执行结果（按 `id` 回填到同一条工具调用） |
| `{ type: 'sources', items: SourceItem[] }`              | 引用来源增量（按 `url ?? title` 去重）       |
| `{ type: 'step', index }`                               | 多步 agent 的步骤边界                        |
| `{ type: 'token', usage: { input?, output?, total? } }` | 消耗 token 统计                              |

新分块会累积到 assistant 消息的 `toolCalls` / `sources` / `usage` / `step` 字段，供 `YdToolCall` / `YdSources` / `YdTokenCounter` 增量渲染。

### 工具调用：`tool_call` 与 `tool_result` 是同一次调用的两段

`tool_call` 建立调用（`id` + 入参），`tool_result` 回填输出。`useChat` 按 `id` 合并到**同一条** `AiToolCall` 上，因此服务端可以分两段发：

```ts
yield { type: "tool_call", id: "c1", name: "search", arguments: { q: "vue" } };
yield { type: "tool_result", id: "c1", output: { hits: 3 } };
// → 一条工具调用，status: "success"，output: { hits: 3 }
```

两条边界规则：

- **同 id 的 `tool_call` 会就地合并**（后到的字段覆盖，但空值不覆盖已有的 `name` / `arguments`），不会产生重复卡片；
- **`tool_result` 未命中 id 时被丢弃**——凭空造一条没有工具名/入参的卡片对用户没有信息量。

### `step`：多步 agent 的边界

`index` 由**服务端**给出（`useChat` 不自行计数——断线续流时本地计数会从头开始，与服务端已发的步骤错位），写入消息的 `step` 字段。单步对话下恒为 `undefined`。

### 有序分片 `parts`（L2）

除了 `content`，assistant 消息还带 `parts`——**完整到达序列**（含 `reasoning` / `tool` / `source` 分片）。这让「文本 → 工具 → 文本」与「推理 → 正文 → 推理」能按顺序渲染，而不是被压成几个固定区块。

两者的分工是刻意的：

| 字段      | 装什么                                                | 形态承诺                                  |
| --------- | ----------------------------------------------------- | ----------------------------------------- |
| `content` | 文本 + 附件（image / file）                           | 纯文本时**仍是 `string`**（R13 承诺不变） |
| `parts`   | 文本 + 附件 + reasoning + tool + source（按到达顺序） | 恒为数组；`content` 是它的同类型投影      |

`parts` 与扁平字段（`reasoning` / `toolCalls` / `sources`）的等价性由 `tests/chat-message-parts-sync.test.ts` 逐字段守卫——共存期里任何一边单独改动都会让那条测试变红。

读取请走投影函数，不要直接遍历（老数据可能只有 `content`）：

```ts
import {
  getMessageText,
  getMessageReasoningText,
  getMessageToolCalls,
  getMessageSources,
  hasOrderedParts,
} from "../../src/types/ai-message";

getMessageText(message.parts ?? message.content); // 正文
getMessageReasoningText(message.parts); // 推理全文（等价于 message.reasoning）
getMessageToolCalls(message.parts); // 工具调用（与 message.toolCalls 逐条相等）
getMessageSources(message.parts); // 来源（与 message.sources 相等）
hasOrderedParts(message); // 是否含 reasoning / tool / source 分片
```

> ⚠️ `message.files` 已标 `@deprecated`：它是 `content` 中 image / file 分片的派生镜像，库内没有任何组件读它，保留只为不破坏已直接读 `msg.files` 的外部消费方。新代码请读 `content` 分片。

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
  files: [{ name: "your-image.png", type: "image/png", url: "/your-image.png" }],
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

#### 有状态后端（SSE 长连接）的接线要点

`resume` 收到的参数是 `{ messages, signal, decision, data, updateAssistant, setError }`。
四条实测行为（2026-10-30 用探针逐条验证，均**不是**推测）：

**① `data` 会原样透传到 `resume`。** `send(content, { data })` 里的 `data` 一路带到续跑，
所以「会话 id / 连接 id」这类上下文可以只传一次：

```ts
chat.send("查一下库存", { data: { sessionId: "s-42" } });
// request 与 resume 都能拿到 { sessionId: "s-42" }
```

**② `signal` 与 `request` 是同一个 `AbortSignal`。** 它来自本回合的 `AbortController`，
`stop()` 会 `abort()` 它。所以 `resume` 里可以直接 `fetch(url, { signal })`，
用户点「停止」时续跑请求会一并中止 —— **不要**在 `resume` 里新建 controller 并忽略它。

**③ `stop()` 在审批挂起期间**：`useChat` 会把挂起项按「拒绝」收尾
（`decision = { approved: false, reason: "aborted" }`）、消息落 `aborted`、
`send()` 的 Promise 正常 resolve，但**`resume` 不会被调用**。

> ⚠️ 这条对**有状态后端**有实际影响：`stop()` 之后服务端**收不到任何决议**。
> 如果后端的长连接在审批点上一直挂着等回灌，连接会泄漏到服务端超时。
> 无状态后端不受影响 —— 它本来就不维护连接。

**解法：`onAbort` 钩子。** `stop()` 丢弃的决议会通过它交出来，这是有状态后端
唯一的通知点：

```ts
const chat = useChat({
  request: (o) => fetchStream("/api/chat", o),
  resume: (o) => fetchStream("/api/chat/resume", o),
  onAbort: ({ messageId, decisions }) => {
    // 这些决议**不会再送到服务端**，通知它释放长连接
    void fetch("/api/chat/abort", {
      method: "POST",
      body: JSON.stringify({
        messageId,
        toolCallIds: decisions.map((d) => d.toolCallId),
      }),
    });
  },
});
```

`decisions` 里混着**两种来源**，不要假设全是 `approved: false`：

| 来源                                          | `approved`                    | 说明                     |
| --------------------------------------------- | ----------------------------- | ------------------------ |
| 用户已点批准、但 `resume` 还没送出就 `stop()` | `true`（带 `result`）         | **已批准过**，只是没送达 |
| `stop()` 自动按「拒绝」收尾的挂起项           | `false` + `reason: "aborted"` | 用户主动中止             |

对服务端而言两者都是「不会来了」，按 `toolCallId` 一起释放即可。
触发时机：只在**确实有决议被丢弃**时调用（没有挂起项的普通 `stop()` 不触发），
且在消息落 `aborted` **之后**；`onAbort` 抛错会被吞掉，不影响终态。

**④ 一轮内可连续多次审批。** `resume` 会被反复调用，直到该回合不再产生
`requiresApproval` 的 `tool_call`。因此 `resume` 必须是**幂等可重入**的：
不要在里面做「只允许一次」的一次性初始化。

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

## 接入后端：`useStream` 的协议方言

`useChat` 的 `request` 只要返回 `AsyncIterable<AiChatStreamChunk>` 即可。`useStream` 把
`fetch` / SSE / NDJSON 的 `ReadableStream` 解析成这个形状，并支持三种 **wire 协议方言**
（`protocol`，与 `format` 的帧格式正交）：

| `protocol`       | 适用后端                                      |
| ---------------- | --------------------------------------------- |
| `openai`（默认） | OpenAI 风格 `choices[0].delta`                |
| `ai-sdk`         | Vercel AI SDK 的 UI message stream            |
| `native`         | 直接发 `AiChatStreamChunk` 形状（自定义后端） |

接 AI SDK 后端只需一行，**不需要安装 `@ai-sdk/*`**（那套 wire format 就是标准 SSE）：

```ts
import { useChat } from "../../src/composables/use-chat";
import { useStream } from "../../src/composables/use-stream";

const { stream } = useStream();

const chat = useChat({
  request: async ({ messages, signal }) => {
    const resp = await fetch("/api/chat", {
      method: "POST",
      body: JSON.stringify({ messages }),
      signal,
    });
    return stream(resp, { format: "sse", protocol: "ai-sdk" });
  },
});
```

映射关系：

| AI SDK 事件                                       | 产出 chunk                                     |
| ------------------------------------------------- | ---------------------------------------------- |
| `text-delta` / `reasoning-delta`                  | `{ type: 'text' \| 'reasoning', content }`     |
| `tool-input-available`                            | `{ type: 'tool_call', id, name, arguments }`   |
| `tool-output-available` / `tool-output-error`     | `{ type: 'tool_result', id, output \| error }` |
| `source-url` / `source-document`                  | `{ type: 'sources', items: [item] }`           |
| `start-step`                                      | `{ type: 'step', index }`                      |
| `error`                                           | `{ type: 'error', message }`                   |
| `start` / `finish` / `*-start` / `*-end` / `file` | 无对应语义，跳过                               |

> **OpenAI 方言的工具调用是分片累积的**：首片带 `id` + `function.name`，后续片只有
> `function.arguments` 片段且**没有 id**（只有 `index`）。`useStream` 按 `index` 归并，
> 参数收全后只吐**一条** `tool_call`——不会把一个调用渲染成多张空白卡片。
> 服务端不发 `finish_reason` 就断流时，尾部还会 flush 一次，避免工具调用丢失。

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

| 参数            | 类型                               | 说明                                                                                |
| --------------- | ---------------------------------- | ----------------------------------------------------------------------------------- |
| initialMessages | `AiChatMessage[]`                  | 初始消息列表                                                                        |
| request         | `AiChatStreamRequest`              | 流式请求回调（必填）                                                                |
| resume          | `AiChatResumeRequest`              | 审批决议后的续跑回调（可选）。缺省复用 `request`，见下「工具审批」                  |
| onAbort         | `(info: UseChatAbortInfo) => void` | `stop()` 丢弃决议时的通知钩子（可选）。有状态后端靠它释放长连接，见「工具审批 → ③」 |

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
