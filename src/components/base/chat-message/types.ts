import type { ComponentSize } from "../../../types";
import type { AiChatMessage } from "../../../types/ai-message";

/**
 * YdChatMessage 属性。
 *
 * **数据只有一个来源：`message`（`AiChatMessage`）**，它同时是 `useChat` 的产物、
 * `YdChatPage` 的 `messages` 元素、以及 R16 持久化的序列化单位。组件不再重复声明
 * `role` / `content` / `reasoning` / `sources` / `toolCalls` / `timestamp` 这些字段——
 * 重复声明的直接后果是**漂移**：旧的 `ChatMessageToolCall` 用 `input`，而
 * `AiToolCall` 用 `arguments`，于是 `apps/demo/src/ChatDemo.vue` 一直在读一个
 * 不存在的字段（工具入参恒 `undefined`），且没有任何守卫能发现。
 *
 * 其余 prop 全部是**展示开关**（不含状态），因此组件可以在任何容器里独立使用。
 */
export interface ChatMessageProps {
  /** 消息数据（唯一数据来源） */
  message: AiChatMessage;

  // ── 内容显隐 ──
  /** 是否显示推理过程（默认 `true`） */
  showReasoning?: boolean;
  /** 是否显示来源引用（默认 `true`） */
  showSources?: boolean;
  /** 是否显示工具调用区（默认 `true`） */
  showToolCalls?: boolean;
  /** 是否显示 token 用量（默认 `false`，逐条挂计数会淹没正文） */
  showUsage?: boolean;
  /** 是否显示反馈按钮（默认 `true`，仅 assistant 生效） */
  showFeedback?: boolean;

  // ── 气泡外观 ──
  /** 是否显示头像（默认 `true`） */
  showAvatar?: boolean;
  /** 是否显示名称（默认 `false`） */
  showName?: boolean;
  /** 是否显示时间（默认 `false`；时间取自 `message.createdAt`） */
  showTimestamp?: boolean;
  /** 头像尺寸覆盖（像素）；不传则按 `size` 映射 */
  avatarSize?: number;
  /**
   * 布局变体：
   * - `default` 独立使用（头像 + 名称 + 时间齐全）
   * - `compact` 会话流（对齐 `YdChatPage` 消息区视觉，收紧内边距）
   */
  variant?: "default" | "compact";
  /** 尺寸档位 */
  size?: ComponentSize;

  // ── 文案覆盖 ──
  /** 推理过程标题（缺省用 i18n `chatMessage.reasoningLabel`） */
  reasoningLabel?: string;
  /** 来源区标题（缺省用 i18n `sources.label`） */
  sourcesLabel?: string;
  /** 用量标签（缺省用 i18n `chatMessage.usageLabel`） */
  usageLabel?: string;

  /**
   * 是否处于流式输出中。
   *
   * 消息自身的 `status === "streaming"` 也能表达这件事，但流式**占位消息**
   * （`YdChatPage` 用固定 id `"streaming"` 就地改写末条）在数据落地前状态可能
   * 尚未更新，因此保留显式开关作为权威来源。
   */
  streaming?: boolean;
}
