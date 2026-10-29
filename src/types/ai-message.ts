/**
 * AI 对话消息类型（R13）
 *
 * 过去 `AiChatMessage` 只有 `content: string`，多模态（图片 / 文件）只能靠一个
 * `files` 旁路字段承载——而该字段**全库没有任何组件读取**（只写不读，与 R11-3 的
 * `ThoughtNode.icon` 同类）。R13 把内容收敛为「纯文本 或 分片数组」单一来源：
 *
 * - 文本消息仍以 **`string`** 形态存储（老消费方读 `msg.content` 不受影响）；
 * - 一旦带上图片 / 文件，`content` 变为 `AiMessagePart[]`，读取侧统一走
 *   `getMessageText()` / `getMessageImageParts()` / `getMessageFileParts()` 投影。
 *
 * 同时补上消息生命周期状态 `AiChatMessageStatus`：此前只有 `error?: string` +
 * 全局 `isStreaming`，导致**被 stop() 中断的消息与正常完成的消息在数据上无法区分**。
 *
 * ⚠️ 破坏性变更：`content` 的类型由 `string` 变为 `AiChatMessageContent`。
 * 业务若直接按字符串使用（`msg.content.length` 等），需改用 `getMessageText(msg.content)`。
 */

import type { AiNodeStatus } from "./ai-status";
// 仅供文末编译期守卫使用（`import type` 完全擦除，无运行时循环依赖）
import type { ToolCallStatus } from "../components/base/tool-call/types";

/* ────────────────────────────────────────────────────────────────────────────
 * 消息生命周期状态
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * AI 消息生命周期状态
 *
 * - `pending`   已乐观插入、请求尚未开始
 * - `streaming` 流式接收中
 * - `complete`  正常完成
 * - `error`     失败（内容原地保留，可 `retry` 原地重跑）
 * - `aborted`   被用户主动中止（已收到的部分内容保留）
 *
 * 与 `AiNodeStatus`（节点执行态）**刻意分开**：`aborted` / `streaming` 在节点侧
 * 没有对应语义，强行并入会稀释两者；需要统一判态时用 `toAiNodeStatus()` 跨映射。
 */
export type AiChatMessageStatus = "pending" | "streaming" | "complete" | "error" | "aborted";

/** 全部状态取值（供运行时遍历 / 测试穷举） */
export const AI_CHAT_MESSAGE_STATUSES = [
  "pending",
  "streaming",
  "complete",
  "error",
  "aborted",
] as const satisfies readonly AiChatMessageStatus[];

/** 终态：不再变化的状态 */
export const AI_CHAT_MESSAGE_TERMINAL_STATUSES = [
  "complete",
  "error",
  "aborted",
] as const satisfies readonly AiChatMessageStatus[];

/**
 * 状态归类判定
 * - `idle`     尚未开始（pending）
 * - `active`   进行中（streaming）
 * - `terminal` 终态（complete / error / aborted）
 */
export type AiChatMessageStatusKind = "idle" | "active" | "terminal";

export function getAiChatMessageStatusKind(status: AiChatMessageStatus): AiChatMessageStatusKind {
  if (status === "pending") return "idle";
  if (status === "streaming") return "active";
  return "terminal";
}

/** 是否终态 */
export function isAiChatMessageTerminal(status: AiChatMessageStatus): boolean {
  return getAiChatMessageStatusKind(status) === "terminal";
}

/**
 * 消息状态 → 节点状态跨映射表。
 * `aborted` 在节点侧无对应语义（用户主动中止既非成功也非失败），映射为 `null`。
 */
export interface AiChatMessageStatusToNodeStatus {
  pending: "pending";
  streaming: "running";
  complete: "success";
  error: "error";
  aborted: null;
}

/**
 * 跨映射到 `AiNodeStatus`，便于业务用同一套映射渲染消息态与节点态。
 * `aborted` 返回 `null`（节点侧无对应语义）。
 */
export function toAiNodeStatus(status: AiChatMessageStatus): AiNodeStatus | null {
  const map: AiChatMessageStatusToNodeStatus = {
    pending: "pending",
    streaming: "running",
    complete: "success",
    error: "error",
    aborted: null,
  };
  return map[status];
}

/* ────────────────────────────────────────────────────────────────────────────
 * 内容分片（多模态 parts）
 * ──────────────────────────────────────────────────────────────────────────── */

/** 文本分片 */
export interface AiTextPart {
  type: "text";
  text: string;
}

/** 图片分片 */
export interface AiImagePart {
  type: "image";
  /** 图片地址（objectURL / dataURL / http(s)） */
  url: string;
  /** 无障碍替代文本，缺省回退到 `name` */
  alt?: string;
  /** 文件名 */
  name?: string;
  mimeType?: string;
  width?: number;
  height?: number;
  /**
   * 该分片从持久化存储恢复后，原 `url` 已不可用（R16）。
   *
   * `blob:` objectURL 绑定创建它的 document，刷新即失效；`data:` 体积过大不入库。
   * 渲染侧见到 `true` 应显示「附件已失效，请重新上传」占位，**不要**直接拿 `url` 当图片源。
   */
  expired?: boolean;
}

/** 文件分片 */
export interface AiFilePart {
  type: "file";
  name: string;
  url?: string;
  size?: number;
  mimeType?: string;
  /** 同 `AiImagePart.expired`（R16） */
  expired?: boolean;
}

/**
 * 推理过程分片（L2）。
 *
 * 此前推理是消息上的扁平字段 `reasoning?: string`，与正文 `content` 之间
 * **没有顺序关系**——「先想、再答、再想」会被压成「一整段推理 + 一整段正文」。
 * 成为分片后，交错顺序由数组位置承载。
 */
export interface AiReasoningPart {
  type: "reasoning";
  text: string;
}

/**
 * 工具调用分片（L2）。
 *
 * 引用**同一条** `AiToolCall` 对象（与消息上的 `toolCalls` 数组共享引用），
 * 因此工具状态的更新（`running → success`）无需两处同步。
 */
export interface AiToolPart {
  type: "tool";
  call: AiToolCall;
}

/** 引用来源分片（L2）——让「来源出现在回答的哪个位置」变得可表达 */
export interface AiSourcePart {
  type: "source";
  source: AiSourceItem;
}

/**
 * 消息内容分片。
 *
 * 三类是 R13 的原始成员（多模态附件），后三类是 L2 新增的**顺序化**成员：
 * 有了它们，「文本 → 工具 → 文本」「推理 → 正文 → 推理」才能按到达顺序渲染，
 * 而不是被压成几个固定位置的区块。
 *
 * ⚠️ 新增成员必须同步三处：
 * ① `AiChatVersion` 的对应扁平字段（`AI_CHAT_VERSION_PAYLOAD_KEYS` 守卫）；
 * ② `getMessage*Parts` 投影函数；
 * ③ `chat-message.vue` 的有序渲染分支。
 * 漏掉 ② 的后果是「数据在但渲染不出」，漏掉 ③ 的后果是「分片被静默跳过」。
 */
export type AiMessagePart =
  | AiTextPart
  | AiImagePart
  | AiFilePart
  | AiReasoningPart
  | AiToolPart
  | AiSourcePart;

/**
 * 消息内容：纯文本（老用法，文本消息始终以此形态存储）或分片数组。
 */
export type AiChatMessageContent = string | AiMessagePart[];

/** 附件文件（`AiFileItem`，`toAiFileItem` 的产物） */
export interface AiFileItem {
  name: string;
  size?: number;
  type?: string;
  url?: string;
  /** 同 `AiImagePart.expired`（R16）：持久化恢复后原 `url` 已不可用 */
  expired?: boolean;
}

/** 浏览器 File → AiFileItem（url 需调用方按上传结果补填） */
export function toAiFileItem(file: File): AiFileItem {
  return { name: file.name, size: file.size, type: file.type };
}

export function toAiFileItems(files: readonly File[]): AiFileItem[] {
  return files.map(toAiFileItem);
}

/* ────────────────────────────────────────────────────────────────────────────
 * 内容投影与归一化
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * 归一化为分片数组（运行时对 `string` 入参的兼容入口）。
 * 空字符串归一为 `[]`。
 */
export function normalizeMessageContent(
  content: AiChatMessageContent | null | undefined,
): AiMessagePart[] {
  if (content === null || content === undefined) return [];
  if (typeof content === "string") {
    return content.length > 0 ? [{ type: "text", text: content }] : [];
  }
  return [...content];
}

/**
 * 投影出纯文本（所有 text 分片按序拼接）。
 * 这是读取侧的统一入口——老代码里的 `msg.content` 应改为 `getMessageText(msg.content)`。
 */
export function getMessageText(content: AiChatMessageContent | null | undefined): string {
  if (typeof content === "string") return content;
  if (!content) return "";
  let text = "";
  for (const part of content) {
    if (part.type === "text") text += part.text;
  }
  return text;
}

/** 投影出图片分片 */
export function getMessageImageParts(
  content: AiChatMessageContent | null | undefined,
): AiImagePart[] {
  if (!content || typeof content === "string") return [];
  return content.filter((part): part is AiImagePart => part.type === "image");
}

/** 投影出文件分片 */
export function getMessageFileParts(
  content: AiChatMessageContent | null | undefined,
): AiFilePart[] {
  if (!content || typeof content === "string") return [];
  return content.filter((part): part is AiFilePart => part.type === "file");
}

/* ────────────────────────────────────────────────────────────────────────────
 * L2：顺序化分片的投影
 *
 * 这三个函数是「分片 ↔ 扁平字段」的**唯一换算入口**。共存期里两套表示必须
 * 逐字段相等，等价性由 `tests/chat-message-parts-sync.test.ts` 断言。
 * ──────────────────────────────────────────────────────────────────────────── */

/** 投影出推理分片（按序） */
export function getMessageReasoningParts(
  content: AiChatMessageContent | null | undefined,
): AiReasoningPart[] {
  if (!content || typeof content === "string") return [];
  return content.filter((part): part is AiReasoningPart => part.type === "reasoning");
}

/** 投影出工具调用分片（按序） */
export function getMessageToolParts(
  content: AiChatMessageContent | null | undefined,
): AiToolPart[] {
  if (!content || typeof content === "string") return [];
  return content.filter((part): part is AiToolPart => part.type === "tool");
}

/** 投影出来源分片（按序） */
export function getMessageSourceParts(
  content: AiChatMessageContent | null | undefined,
): AiSourcePart[] {
  if (!content || typeof content === "string") return [];
  return content.filter((part): part is AiSourcePart => part.type === "source");
}

/**
 * 从分片投影出**推理全文**（所有 reasoning 分片按序拼接）。
 *
 * 与扁平字段 `message.reasoning` 等价——这是共存期的换算函数，
 * 供 `YdReasoning` 这类只吃整段文本的组件使用。
 */
export function getMessageReasoningText(content: AiChatMessageContent | null | undefined): string {
  if (!content || typeof content === "string") return "";
  let text = "";
  for (const part of content) {
    if (part.type === "reasoning") text += part.text;
  }
  return text;
}

/**
 * 从分片投影出工具调用列表。
 *
 * ⚠️ 与 `message.toolCalls` 等价的前提是**引用共享**：`AiToolPart.call` 存的是
 * 同一个 `AiToolCall` 对象，不是副本。用副本会让「工具状态更新后分片里还是旧值」。
 */
export function getMessageToolCalls(
  content: AiChatMessageContent | null | undefined,
): AiToolCall[] {
  if (!content || typeof content === "string") return [];
  const out: AiToolCall[] = [];
  for (const part of content) {
    if (part.type === "tool") out.push(part.call);
  }
  return out;
}

/** 从分片投影出来源列表（与 `message.sources` 等价） */
export function getMessageSources(
  content: AiChatMessageContent | null | undefined,
): AiSourceItem[] {
  if (!content || typeof content === "string") return [];
  const out: AiSourceItem[] = [];
  for (const part of content) {
    if (part.type === "source") out.push(part.source);
  }
  return out;
}

/**
 * 是否含有「顺序化」分片（reasoning / tool / source）。
 *
 * 用于判定该走有序渲染还是固定顺序渲染：只有文本 + 附件的消息维持既有
 * DOM 结构（不破坏快照与既有 CSS），含顺序化分片的消息才逐分片渲染。
 */
export function hasOrderedParts(message: Pick<AiChatMessage, "parts"> | null | undefined): boolean {
  const parts = message?.parts;
  if (!parts || parts.length === 0) return false;
  return parts.some(
    (part) => part.type === "reasoning" || part.type === "tool" || part.type === "source",
  );
}

/**
 * 组装消息内容。
 *
 * 设计要点：**没有附件时返回纯 `string`**——文本消息因此保持老形态，
 * 老消费方读 `msg.content` 依旧拿到字符串，把破坏面收窄到「真的用了多模态」的场景。
 * 附件按 `type` 前缀归入图片分片，其余归入文件分片。
 */
export function buildMessageContent(
  text: string,
  files?: readonly AiFileItem[],
): AiChatMessageContent {
  const parts: AiMessagePart[] = [];
  if (text) parts.push({ type: "text", text });
  for (const file of files ?? []) {
    if (file.type?.startsWith("image/")) {
      parts.push({
        type: "image",
        url: file.url ?? "",
        alt: file.name,
        name: file.name,
        mimeType: file.type,
      });
    } else {
      parts.push({
        type: "file",
        name: file.name,
        url: file.url,
        size: file.size,
        mimeType: file.type,
      });
    }
  }
  if (parts.length === 0) return "";
  const only = parts[0];
  if (parts.length === 1 && only && only.type === "text") return only.text;
  return parts;
}

/**
 * 替换消息内容里的文本，**保留图片 / 文件分片**（R15 编辑重发用）。
 *
 * 编辑只改文本：若把整个 `content` 换成新字符串，用户原本挂的附件会凭空消失。
 * 纯文本消息仍返回 `string`，维持老形态。
 */
export function replaceMessageText(
  content: AiChatMessageContent | null | undefined,
  text: string,
): AiChatMessageContent {
  if (!content || typeof content === "string") return text;
  const others = content.filter((part) => part.type !== "text");
  if (others.length === 0) return text;
  const parts: AiMessagePart[] = [];
  if (text) parts.push({ type: "text", text });
  parts.push(...others);
  return parts;
}

/** 从消息内容投影出附件列表（`files` 兼容字段的派生来源） */
export function getMessageFiles(content: AiChatMessageContent | null | undefined): AiFileItem[] {
  if (!content || typeof content === "string") return [];
  const files: AiFileItem[] = [];
  for (const part of content) {
    if (part.type === "image") {
      files.push({ name: part.name ?? part.alt ?? "", type: part.mimeType, url: part.url });
    } else if (part.type === "file") {
      files.push({ name: part.name, size: part.size, type: part.mimeType, url: part.url });
    }
  }
  return files;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 消息
 * ──────────────────────────────────────────────────────────────────────────── */

/** AI 对话消息角色 */
export type AiChatRole = "user" | "assistant" | "system" | "tool";

/**
 * 工具调用状态（R14）
 * 窄化自统一 `AiNodeStatus`——工具调用不使用 `warning`。
 */
export type AiToolCallStatus = Extract<
  AiNodeStatus,
  "pending" | "running" | "success" | "error" | "approval"
>;

/** 工具调用 */
export interface AiToolCall {
  id?: string;
  name: string;
  arguments?: Record<string, unknown> | string;
  output?: unknown;
  /** 错误信息（拒绝审批或执行失败时） */
  error?: string;
  status?: AiToolCallStatus;
  /**
   * 是否需要用户审批后才能执行（R14）。
   * 为 `true` 时 `useChat` 会挂起当前回合，等待 `approve()` / `reject()`。
   */
  requiresApproval?: boolean;
  /** 需要审批的原因（展示给用户，如「将删除 3 个文件」） */
  approvalReason?: string;
}

/**
 * 消息上的待审批挂起点（R14）。
 *
 * `useChat` 遇到 `requiresApproval` 的工具调用时写入该字段并**挂起回合**；
 * 用户决议后清除。一条消息同一时刻最多只有一个待审批项。
 */
export interface AiMessageInterrupt {
  /** 触发审批的工具调用 id——`approve(id)` / `reject(id, reason)` 的入参 */
  toolCallId: string;
  /** 工具名（便于消费方在未渲染 toolCalls 时也能展示） */
  toolName: string;
  /** 工具入参（展示给用户判断） */
  arguments?: Record<string, unknown> | string;
  /** 为什么需要审批 */
  approvalReason?: string;
}

/**
 * 审批决议（R14）。
 * `approved` 为 `true` 时用 `result` 作为工具输出；否则用 `reason` 说明拒绝原因。
 */
export interface AiToolDecision {
  /** 触发审批的工具调用 id */
  toolCallId: string;
  /** 是否通过 */
  approved: boolean;
  /** 通过时的工具执行结果 */
  result?: unknown;
  /** 拒绝原因 */
  reason?: string;
}

/**
 * 把审批决议落到工具调用列表上（纯函数，便于测试）。
 *
 * - 通过 → `status: "success"`，`output` 取 `decision.result`
 * - 拒绝 → `status: "error"`，`error` 取 `decision.reason`（缺省回落到 `approvalReason`）
 *
 * 两种情况都会清掉 `requiresApproval`（决议已作出，不再需要审批）。
 * 未命中 `toolCallId` 时原样返回入参数组（引用不变）。
 */
export function applyToolDecision(
  toolCalls: readonly AiToolCall[],
  decision: AiToolDecision,
): AiToolCall[] {
  let hit = false;
  const next = toolCalls.map((tool): AiToolCall => {
    if (tool.id !== decision.toolCallId) return tool;
    hit = true;
    const resolved: AiToolCall = { ...tool };
    // 决议已作出，不再需要审批
    delete resolved.requiresApproval;
    if (decision.approved) {
      resolved.status = "success";
      resolved.output = decision.result;
    } else {
      resolved.status = "error";
      resolved.error = decision.reason ?? tool.approvalReason ?? "Rejected by user";
    }
    return resolved;
  });
  return hit ? next : (toolCalls as AiToolCall[]);
}

/** 取消息上当前待审批的工具调用（无则 `null`） */
export function getPendingApprovalToolCall(
  message: Pick<AiChatMessage, "interrupt" | "toolCalls">,
): AiToolCall | null {
  const id = message.interrupt?.toolCallId;
  if (!id) return null;
  return message.toolCalls?.find((tool) => tool.id === id) ?? null;
}

/** 引用来源 */
export interface AiSourceItem {
  title: string;
  url?: string;
  snippet?: string;
}

/** 消耗的 token 统计 */
export interface AiTokenUsage {
  input?: number;
  output?: number;
  total?: number;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 多版本回答（R15）
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * 版本负载的字段清单——**唯一真相源**。
 *
 * 之所以要有这个数组，是因为「版本负载」与「消息顶层镜像字段」是两套结构，
 * 中间靠 `versionToMessagePatch()` 手工搬运。搬运最容易漏字段：往 `AiChatVersion`
 * 加一个字段却忘了同步镜像，症状是「切回旧版本后新字段还挂在消息上」——运行时完全静默。
 * 文末的编译期守卫把数组、`AiChatVersion`、`AiChatMessage` 三者钉在一起，漏一处就报错。
 */
export const AI_CHAT_VERSION_PAYLOAD_KEYS = [
  "content",
  "parts",
  "status",
  "reasoning",
  "toolCalls",
  "sources",
  "usage",
  "files",
  "error",
  "createdAt",
  "step",
] as const;

/**
 * 一条消息的**一个版本**（R15）。
 *
 * 同一槽位可以有多份回答：`regenerate` 追加 assistant 版本，编辑用户消息重发
 * 追加 user 版本。版本只承载「会随重新生成而变化的负载」，**不含** `id` / `role` /
 * `versions` 自身，因此不存在递归，可以直接 JSON 序列化（R16 持久化要用）。
 *
 * ⚠️ 版本**不是**一条独立可渲染的消息。消费方请始终读消息顶层字段
 * （`content` / `status` / …）——它们恒等于 `versions[activeVersion]` 的镜像。
 * 只有渲染 `< 2/3 >` 切换器时才需要读 `versions.length` 与 `activeVersion`。
 *
 * ⚠️ `interrupt`（R14 待审批挂起点）**刻意不属于版本**：它绑定「当前正在跑的
 * 这一回合」，是运行时状态，切到历史版本后没有任何意义。
 */
export interface AiChatVersion {
  /** 版本 id（与宿主消息 id 不同，供 key / 埋点使用） */
  id: string;
  /** 该版本的正文 */
  content: AiChatMessageContent;
  /** 该版本的有序分片序列（L2；含 reasoning / tool / source） */
  parts?: AiMessagePart[];
  /** 该版本的生命周期状态 */
  status?: AiChatMessageStatus;
  /** 该版本的深度思考内容 */
  reasoning?: string;
  /** 该版本的工具调用列表 */
  toolCalls?: AiToolCall[];
  /** 该版本的引用来源 */
  sources?: AiSourceItem[];
  /** 该版本的 token 统计 */
  usage?: AiTokenUsage;
  /** 该版本的附件（派生字段，等价于 `content` 的 image / file 分片） */
  files?: AiFileItem[];
  /** 该版本的错误信息 */
  error?: string;
  /** 该版本的创建时间戳 */
  createdAt?: number;
  /** 该版本最后一个已到达的 agent 步骤序号（L1，`step` 分块的产物） */
  step?: number;
}

/**
 * `versionToMessagePatch()` 的返回类型。
 *
 * 刻意写成由 `AI_CHAT_VERSION_PAYLOAD_KEYS` 映射出的**精确**形状，而不是
 * `Partial<AiChatMessage>`：这样漏写任何一个字段都会在字面量处报 TS2741，
 * 而不是悄悄退化成「可选所以可以不写」。
 */
export type AiChatVersionPatch = {
  [K in (typeof AI_CHAT_VERSION_PAYLOAD_KEYS)[number]]: AiChatVersion[K];
};

/** 生成 AI 消息 / 版本 id（优先 `crypto.randomUUID`） */
export function createAiChatId(prefix = "msg"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * AI 对话消息。
 * 通过 `content`（文本或分片）+ 可选的 reasoning / toolCalls / sources / usage
 * 即可承载「思考过程 + 工具调用 + 正文(含多模态) + 引用 + 成本」组合型消息。
 */
export interface AiChatMessage {
  id: string;
  role: AiChatRole;
  /**
   * 消息内容。文本消息为 `string`；带图片 / 文件附件时为 `AiMessagePart[]`。
   * 读取请用 `getMessageText()` / `getMessageImageParts()` / `getMessageFileParts()`。
   */
  content: AiChatMessageContent;
  /**
   * 有序分片序列（L2）。
   *
   * 与 `content` 的区别是**职责**：`content` 只装文本 + 附件（保持 R13 语义——
   * 纯文本消息仍是 `string`），`parts` 装**完整到达序列**（含 reasoning / tool /
   * source），因此能表达「文本 → 工具 → 文本」与「推理 → 正文 → 推理」。
   *
   * - `useChat` 流式产出时**一定**同时维护两者；`parts` 是 `content` 的超集
   *   （`content` 的 text/image/file 分片恒等于 `parts` 中同类型的按序投影）。
   * - 手工构造 / 老数据可以只给 `content`：渲染侧会回退到固定顺序，
   *   行为与 L2 之前完全一致。
   * - 读取投影请用 `getMessageText()` / `getMessageToolCalls()` 等，
   *   不要直接遍历（`parts` 可能不存在）。
   */
  parts?: AiMessagePart[];
  /**
   * 生命周期状态。`useChat` 产出的消息**一定**带此字段；
   * 手工构造时可省略，`getMessageStatus()` 会按 `error` 推导缺省值。
   */
  status?: AiChatMessageStatus;
  /** 深度思考内容 */
  reasoning?: string;
  /** 工具调用列表 */
  toolCalls?: AiToolCall[];
  /**
   * 待审批挂起点（R14）。非空表示当前回合**正等待用户决议**：
   * `status` 仍为 `streaming`（回合未结束），但流已被挂起。
   * 消费方渲染审批 UI 后调用 `approve()` / `reject()` 即可续跑。
   */
  interrupt?: AiMessageInterrupt;
  /** 引用来源 */
  sources?: AiSourceItem[];
  /** 消耗 token 统计 */
  usage?: AiTokenUsage;
  /**
   * 附件列表。**派生字段**：等价于 `content` 中的 image / file 分片，
   * 由 `useChat` 写入以兼容旧消费方；新代码请直接读 `content` 分片。
   *
   * @deprecated 读 `content` 分片（`getMessageFiles(content)` 是同一份投影）。
   *   本字段仍由 `useChat` 维护，但**没有任何内置组件读它**——保留只为不破坏
   *   已经直接读 `msg.files` 的外部消费方。库内新增代码不要再引用。
   *   与 `content` 的同步由 `tests/chat-message-parts-sync.test.ts` 守卫。
   */
  files?: AiFileItem[];
  /** 错误信息（`status === "error"` 时同时存在） */
  error?: string;
  /** 创建时间戳 */
  createdAt?: number;
  /**
   * 最后一个已到达的 agent 步骤序号（L1）。
   *
   * 由 `step` 流式分块写入（`index` 由服务端给出，`useChat` 不自行计数）。
   * 单步对话（绝大多数场景）下恒为 `undefined`，消费方无需关心。
   */
  step?: number;
  /**
   * 多版本回答（R15）。长度 > 1 时消费方可渲染 `< 2/3 >` 切换器。
   *
   * ⚠️ 顶层字段恒为 `versions[activeVersion ?? 0]` 的**镜像**，读顶层即可；
   * 直接改 `versions` 会破坏镜像，请走 `setActiveMessageVersion()`。
   */
  versions?: AiChatVersion[];
  /** 当前活动版本下标（`versions` 非空时有效；缺省视为 0，越界会被夹取） */
  activeVersion?: number;
}

/**
 * 读取消息状态，缺省时按 `error` 推导：
 * 有 `error` → `error`，否则 → `complete`。
 */
export function getMessageStatus(
  message: Pick<AiChatMessage, "status" | "error">,
): AiChatMessageStatus {
  if (message.status) return message.status;
  return message.error ? "error" : "complete";
}

/* ────────────────────────────────────────────────────────────────────────────
 * 多版本回答（R15）：读取与切换
 * ──────────────────────────────────────────────────────────────────────────── */

/** 版本总数（无 `versions` / 空数组时视为 1——消息自身就算一个版本） */
export function getMessageVersionCount(message: Pick<AiChatMessage, "versions">): number {
  const count = message.versions?.length ?? 0;
  // 空数组按「没有版本」处理：否则 UI 的 `count > 1` 判据会渲染出 `0/0` 这种计数
  return count > 0 ? count : 1;
}

/** 活动版本下标（`versions` 为空时返回 0；越界 / `NaN` 夹取到合法范围） */
export function getActiveVersionIndex(
  message: Pick<AiChatMessage, "versions" | "activeVersion">,
): number {
  const count = message.versions?.length ?? 0;
  if (count === 0) return 0;
  const index = message.activeVersion ?? 0;
  if (!Number.isFinite(index)) return 0;
  return Math.min(Math.max(Math.trunc(index), 0), count - 1);
}

/**
 * 把版本负载展开成「可直接 `Object.assign` 到消息上」的补丁。
 *
 * ⚠️ 必须**逐字段显式写出**（包括取值为 `undefined` 的字段）：切版本时要能
 * 清掉上一版残留的 `error` / `toolCalls` 等。若图省事写成
 * `Object.fromEntries(Object.entries(v).filter(([, val]) => val !== undefined))`，
 * 就会出现「切到没有 error 的版本后，上一版的报错还挂在消息上」。
 */
export function versionToMessagePatch(version: AiChatVersion): AiChatVersionPatch {
  return {
    content: version.content,
    parts: version.parts,
    status: version.status,
    reasoning: version.reasoning,
    toolCalls: version.toolCalls,
    sources: version.sources,
    usage: version.usage,
    files: version.files,
    error: version.error,
    createdAt: version.createdAt,
    step: version.step,
  };
}

/**
 * 从消息当前顶层负载抽取一个版本。
 *
 * 主要用途是「第一次 `regenerate` 时把原来那一版存成版本 0」。
 * `overrides` 可覆盖任意字段（典型用法是造一个空的新版本）。
 * `interrupt` 不在负载内，因此不会被复制。
 */
export function createVersionFromMessage(
  message: Pick<AiChatMessage, (typeof AI_CHAT_VERSION_PAYLOAD_KEYS)[number]>,
  overrides: Partial<AiChatVersion> = {},
): AiChatVersion {
  return {
    id: createAiChatId("ver"),
    content: message.content,
    parts: message.parts,
    status: message.status,
    reasoning: message.reasoning,
    toolCalls: message.toolCalls,
    sources: message.sources,
    usage: message.usage,
    files: message.files,
    error: message.error,
    createdAt: message.createdAt,
    step: message.step,
    ...overrides,
  };
}

/**
 * 就地切到指定版本：写入 `activeVersion`，并把该版本负载镜像到顶层字段。
 *
 * 返回是否**真的发生了切换**（下标非法、或已经停在该版本时返回 `false`）。
 * 越界下标按夹取处理、不抛错——调用方（UI 的上一版 / 下一版按钮）无需自己判边界。
 */
export function setActiveMessageVersion(message: AiChatMessage, index: number): boolean {
  const versions = message.versions;
  if (!versions || versions.length === 0) return false;
  const next = Math.min(Math.max(Math.trunc(index), 0), versions.length - 1);
  if (!Number.isFinite(next)) return false;
  const version = versions[next];
  if (!version) return false;
  const changed = getActiveVersionIndex(message) !== next;
  Object.assign(message, versionToMessagePatch(version));
  message.activeVersion = next;
  return changed;
}

/**
 * 追加一个新版本并切过去（就地），返回新版本下标。
 *
 * `versions` 尚不存在时**先把当前顶层负载快照成版本 0**——否则第一次
 * `regenerate` 会把原来那一版直接覆盖掉，那正是 R15 要修掉的行为。
 */
export function pushMessageVersion(message: AiChatMessage, version: AiChatVersion): number {
  if (!message.versions || message.versions.length === 0) {
    message.versions = [createVersionFromMessage(message)];
  }
  message.versions.push(version);
  const index = message.versions.length - 1;
  setActiveMessageVersion(message, index);
  return index;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 流式分块
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * 流式分块：纯文本或结构化分块。
 * 除基础 text / reasoning / error 外，支持工具调用、工具结果、引用来源、
 * 多步边界与 token 统计的增量更新。各类型间互斥，服务端可按需组合发送。
 */
export type AiChatStreamChunk =
  | string
  | { type: "text"; content: string }
  | { type: "reasoning"; content: string }
  | { type: "error"; message: string }
  | {
      type: "tool_call";
      id?: string;
      name: string;
      arguments?: unknown;
      status?: AiToolCallStatus;
      /** 该工具需要用户审批后才能执行（R14）——`useChat` 会在此挂起回合 */
      requiresApproval?: boolean;
      /** 需要审批的原因（展示给用户） */
      approvalReason?: string;
    }
  /**
   * 工具执行结果（L1）。
   *
   * 与 `tool_call` 是**同一次工具调用的两段**：`tool_call` 建立调用（id + 入参），
   * `tool_result` 回填输出。`useChat` 按 `id` 合并到同一条 `AiToolCall` 上。
   *
   * 此前工具输出只有两条通道，都不适合流式：
   * ① `approve(result)` —— 要求工具先挂起等审批，无审批的工具用不了；
   * ② 消费方自己 `updateAssistant({ toolCalls })` —— 绕过协议、手工拼数组。
   */
  | {
      type: "tool_result";
      /** 对应的 `tool_call.id`（必填——没有它就无从合并） */
      id: string;
      output?: unknown;
      status?: AiToolCallStatus;
      /** 执行失败时的错误信息（等价于 `status: "error"`） */
      error?: string;
    }
  | { type: "sources"; items: AiSourceItem[] }
  /**
   * 多步 agent 的步骤边界（L1）。
   *
   * `index` 从 0 递增，由**服务端**给出（`useChat` 不自行计数——断线续流时
   * 本地计数会从头开始，与服务端已发的步骤错位）。
   * 用于把「第 N 步的推理/工具/正文」与前后步骤在 UI 上分组。
   */
  | { type: "step"; index: number }
  | { type: "token"; usage: AiTokenUsage };

/**
 * 流式请求回调。
 * 两种用法：
 * 1. 返回 `AsyncIterable<AiChatStreamChunk>`（或同步 `Iterable`），由 `useChat` 消费并累积到当前回复；
 * 2. 返回 `void`，由调用方自行通过 `updateAssistant` / `setError` 驱动消息更新
 *    （例如 SSE/fetch 的 onmessage 回调逐段追加）。
 */
export type AiChatStreamRequest = (options: {
  /** 发送时的消息快照（含刚追加的用户消息） */
  messages: AiChatMessage[];
  /** 用于中止请求的 AbortSignal */
  signal: AbortSignal;
  /** 透传的自定义数据 */
  data?: Record<string, unknown>;
  /** 增量更新当前这条 assistant 消息（part 结构：content / reasoning / toolCalls / error） */
  updateAssistant: (patch: Partial<AiChatMessage>) => void;
  /** 设置全局错误 */
  setError: (message: string) => void;
}) =>
  | AsyncIterable<AiChatStreamChunk>
  | Iterable<AiChatStreamChunk>
  | void
  | Promise<AsyncIterable<AiChatStreamChunk> | Iterable<AiChatStreamChunk> | void>;

/**
 * 审批决议后的续跑回调（R14）。
 *
 * 签名与 `AiChatStreamRequest` 一致，额外多一个 `decision`。
 * **缺省时 `useChat` 直接复用 `request`** —— 无状态后端只要在收到请求时
 * 重新读取 `messages`（此时最后一条 assistant 消息的 `toolCalls` 已带上决议结果），
 * 就能自然地继续生成。有状态后端（如 SSE 长连接等待审批回灌）可传入自定义实现。
 */
export type AiChatResumeRequest = (options: {
  /** 决议后的完整消息快照（`toolCalls` 已按决议更新） */
  messages: AiChatMessage[];
  /** 与 `request` 同一个 AbortSignal */
  signal: AbortSignal;
  /** 本次决议 */
  decision: AiToolDecision;
  /** 透传的自定义数据 */
  data?: Record<string, unknown>;
  /** 增量更新当前这条 assistant 消息 */
  updateAssistant: (patch: Partial<AiChatMessage>) => void;
  /** 设置全局错误 */
  setError: (message: string) => void;
}) =>
  | AsyncIterable<AiChatStreamChunk>
  | Iterable<AiChatStreamChunk>
  | void
  | Promise<AsyncIterable<AiChatStreamChunk> | Iterable<AiChatStreamChunk> | void>;

/* ────────────────────────────────────────────────────────────────────────────
 * R13 编译期收敛守卫
 *
 * 与 R11 同样的理由：`tests/**` 不在 tsconfig 的 include 内，类型断言写在测试里
 * 不会被 `validate:types` 检查，故放在 src。
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * 严格类型相等判定。
 *
 * 导出供其它类型文件（如 `ai-session.ts`）复用**同一份**定义——各文件自带一份实现
 * 会随时间漂移，而这类工具类型一旦不一致，守卫的结论就不可比。
 * `src/types/index.ts` 是**显式列举**导出名的，不会把 `_` 前缀的工具类型带进公共 API。
 */
export type _Equals<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
/** 编译期断言 */
export type _Expect<T extends true> = T;

/** 运行时状态常量必须与联合类型精确一致（漏一个 / 多一个都报错） */
export type _StatusConstantsCoverAll = _Expect<
  _Equals<(typeof AI_CHAT_MESSAGE_STATUSES)[number], AiChatMessageStatus>
>;

/** 终态常量必须是全集的子集 */
export type _TerminalStatusesWithinAll = _Expect<
  (typeof AI_CHAT_MESSAGE_TERMINAL_STATUSES)[number] extends AiChatMessageStatus ? true : false
>;

/** 跨映射表必须覆盖全部状态（新增状态却忘了映射会报错） */
export type _StatusMapCoversAll = _Expect<
  _Equals<keyof AiChatMessageStatusToNodeStatus, AiChatMessageStatus>
>;

/**
 * 分片类型必须覆盖 `AiMessagePart` 的全部成员。
 *
 * L2 起联合扩到 6 个成员；这条守卫的作用是**新增分片却忘了加进来**时立刻报错
 * （否则 `hasOrderedParts` 之类的遍历会静默漏掉新类型）。
 */
export type _PartsCoverAll = _Expect<
  _Equals<
    | AiTextPart["type"]
    | AiImagePart["type"]
    | AiFilePart["type"]
    | AiReasoningPart["type"]
    | AiToolPart["type"]
    | AiSourcePart["type"],
    AiMessagePart["type"]
  >
>;

/**
 * 顺序化分片必须与扁平字段一一对应（L2 防漂移守卫）。
 *
 * 共存期里同一个信息有两套表示：`message.reasoning` 与 reasoning 分片、
 * `message.toolCalls` 与 tool 分片、`message.sources` 与 source 分片。
 * 一旦有人**只加扁平字段不加分片**（或反之），等价性断言在运行时才会红——
 * 这里把它提前到编译期。
 *
 * 证伪方式：删掉 `AiToolPart` → TS2344；把 `AiReasoningPart.type` 改成 `"think"`
 * → TS2344（映射键不再是 `reasoning`）。
 */
export type _OrderedPartsCoverFlatFields = _Expect<
  _Equals<
    AiReasoningPart["type"] | AiToolPart["type"] | AiSourcePart["type"],
    "reasoning" | "tool" | "source"
  >
>;

/**
 * `hasOrderedParts` 认的分片类型必须与**顺序化分片全集**一致。
 *
 * 这条挡的是「新增了顺序化分片，但忘了把它加进 `hasOrderedParts` 的判定」——
 * 症状是那条分片存在但渲染路径退回固定顺序，内容静默丢失。
 */
export type _OrderedPartTypesExhaustive = _Expect<
  _Equals<
    AiReasoningPart["type"] | AiToolPart["type"] | AiSourcePart["type"],
    Extract<AiMessagePart["type"], "reasoning" | "tool" | "source">
  >
>;

/** 工具调用状态不得逃逸出统一 `AiNodeStatus` 枚举 */
export type _ToolCallStatusWithinNodeStatus = _Expect<
  AiToolCallStatus extends AiNodeStatus ? true : false
>;

/**
 * 工具调用状态必须与**组件侧** `ToolCallStatus` 精确一致。
 *
 * ⚠️ 这里必须 `import type` 进组件真实类型。**不能**写成
 * `_Equals<NonNullable<AiToolCall["status"]>, AiToolCallStatus>` ——
 * `AiToolCall["status"]` 本就声明为 `AiToolCallStatus`，两边是同一个类型，
 * 断言恒为真（自证式空壳守卫）。
 * 已证伪：删掉 `AiToolCallStatus` 的 `"approval"` → `validate:types` 报 TS2344。
 * 类型导入被完全擦除，不产生运行时循环依赖。
 */
export type _ToolCallStatusMatchesComponent = _Expect<_Equals<AiToolCallStatus, ToolCallStatus>>;

/**
 * 版本负载清单必须与 `AiChatVersion`（除 `id`）**精确一致**。
 *
 * 反例（已证伪）：往 `AiChatVersion` 加 `feedback?: string` 而不加进
 * `AI_CHAT_VERSION_PAYLOAD_KEYS` → `validate:types` 报 TS2344。
 */
export type _VersionPayloadKeysMatch = _Expect<
  _Equals<(typeof AI_CHAT_VERSION_PAYLOAD_KEYS)[number], Exclude<keyof AiChatVersion, "id">>
>;

/**
 * 版本负载的每个键都必须是 `AiChatMessage` 上真实存在的字段。
 *
 * 这条挡的是另一个方向：清单里写了 `AiChatMessage` 没有的键，
 * 镜像就无处可写（`Object.assign` 会往消息上挂一个野字段）。
 */
export type _VersionPayloadKeysExistOnMessage = _Expect<
  (typeof AI_CHAT_VERSION_PAYLOAD_KEYS)[number] extends keyof AiChatMessage ? true : false
>;
