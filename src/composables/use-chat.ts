import { computed, ref, type ComputedRef, type Ref } from "vue";
import {
  AI_CHAT_VERSION_PAYLOAD_KEYS,
  applyToolDecision,
  buildMessageContent,
  createAiChatId,
  getActiveVersionIndex,
  getMessageFiles,
  getMessageText,
  isAiChatMessageTerminal,
  normalizeMessageContent,
  pushMessageVersion,
  replaceMessageText,
  setActiveMessageVersion,
  type AiChatMessage,
  type AiChatMessageContent,
  type AiChatMessageStatus,
  type AiChatResumeRequest,
  type AiChatStreamChunk,
  type AiChatStreamRequest,
  type AiFileItem,
  type AiMessageInterrupt,
  type AiMessagePart,
  type AiSourceItem,
  type AiSourcePart,
  type AiTokenUsage,
  type AiToolCall,
  type AiToolCallStatus,
  type AiToolDecision,
  type AiToolPart,
} from "../types/ai-message";

/* ────────────────────────────────────────────────────────────────────────────
 * 路径兼容 re-export
 *
 * 这些类型 / 工具原先声明在本文件，R13 迁移到 `types/ai-message`（与 R11 的
 * `types/ai-status` 同一组织方式）。此处继续导出，`composables/use-chat` 这一
 * 导入路径对消费方保持可用。
 * ──────────────────────────────────────────────────────────────────────────── */

export type {
  AiChatMessage,
  AiChatMessageContent,
  AiChatMessageStatus,
  AiChatMessageStatusKind,
  AiChatMessageStatusToNodeStatus,
  AiChatResumeRequest,
  AiChatRole,
  AiChatStreamChunk,
  AiChatStreamRequest,
  AiChatVersion,
  AiChatVersionPatch,
  AiFileItem,
  AiFilePart,
  AiImagePart,
  AiMessageInterrupt,
  AiMessagePart,
  AiSourceItem,
  AiTextPart,
  AiTokenUsage,
  AiToolCall,
  AiToolCallStatus,
  AiToolDecision,
} from "../types/ai-message";

export {
  AI_CHAT_MESSAGE_STATUSES,
  AI_CHAT_MESSAGE_TERMINAL_STATUSES,
  AI_CHAT_VERSION_PAYLOAD_KEYS,
  applyToolDecision,
  buildMessageContent,
  createAiChatId,
  createVersionFromMessage,
  getActiveVersionIndex,
  getAiChatMessageStatusKind,
  getMessageFileParts,
  getMessageFiles,
  getMessageImageParts,
  getMessageStatus,
  getMessageText,
  getMessageVersionCount,
  getPendingApprovalToolCall,
  isAiChatMessageTerminal,
  normalizeMessageContent,
  pushMessageVersion,
  replaceMessageText,
  setActiveMessageVersion,
  toAiFileItem,
  toAiFileItems,
  toAiNodeStatus,
  versionToMessagePatch,
} from "../types/ai-message";

export interface UseChatOptions {
  /** 初始消息 */
  initialMessages?: AiChatMessage[];
  /** 流式请求回调（必填） */
  request: AiChatStreamRequest;
  /**
   * 审批决议后的续跑回调（R14，可选）。
   * 缺省复用 `request`（适合无状态后端：重新读取 `messages` 即可续跑）。
   */
  resume?: AiChatResumeRequest;
  /**
   * 本回合被中止、且**不会再送到服务端**的决议通知（可选）。
   *
   * 为什么需要这个钩子：`stop()` 会立刻中止本回合，`runAssistant` 的续跑循环
   * （`while (!stopped && decisions.length > 0)`）随即短路，于是：
   *   - 挂起中的审批项被按「拒绝」resolve 进 `decisions`；
   *   - 但 `resume` **一次都不会被调用**（这是对的：用户已经喊停）；
   *   - 那些决议就随 `finally` 的 `decisions = []` 被静默丢弃。
   *
   * 对**无状态后端**这没有问题（它本来就不维护连接）。但**有状态后端**
   * （SSE 长连接在审批点上等回灌）会因此收不到任何信号，连接一直挂到服务端超时。
   * 这个钩子就是那个「别的通道」——在这里 `POST /api/chat/abort` 或往长连接写一条
   * 取消帧，即可让服务端及时释放。
   *
   * 触发时机与语义：
   *   - 只在**本回合确实有待送达决议**时调用（没有挂起项时 `stop()` 不触发）；
   *   - 在消息落 `aborted` 终态**之后**调用，抛错会被吞掉（不能让它影响终态）；
   *   - `decisions` 里混着**两种来源**，不要假设全是 `approved: false`：
   *     ① 用户已点「批准」、但 `resume` 还没来得及送出就 `stop()` 的
   *        （`approved: true`，带 `result`）—— 这条**已经批准过**，只是没送达；
   *     ② `stop()` 自动按「拒绝」收尾的挂起项（`approved: false` + `reason: "aborted"`）。
   *     对服务端而言两者都是「不会来了」，按 `toolCallId` 一起释放即可。
   *
   * @example
   * ```ts
   * const chat = useChat({
   *   request: (o) => fetchStream("/api/chat", o),
   *   resume: (o) => fetchStream("/api/chat/resume", o),
   *   onAbort: ({ decisions }) => {
   *     // 有状态后端：通知服务端这些决议不会来了
   *     void fetch("/api/chat/abort", {
   *       method: "POST",
   *       body: JSON.stringify({ toolCallIds: decisions.map((d) => d.toolCallId) }),
   *     });
   *   },
   * });
   * ```
   */
  onAbort?: (info: UseChatAbortInfo) => void;
}

/** `onAbort` 的入参：本次中止时被丢弃的决议 */
export interface UseChatAbortInfo {
  /** 本回合的 assistant 消息 id（已落 `aborted`） */
  messageId: string;
  /**
   * 不会被送到服务端的决议（按产生顺序）。
   * 空数组的情况不会触发 `onAbort` —— 只有真有东西要丢弃时才通知。
   */
  decisions: AiToolDecision[];
}

export interface UseChatReturn {
  /** 消息列表 */
  messages: Ref<AiChatMessage[]>;
  /** 输入框内容（与 v-model 配合使用） */
  input: Ref<string>;
  /** 是否正在流式输出中 */
  isStreaming: Ref<boolean>;
  /** 全局错误（每次发送都会重置） */
  error: Ref<string | null>;
  /** 当前最后一条消息 */
  lastMessage: ComputedRef<AiChatMessage | undefined>;
  /**
   * 发送一条消息（内容为空时使用 input 的值）。
   * `content` 支持纯文本或分片数组（多模态）；附件经 `options.files` 传入，
   * 会按 mimeType 归入图片 / 文件分片。
   */
  send: (
    content?: string | AiMessagePart[],
    options?: { files?: AiFileItem[]; data?: Record<string, unknown> },
  ) => Promise<void>;
  /** 中止当前流式请求（当前 assistant 消息转 `aborted`，已收到的内容保留） */
  stop: () => void;
  /** 当前待审批挂起点（无则 `null`）。等价于读最后一条消息的 `interrupt` */
  pendingInterrupt: ComputedRef<AiMessageInterrupt | null>;
  /**
   * 通过审批（R14）：把工具调用置为 `success`，写入 `result`，然后续跑本回合。
   * 同一时刻只有一个待审批项时 `toolCallId` 可省略。
   */
  approve: (toolCallId?: string, result?: unknown) => void;
  /**
   * 拒绝审批（R14）：把工具调用置为 `error`，写入 `reason`，然后续跑本回合
   * （后端通常据此让模型换一条路走）。
   */
  reject: (toolCallId?: string, reason?: string) => void;
  /**
   * 重新生成（R15 起语义变更）。
   *
   * 不再「删掉旧回答重新发」，而是在**同一条** assistant 消息上**追加一个版本**
   * 并切过去（`versions` 首次出现时会把原回答快照成版本 0）。消息 `id` 不变、
   * 列表不增删，UI 切 `activeVersion` 即可在旧 / 新回答间来回看。
   *
   * `messageId` 指向 assistant → 重新生成该条回答；指向 user 或省略 → 取该提问
   * 对应的回答（其后第一条 assistant）。编辑点之后的残留消息会被丢弃（单层分支）。
   */
  regenerate: (messageId?: string) => void;
  /**
   * 原地重跑：复用**同一条** assistant 消息（id 不变，不新增消息、不闪烁），
   * 清空**当前活动版本**的产物后重发。典型场景是 `status === "error"` 后点重试。
   *
   * ⚠️ 与 `regenerate` 的区别：`retry` 不产生新版本（会覆盖当前版本），
   * 适合「这次是网络失败，原样再来一次」；想看两个回答的差异请用 `regenerate`。
   */
  retry: (messageId?: string) => void;
  /**
   * 切换消息的显示版本（R15）。
   *
   * 越界下标会被夹取；**流式进行中直接忽略**——否则后续增量会写进刚切过去的
   * 旧版本，把那一版的内容污染掉。返回是否真的发生了切换。
   */
  switchVersion: (messageId: string, index: number) => boolean;
  /**
   * 编辑用户消息并重跑（R15 单层分支树）。
   *
   * 同一槽位追加一个 user 版本并切过去，紧随其后的 assistant 消息**追加一个
   * 回答版本**而不是新建消息；编辑点之后的残留消息被丢弃。
   * 附件（图片 / 文件分片）沿用原消息——编辑只改文本。空文本 / 非 user 消息 /
   * 流式中一律忽略。
   */
  editMessage: (messageId: string, content: string) => void;
  /** 清空全部对话 */
  clearConversation: () => void;
  /** 删除单条消息 */
  removeMessage: (messageId: string) => void;
  /** 整体替换消息列表 */
  setMessages: (messages: AiChatMessage[]) => void;
  /** 追加一条消息 */
  pushMessage: (message: AiChatMessage) => void;
}

/** 生成消息 / 版本 id（R15 起统一走 `createAiChatId`，避免两套 id 规则漂移） */
function createMessageId(): string {
  return createAiChatId("msg");
}

/**
 * 全文本分片时折叠回 `string`。
 *
 * 这是「文本消息保持老形态」的关键：只有真的带图片 / 文件时 `content` 才是数组，
 * 老消费方读 `msg.content` 在纯文本场景下依旧拿到字符串。
 */
function collapseParts(parts: AiMessagePart[]): AiChatMessageContent {
  return parts.some((part) => part.type !== "text") ? parts : getMessageText(parts);
}

/** 追加文本增量：续写末尾的 text 分片，没有则新建（不覆盖图片 / 文件分片） */
function appendTextPart(parts: AiMessagePart[], delta: string): void {
  const last = parts[parts.length - 1];
  if (last && last.type === "text") last.text += delta;
  else parts.push({ type: "text", text: delta });
}

/** 追加推理增量：续写末尾的 reasoning 分片，没有则新建（L2 交错） */
function appendReasoningPart(parts: AiMessagePart[], delta: string): void {
  const last = parts[parts.length - 1];
  if (last && last.type === "reasoning") last.text += delta;
  else parts.push({ type: "reasoning", text: delta });
}

/**
 * 把 `toolCalls` 的最新对象重新指到分片上（L2 共存期的关键一步）。
 *
 * 为什么必须有：`upsertToolCall` / `applyToolDecision` 都返回**新对象**
 * （`{ ...tool }`）。分片里存的是对象引用，不重新指向就会「分片里还是
 * `running`，扁平字段已经是 `success`」——这正是本库记录过的漂移形态，
 * 而且运行时完全静默。
 *
 * 对齐依据是**下标**：`toolCalls` 与 `tool` 分片恒为同序 1:1（都按到达顺序追加），
 * 因此不需要 id 映射，也不怕无 id 的工具调用。
 */
function syncToolParts(parts: AiMessagePart[], toolCalls: AiToolCall[]): void {
  const toolParts: AiToolPart[] = [];
  for (const part of parts) {
    if (part.type === "tool") toolParts.push(part);
  }
  for (let i = 0; i < toolParts.length && i < toolCalls.length; i++) {
    toolParts[i]!.call = toolCalls[i]!;
  }
  for (let i = toolParts.length; i < toolCalls.length; i++) {
    parts.push({ type: "tool", call: toolCalls[i]! });
  }
}

/** 同 `syncToolParts`，用于 `sources`（`mergeSources` 会用新对象替换重复项） */
function syncSourceParts(parts: AiMessagePart[], sources: AiSourceItem[]): void {
  const sourceParts: AiSourcePart[] = [];
  for (const part of parts) {
    if (part.type === "source") sourceParts.push(part);
  }
  for (let i = 0; i < sourceParts.length && i < sources.length; i++) {
    sourceParts[i]!.source = sources[i]!;
  }
  for (let i = sourceParts.length; i < sources.length; i++) {
    parts.push({ type: "source", source: sources[i]! });
  }
}

/**
 * 取消息的**有序序列**起点（L2）。
 *
 * 优先用消息自己的 `parts`（续跑时接着上一段）；没有则从 `content` 起步——
 * 这样「老数据 + 新流式」也能自然升级成有序形态，不需要迁移。
 */
function normalizeOrderedParts(message: AiChatMessage | undefined): AiMessagePart[] {
  if (message?.parts?.length) return [...message.parts];
  return normalizeMessageContent(message?.content);
}

/**
 * 按 id 合并工具调用（upsert）。
 *
 * 无 id 或 id 未命中时追加——这是「一条 chunk 一个工具」的旧协议，
 * 行为与之前的无条件 push 完全一致，不改变既有消费方的结果。
 *
 * 有 id 且命中时就地合并：这是**同一次工具调用被多段 chunk 描述**的场景
 * （先 `tool_call` 建立调用，再 `tool_result` 回填输出），
 * 无条件 push 会让它变成两张卡：第一张永远停在 `running`、第二张没有入参。
 */
function upsertToolCall(toolCalls: AiToolCall[], tool: AiToolCall): AiToolCall[] {
  if (!tool.id) return [...toolCalls, tool];
  const index = toolCalls.findIndex((existing) => existing.id === tool.id);
  if (index < 0) return [...toolCalls, tool];
  const next = [...toolCalls];
  // 后到的字段覆盖先到的，但**不覆盖**已有值中更「完整」的那份：
  // 续跑段的 `tool_call` 可能只带 id 而不带入参，用空值覆盖会让卡片内容消失。
  const merged: AiToolCall = { ...next[index], ...tool };
  if (!tool.name) merged.name = next[index]!.name;
  if (tool.arguments === undefined) merged.arguments = next[index]!.arguments;
  next[index] = merged;
  return next;
}

/**
 * 把一条 `tool_result` 分块回填到工具调用列表（L1）。
 *
 * 与 `upsertToolCall` 的区别在**未命中时的行为**：这里返回**原引用**（丢弃该结果），
 * 因为结果必须挂在一次已知的调用上。凭空追加一条没有工具名/入参的卡片，
 * 用户看到的是一个空白工具卡，比不显示更糟。
 */
function applyToolResult(
  toolCalls: AiToolCall[],
  result: { id: string; output?: unknown; status?: AiToolCallStatus; error?: string },
): AiToolCall[] {
  const index = toolCalls.findIndex((existing) => existing.id === result.id);
  if (index < 0) return toolCalls;
  const current = toolCalls[index]!;
  const next = [...toolCalls];
  next[index] = {
    ...current,
    output: result.output,
    status: result.error ? "error" : (result.status ?? "success"),
    // 成功时清掉可能残留的错误（续跑段先 error 后 success 的场景）
    error: result.error,
  };
  return next;
}

/**
 * 合并引用来源，按 `url ?? title` 去重。
 *
 * 重连续流（`streamWithResume` 重新拉取整段响应）与多步 agent 重发同一批来源时，
 * 不去重会让来源列表成倍膨胀。同一来源以**后到的为准**（服务端可能补全了 snippet）。
 */
function mergeSources(existing: AiSourceItem[], incoming: AiSourceItem[]): AiSourceItem[] {
  if (incoming.length === 0) return existing;
  const keyOf = (item: AiSourceItem): string => item.url ?? item.title;
  const index = new Map<string, number>();
  const merged = [...existing];
  merged.forEach((item, i) => index.set(keyOf(item), i));
  for (const item of incoming) {
    const key = keyOf(item);
    const hit = index.get(key);
    if (hit === undefined) {
      index.set(key, merged.length);
      merged.push(item);
    } else {
      merged[hit] = item;
    }
  }
  return merged;
}

/**
 * AI 对话状态管理 composable：
 * 负责消息列表、输入框、流式追加、中止(stop)、原地重跑(retry)、
 * 重新生成(regenerate)、消息生命周期状态与错误处理。
 * 与主流 AI 组件库（useXChat / useChat）对齐，供 YdChatPage 等组件消费。
 */
export function useChat(options: UseChatOptions): UseChatReturn {
  const request = options.request;
  const messages = ref<AiChatMessage[]>([...(options.initialMessages ?? [])]) as Ref<
    AiChatMessage[]
  >;
  const input = ref("");
  const isStreaming = ref(false);
  const error = ref<string | null>(null);

  let controller: AbortController | null = null;
  let activeAssistantId: string | null = null;
  // stop() 后置位：即便上游 iterable 不协作（未随 abort 结束），也不再写入消息
  let stopped = false;
  /**
   * 流式回合世代号：每次 runAssistant 启动自增。
   * stop() 后立即重发时新回合会重置 `stopped`，旧流的消费循环若仍以
   * `stopped` 判断就会跟着"复活"并把残留 chunk 写进新消息 —— 判断改为
   * `stopped && runGen === runGeneration`，世代不匹配的旧流一律按停止处理。
   */
  let runGeneration = 0;

  /* ── R14 审批挂起 ── */

  /** 当前正在等待决议的审批项（同一时刻最多一个） */
  let pendingDecision: { toolCallId: string; resolve: (decision: AiToolDecision) => void } | null =
    null;
  /** 本回合内已产生的决议，按序在每段流消费完后用于续跑 */
  let decisions: AiToolDecision[] = [];

  const lastMessage = computed(() => messages.value[messages.value.length - 1]);
  /** 当前待审批挂起点（读最后一条消息的 `interrupt`） */
  const pendingInterrupt = computed<AiMessageInterrupt | null>(
    () => lastMessage.value?.interrupt ?? null,
  );

  function findMessage(id: string): AiChatMessage | undefined {
    return messages.value.find((m) => m.id === id);
  }

  /**
   * 就地合并 patch，**保持消息对象身份不变**。
   *
   * ⚠️ 不要写成 `splice(index, 1, { ...current, ...patch })`：那样每收到一个分片
   * 都会换掉对象身份，任何在流式过程中捕获过该消息引用的一方（消费方模板、
   * 测试里的 `messages.value[i]`、以对象为 key 的 Map）都会永远读到旧快照。
   * 多阶段链路（R14 审批挂起 → 决议 → 续跑）会把这个问题放大成「决议看起来没落地」。
   * Vue 3 的 `ref` 是深响应，就地赋值同样触发更新，且省掉每片一次数组 splice。
   *
   * R15：消息带 `versions` 时，patch 里的**负载字段**同时写进当前活动版本，
   * 让「顶层字段 = `versions[activeVersion]`」这一镜像不变式在**所有写入路径**下
   * 都成立——否则流式增量只落在顶层，切一次版本就丢了。
   */
  function patchMessage(id: string, patch: Partial<AiChatMessage>) {
    const current = messages.value.find((m) => m.id === id);
    if (!current) return;
    Object.assign(current, patch);
    const versions = current.versions;
    if (!versions || versions.length === 0) return;
    const active = versions[getActiveVersionIndex(current)];
    if (!active) return;
    // 只搬运负载键：`id` / `role` / `versions` / `interrupt` 不属于版本
    for (const key of AI_CHAT_VERSION_PAYLOAD_KEYS) {
      if (key in patch) Object.assign(active, { [key]: patch[key] });
    }
  }

  /** 清除挂起点（真正删键而非置 `undefined`，避免留下值为 undefined 的键） */
  function clearInterrupt(id: string) {
    const current = messages.value.find((m) => m.id === id);
    if (!current || !current.interrupt) return;
    delete current.interrupt;
  }

  function updateAssistant(patch: Partial<AiChatMessage>) {
    // 世代校验：旧流（已被 stop→重发取代）经 request 回调进来的写入直接丢弃
    if (stopped && runGeneration !== stoppedGeneration) return;
    if (activeAssistantId) patchMessage(activeAssistantId, patch);
  }
  /** updateAssistant 所绑定回合的世代快照（runAssistant 开头刷新） */
  let stoppedGeneration = -1;

  // —— 流式文本合帧（I2 / W3-3）——
  // 每 chunk 做 O(chunk) 追加（appendTextPart），把 O(n) 的 collapseParts 折叠
  // 推迟到 rAF 刷帧（一帧至多一次），消除长回答「每 token 全文 join」的 O(n²)。
  // contentDirty 标记「有未落地的新文本」；终态（settle / stop / 审批挂起）前
  // 必须 flushPendingContent()，保证最终 content 与逐 chunk 同步时逐字符一致。
  let contentDirty = false;
  let contentFrame: number | null = null;
  /** consumeStream 正在累积的分片（供帧回调与外部 flush 折叠）；流外为 null */
  let activeParts: AiMessagePart[] | null = null;
  /** activeParts 所属回合的世代；帧回调据此丢弃过期回合的迟到的刷帧 */
  let activePartsGeneration = -1;
  /**
   * 有序序列（含 reasoning / tool / source）的累积缓冲（L2）。
   *
   * 与 `activeParts` 分开是**刻意的**：`content` 必须保持 R13 的语义
   * （纯文本时是 `string`，带附件时是 `[text, image…, file…]`），
   * 而有序序列还要装推理/工具/来源。合并成一个数组会让纯文本消息的
   * `content` 退化成数组，破坏「老消费方读 `msg.content` 拿字符串」的承诺。
   */
  let activeOrderedParts: AiMessagePart[] | null = null;

  function applyPendingContent(): void {
    // 帧回调可能晚于世代切换（stop→重发）触发：过期回合的脏数据不得落进新消息
    if (activePartsGeneration !== runGeneration) return;
    // 绕过 updateAssistant 的 stopped 守卫：待刷正文产生于 stop 之前，
    // 「已收到的部分内容保留」要求它即便在 stop 之后落地也不丢
    if (!contentDirty || !activeParts || !activeAssistantId) return;
    contentDirty = false;
    const patch: Partial<AiChatMessage> = { content: collapseParts(activeParts) };
    if (activeOrderedParts) patch.parts = [...activeOrderedParts];
    patchMessage(activeAssistantId, patch);
  }

  /** 有序序列立即落地（非文本分片用：它们不走 rAF 合帧，顺序必须精确） */
  function flushOrderedParts(): void {
    if (activePartsGeneration !== runGeneration) return;
    if (!activeOrderedParts || !activeAssistantId) return;
    patchMessage(activeAssistantId, { parts: [...activeOrderedParts] });
  }

  function flushPendingContent(): void {
    if (contentFrame !== null) {
      cancelAnimationFrame(contentFrame);
      contentFrame = null;
    }
    applyPendingContent();
  }

  function scheduleContentFlush(): void {
    contentDirty = true;
    if (contentFrame !== null) return;
    contentFrame = requestAnimationFrame(() => {
      contentFrame = null;
      applyPendingContent();
    });
  }

  /**
   * 落终态：仅当消息仍处于活动态（pending / streaming）时才写入，
   * 避免覆盖已被 `stop()` 标记的 `aborted` 或已置位的 `error`。
   */
  function settleAssistant(id: string, status: AiChatMessageStatus): void {
    const current = findMessage(id);
    if (!current) return;
    if (isAiChatMessageTerminal(current.status ?? "pending")) return;
    patchMessage(id, { status });
  }

  /**
   * 挂起当前回合等待用户审批（R14）。
   *
   * 挂起点写在消息的 `interrupt` 上（`status` 仍为 `streaming`——回合并未结束）。
   * 决议到达后把结果落到对应工具调用上并清除挂起点，同时把决议推入 `decisions`
   * 供 run-loop 续跑。
   */
  async function suspendForApproval(tool: AiToolCall): Promise<void> {
    const toolCallId = tool.id;
    // 没有 id 就无法定位工具调用，也就无法回灌决议——跳过审批，按普通工具执行
    if (!toolCallId) return;

    const assistantId = activeAssistantId;
    if (assistantId) {
      patchMessage(assistantId, {
        interrupt: {
          toolCallId,
          toolName: tool.name,
          arguments: tool.arguments,
          approvalReason: tool.approvalReason,
        },
      });
    }

    const decision = await new Promise<AiToolDecision>((resolve) => {
      pendingDecision = { toolCallId, resolve };
    });
    pendingDecision = null;

    if (assistantId) {
      const current = findMessage(assistantId);
      if (current) {
        const resolved = applyToolDecision(current.toolCalls ?? [], decision);
        // 有序序列里存的是 `AiToolCall` 的**引用**；`applyToolDecision` 返回新对象，
        // 这里必须同步回写，否则分片仍指向 `approval` 态的那个旧对象。
        const ordered = current.parts ? [...current.parts] : undefined;
        if (ordered) syncToolParts(ordered, resolved);
        patchMessage(assistantId, {
          toolCalls: resolved,
          ...(ordered ? { parts: ordered } : {}),
        });
      }
      clearInterrupt(assistantId);
    }
    decisions.push(decision);
  }

  async function consumeStream(
    source: AsyncIterable<AiChatStreamChunk> | Iterable<AiChatStreamChunk>,
    gen: number,
  ) {
    // 世代已过期的旧流直接不消费 —— stop() 后立即重发时，新回合重置了
    // stopped / activeParts，旧流若继续消费会把残留 chunk 写进新消息
    if (gen !== runGeneration) return;
    // 从消息当前状态起步（而非从零）：审批续跑时是**第二段流**，
    // 必须接着上一段的正文 / 推理 / 工具调用继续追加，否则会把已有内容清空。
    const current = activeAssistantId ? findMessage(activeAssistantId) : undefined;
    // `content`：只装文本 + 附件（R13 语义不变——纯文本消息仍以 `string` 存储）
    const parts = normalizeMessageContent(current?.content);
    activeParts = parts;
    activePartsGeneration = gen;
    // `parts`：装**完整有序序列**（含 reasoning / tool / source），L2 新增
    const ordered = normalizeOrderedParts(current);
    activeOrderedParts = ordered;
    let reasoning = current?.reasoning ?? "";
    let toolCalls: AiToolCall[] = [...(current?.toolCalls ?? [])];
    let sources: AiSourceItem[] = [...(current?.sources ?? [])];
    let usage: AiTokenUsage | undefined = current?.usage;

    for await (const chunk of source) {
      // stopped 只对本回合有效：世代不匹配（已被新回合取代）同样终止
      if (stopped && gen === stoppedGeneration) break;
      if (gen !== runGeneration) break;
      if (typeof chunk === "string") {
        appendTextPart(parts, chunk);
        appendTextPart(ordered, chunk);
        scheduleContentFlush();
      } else if (chunk.type === "text") {
        appendTextPart(parts, chunk.content);
        appendTextPart(ordered, chunk.content);
        scheduleContentFlush();
      } else if (chunk.type === "reasoning") {
        reasoning += chunk.content;
        // L2：推理同时进有序序列，与正文交错保留到达顺序；扁平字段仍是它的投影
        appendReasoningPart(ordered, chunk.content);
        updateAssistant({ reasoning });
        flushOrderedParts();
      } else if (chunk.type === "error") {
        throw new Error(chunk.message);
      } else if (chunk.type === "tool_call") {
        const tool: AiToolCall = {
          id: chunk.id,
          name: chunk.name,
          arguments: chunk.arguments as AiToolCall["arguments"],
          // 需要审批时先落 `approval` 态，审批 UI 据此渲染 approve / reject
          status: chunk.requiresApproval ? "approval" : (chunk.status ?? "running"),
          requiresApproval: chunk.requiresApproval,
          approvalReason: chunk.approvalReason,
        };
        toolCalls = upsertToolCall(toolCalls, tool);
        syncToolParts(ordered, toolCalls);
        // 工具分片必须先落地：它是「文本 → 工具 → 文本」顺序的载体，
        // 若等 rAF 再 flush，后续正文会插到工具分片之前
        flushPendingContent();
        updateAssistant({ toolCalls, parts: [...ordered] });
        if (chunk.requiresApproval) {
          flushPendingContent();
          await suspendForApproval(tool);
          // 决议已落到消息上，必须同步本地累积数组：
          // 否则后续分片的 updateAssistant({ toolCalls }) 会用「仍处于 approval 态」
          // 的旧数组把决议结果覆盖回去。
          const latest = activeAssistantId ? findMessage(activeAssistantId) : undefined;
          toolCalls = [...(latest?.toolCalls ?? toolCalls)];
          // ⚠️ 决议用 `applyToolDecision` 生成的是**新对象**，有序序列里存的是旧引用。
          // 不同步的话「审批按钮不消失」——扁平字段已是 success，分片里还是 approval。
          syncToolParts(ordered, toolCalls);
          updateAssistant({ toolCalls, parts: [...ordered] });
        }
      } else if (chunk.type === "tool_result") {
        // 工具输出回填（L1）：与 `tool_call` 合并到同一条 AiToolCall 上。
        // 未命中 id（服务端只发了结果、没发调用）时**丢弃**——凭空造一条没有
        // 工具名/入参的卡片对用户没有信息量，反而像是渲染错误。
        // 这里不能走 `upsertToolCall`：它在未命中时是追加语义。
        toolCalls = applyToolResult(toolCalls, chunk);
        syncToolParts(ordered, toolCalls);
        updateAssistant({ toolCalls, parts: [...ordered] });
      } else if (chunk.type === "step") {
        // 多步 agent 边界（L1）：只记录服务端给出的序号，不自行计数
        updateAssistant({ step: chunk.index });
      } else if (chunk.type === "sources") {
        sources = mergeSources(sources, chunk.items);
        syncSourceParts(ordered, sources);
        updateAssistant({ sources, parts: [...ordered] });
      } else if (chunk.type === "token") {
        usage = chunk.usage;
        updateAssistant({ usage });
      }
    }
  }

  async function send(
    content?: string | AiMessagePart[],
    sendOptions?: { files?: AiFileItem[]; data?: Record<string, unknown> },
  ): Promise<void> {
    const isTextInput = typeof content === "string" || content === undefined;
    const text = (isTextInput ? (content ?? input.value) : "").trim();
    const files = sendOptions?.files;
    const providedParts = Array.isArray(content) && content.length > 0 ? content : null;

    if (isStreaming.value) return;
    if (!text && !providedParts && !files?.length) return;

    const built = providedParts ?? buildMessageContent(text, files);
    const userMessage: AiChatMessage = {
      id: createMessageId(),
      role: "user",
      content: built,
      // 用户消息没有流式阶段，插入即终态
      status: "complete",
      createdAt: Date.now(),
    };
    // files 为派生兼容字段，等价于 content 中的 image / file 分片
    const derivedFiles = getMessageFiles(built);
    if (derivedFiles.length > 0) userMessage.files = derivedFiles;

    messages.value.push(userMessage);
    if (isTextInput && !content) input.value = "";
    await runAssistant([...messages.value], sendOptions?.data);
  }

  // 在当前列表末尾追加 assistant 消息并消费流式请求。
  // 与 send 解耦，供 regenerate / retry / editMessage 复用。
  // `reuseMessageId` 非空时表示**复用既有消息**而不新增消息：
  //   - 缺省 → 原地重跑（retry），清空当前活动版本后重发；
  //   - `runOptions.newVersion` → 追加一个新版本并切过去（R15 regenerate / 编辑重发）。
  async function runAssistant(
    history: AiChatMessage[],
    data?: Record<string, unknown>,
    reuseMessageId?: string,
    runOptions?: { newVersion?: boolean },
  ): Promise<void> {
    const assistantId = reuseMessageId ?? createMessageId();

    if (reuseMessageId) {
      if (runOptions?.newVersion) {
        // R15：不覆盖旧回答，而是在同一条消息上追加版本。
        // 首次追加时 `pushMessageVersion` 会先把当前负载快照成版本 0，
        // 所以「第一次点重新生成」也不会丢掉原来那一版。
        const target = findMessage(reuseMessageId);
        if (target) {
          pushMessageVersion(target, {
            id: createMessageId(),
            content: "",
            status: "pending",
            createdAt: Date.now(),
          });
        }
      } else {
        // 原地重跑：清空上一轮产物，保留 id / role / createdAt
        // ⚠️ `parts` 必须一起清——它是 L2 的有序序列，残留会让新流式内容追加到
        // 上一轮的 reasoning / tool 分片之后，而扁平字段已清空，两者立刻不一致。
        patchMessage(reuseMessageId, {
          content: "",
          parts: undefined,
          status: "pending",
          reasoning: undefined,
          toolCalls: undefined,
          sources: undefined,
          usage: undefined,
          files: undefined,
          error: undefined,
          step: undefined,
        });
      }
      clearInterrupt(reuseMessageId);
    } else {
      messages.value.push({
        id: assistantId,
        role: "assistant",
        content: "",
        status: "pending",
        createdAt: Date.now(),
      });
    }

    activeAssistantId = assistantId;
    stopped = false;
    stoppedGeneration = ++runGeneration;
    const runGen = runGeneration;
    error.value = null;
    isStreaming.value = true;
    // R14：新回合开始，清掉上一回合遗留的挂起点与决议
    pendingDecision = null;
    decisions = [];
    patchMessage(assistantId, { status: "streaming" });

    const abort = new AbortController();
    controller = abort;

    const patchActive = updateAssistant;
    const setError = (message: string) => {
      error.value = message;
      // 已落终态（典型是 stop() 置的 aborted）不再改判为 error：
      // 上游请求可能在 abort 之后才回调 setError，此时「已中止」优先于「失败」。
      const current = findMessage(assistantId);
      if (current && isAiChatMessageTerminal(current.status ?? "pending")) return;
      patchMessage(assistantId, { status: "error", error: message });
    };

    // 续跑用：缺省复用 request（无状态后端重新读 messages 即可继续）
    const resume = options.resume ?? request;

    try {
      const result = request({
        messages: history,
        signal: abort.signal,
        data,
        updateAssistant: patchActive,
        setError,
      });
      const iterable = await result;
      if (iterable) await consumeStream(iterable, runGen);

      // R14 审批续跑：每产生一个决议就续跑一段，直到本回合不再有待审批项。
      // 用 while 而非单次，是为了支持「一段流里连续两次需要审批」。
      while (runGen === runGeneration && !stopped && decisions.length > 0) {
        const decision = decisions.shift()!;
        const next = await resume({
          messages: [...messages.value],
          signal: abort.signal,
          decision,
          data,
          updateAssistant: patchActive,
          setError,
        });
        if (next) await consumeStream(next, runGen);
      }

      // 本回合已被新回合取代（stop 后立即重发）：旧流不得落任何终态或收尾状态，
      // 否则会把新流的 isStreaming / activeParts 一并清掉
      if (runGen !== runGeneration) return;

      // 正常消费结束（含 stop() 提前 break）：先把未刷帧的正文落地再落终态
      flushPendingContent();
      settleAssistant(assistantId, stopped ? "aborted" : "complete");
    } catch (err) {
      if (runGen !== runGeneration) return;
      if (abort.signal.aborted) {
        flushPendingContent();
        settleAssistant(assistantId, "aborted");
      } else {
        // 真实错误同样先落已到达的正文（「原地落 error、不丢内容」）
        flushPendingContent();
        const message = err instanceof Error ? err.message : String(err);
        setError(message);
      }
    } finally {
      // 世代已过期的旧流只做"与 controller 解绑"这一件无副作用的事：
      // isStreaming / activeParts / pendingDecision 全属新回合，不得触碰
      if (runGen !== runGeneration) {
        if (controller === abort) controller = null;
        return;
      }
      isStreaming.value = false;
      if (controller === abort) controller = null;
      activeParts = null;
      activePartsGeneration = -1;
      pendingDecision = null;
      // ⚠️ 必须在清空 `decisions` **之前**把「被丢弃的决议」交出去 ——
      // 这是有状态后端唯一能得知「这些决议不会来了」的时机（见 `onAbort` 的文档）。
      //
      // `stopped` 这个条件在当前实现里是**冗余的**（已证伪：去掉它 31 个用例全绿）：
      // 正常完成的回合里 `decisions` 已被 `while` 循环的 `shift()` 掏空，数组本就是空的。
      // 保留它是防御性的 —— 若将来 `decisions` 引入了别的入队路径（例如服务端主动
      // 推送的预授权决议），这条守卫能避免把「已送达」误报成「被丢弃」。
      const droppedDecisions = stopped ? [...decisions] : [];
      decisions = [];
      if (droppedDecisions.length > 0 && options.onAbort) {
        try {
          options.onAbort({ messageId: assistantId, decisions: droppedDecisions });
        } catch {
          // 通知失败不能影响终态（消息已经落了 aborted，状态是正确的）
        }
      }
    }
  }

  function stop() {
    stopped = true;
    // 记录被停的世代：仅本回合的守卫（updateAssistant / consumeStream break）生效；
    // 若用户 stop 后立即重发，新回合 ++runGeneration 后这些守卫对旧流自动闭合
    stoppedGeneration = runGeneration;
    controller?.abort();
    isStreaming.value = false;
    controller = null;
    // 已收到但还在帧回调里的正文先同步落地（若在挂起/错误分支之外）
    // —— 这里无法拿到 consumeStream 的 parts 闭包，交给 runAssistant 的
    //    收尾 flush；stop 本身只提前置位，避免此处与收尾重复应用。
    // 立即落 aborted（不等 runAssistant 的收尾），已收到的部分内容保留
    if (activeAssistantId) settleAssistant(activeAssistantId, "aborted");
    // R14：若正挂起等待审批，按「拒绝」收尾，否则 run-loop 会永久停在 await 上
    const pending = pendingDecision;
    if (pending) {
      pendingDecision = null;
      pending.resolve({ toolCallId: pending.toolCallId, approved: false, reason: "aborted" });
    }
  }

  /** 定位待审批项：`toolCallId` 省略时取当前唯一挂起点 */
  function resolvePending(toolCallId?: string): { toolCallId: string } | null {
    const pending = pendingDecision;
    if (!pending) return null;
    if (toolCallId && toolCallId !== pending.toolCallId) return null;
    return { toolCallId: pending.toolCallId };
  }

  function approve(toolCallId?: string, result?: unknown) {
    const pending = resolvePending(toolCallId);
    if (!pending) return;
    pendingDecision?.resolve({ toolCallId: pending.toolCallId, approved: true, result });
  }

  function reject(toolCallId?: string, reason?: string) {
    const pending = resolvePending(toolCallId);
    if (!pending) return;
    pendingDecision?.resolve({ toolCallId: pending.toolCallId, approved: false, reason });
  }

  /** 定位目标 assistant 消息下标：指定 id，或最后一条 assistant */
  function resolveAssistantIndex(all: AiChatMessage[], messageId?: string): number {
    if (messageId) {
      const idx = all.findIndex((m) => m.id === messageId);
      return idx !== -1 && all[idx]?.role === "assistant" ? idx : -1;
    }
    for (let i = all.length - 1; i >= 0; i--) {
      if (all[i]?.role === "assistant") return i;
    }
    return -1;
  }

  /** 从 fromIndex 向前找最近一条 user 消息 */
  function findPrecedingUserIndex(all: AiChatMessage[], fromIndex: number): number {
    let index = fromIndex;
    while (index >= 0) {
      if (all[index]?.role === "user") return index;
      index--;
    }
    return -1;
  }

  /** 从 fromIndex 之后找最近一条 assistant 消息（回答槽位） */
  function findAssistantAfter(all: AiChatMessage[], fromIndex: number): number {
    for (let i = fromIndex + 1; i < all.length; i++) {
      if (all[i]?.role === "assistant") return i;
    }
    return -1;
  }

  /**
   * 重新生成（R15 语义变更：**追加版本**而非删除重发）。
   *
   * 旧实现在 `regenerate` 时把回答整条裁掉再新建，于是「上一版说了什么」永久丢失。
   * 现在改成在同一槽位上追加版本：
   *
   * - 回答槽位已存在 → 复用该消息 id，`pushMessageVersion` 追加版本并切过去；
   * - 不存在（提问后没拿到回答就被中止）→ 新建一条 assistant 消息。
   *
   * 无论如何，编辑点之后的残留消息都会被丢弃——单层分支，不做无限深度。
   */
  function regenerate(messageId?: string) {
    if (isStreaming.value) return;
    const all = messages.value;
    if (all.length === 0) return;

    const anchorIndex = messageId ? all.findIndex((m) => m.id === messageId) : all.length - 1;
    if (anchorIndex === -1) return;

    const userIndex = findPrecedingUserIndex(all, anchorIndex);
    if (userIndex < 0) return;

    const assistantIndex = findAssistantAfter(all, userIndex);
    const reuseId = assistantIndex >= 0 ? all[assistantIndex]?.id : undefined;

    // 保留到「该回答」为止（原地追加版本）或「该提问」为止（新建回答）
    messages.value = all.slice(0, assistantIndex >= 0 ? assistantIndex + 1 : userIndex + 1);
    activeAssistantId = null;
    // history 取到 user 消息为止：让后端从这一问重新生成，而不是被上一版回答带偏。
    // 附件已随保留的 user 消息带入 history，无需重复传递。
    void runAssistant(all.slice(0, userIndex + 1), undefined, reuseId, { newVersion: true });
  }

  function retry(messageId?: string) {
    if (isStreaming.value) return;
    const all = messages.value;
    if (all.length === 0) return;

    const targetIndex = resolveAssistantIndex(all, messageId);
    if (targetIndex < 0) return;

    const userIndex = findPrecedingUserIndex(all, targetIndex - 1);
    if (userIndex < 0) return;

    const targetId = all[targetIndex]?.id;
    if (!targetId) return;

    // history 取到 user 消息为止（不含 assistant 自身），与 send 的 history 形态一致
    const history = all.slice(0, targetIndex);
    // 丢弃该 assistant 之后的残留消息（失败重试时通常为空）
    messages.value = all.slice(0, targetIndex + 1);
    activeAssistantId = null;
    void runAssistant(history, undefined, targetId);
  }

  /**
   * 切换显示版本（R15）。
   *
   * ⚠️ 流式中直接忽略：`patchMessage` 会把后续增量镜像进 `versions[activeVersion]`，
   * 若允许在流式期间切走，增量就会写进刚切过去的旧版本，把那一版的内容污染掉。
   */
  function switchVersion(messageId: string, index: number): boolean {
    if (isStreaming.value) return false;
    const message = findMessage(messageId);
    if (!message) return false;
    return setActiveMessageVersion(message, index);
  }

  /**
   * 编辑用户消息并重跑（R15 单层分支树）。
   *
   * 同一槽位追加一个 user 版本并切过去，紧随其后的 assistant 消息追加一个回答版本
   * 而不是新建消息——这样「改一句再问一次」不会把原来的问答对挤走。
   * 编辑点之后的残留消息被丢弃（单层，不做无限深度）。
   * 附件沿用原消息，编辑只改文本。
   */
  function editMessage(messageId: string, content: string) {
    if (isStreaming.value) return;
    const all = messages.value;
    const userIndex = all.findIndex((m) => m.id === messageId);
    if (userIndex < 0) return;
    const target = all[userIndex];
    if (!target || target.role !== "user") return;

    const text = content.trim();
    if (!text) return;

    pushMessageVersion(target, {
      id: createMessageId(),
      content: replaceMessageText(target.content, text),
      status: "complete",
      createdAt: Date.now(),
    });

    const assistantIndex = findAssistantAfter(all, userIndex);
    const reuseId = assistantIndex >= 0 ? all[assistantIndex]?.id : undefined;

    messages.value = all.slice(0, assistantIndex >= 0 ? assistantIndex + 1 : userIndex + 1);
    activeAssistantId = null;
    void runAssistant(all.slice(0, userIndex + 1), undefined, reuseId, { newVersion: true });
  }

  function clearConversation() {
    stop();
    messages.value = [];
  }

  function removeMessage(messageId: string) {
    messages.value = messages.value.filter((m) => m.id !== messageId);
  }

  function setMessages(next: AiChatMessage[]) {
    stop();
    messages.value = [...next];
  }

  function pushMessage(message: AiChatMessage) {
    messages.value.push(message);
  }

  return {
    messages,
    input,
    isStreaming,
    error,
    lastMessage,
    pendingInterrupt,
    send,
    stop,
    approve,
    reject,
    regenerate,
    retry,
    switchVersion,
    editMessage,
    clearConversation,
    removeMessage,
    setMessages,
    pushMessage,
  };
}
