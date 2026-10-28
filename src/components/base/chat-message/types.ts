import type { ToolCallStatus } from "../tool-call/types";
import type { SourceItem } from "../sources/sources.vue";

/** 消息角色 */
export type ChatMessageRole = "user" | "assistant" | "system" | "tool";

/** 工具调用描述（对齐 YdToolCall） */
export interface ChatMessageToolCall {
  /** 工具名称 */
  name: string;
  /** 工具状态 */
  status?: ToolCallStatus;
  /** 输入参数 */
  input?: Record<string, unknown> | string;
  /** 输出结果 */
  output?: Record<string, unknown> | string;
  /** 执行耗时（毫秒） */
  duration?: number;
}

/**
 * YdChatMessage 属性：把推理过程 + 消息气泡 + 正文/代码块 + 来源 + 工具调用 + 反馈
 * 收敛为一条富消息的完整渲染，供 YdChatPage 的 #message 插槽或独立使用。
 */
export interface ChatMessageProps {
  /** 消息角色 */
  role?: ChatMessageRole;
  /** 正文（Markdown 文本） */
  content?: string;
  /** 代码块内容（存在时优先渲染代码块而非正文） */
  code?: string;
  /** 代码块语言 */
  language?: string;
  /** 推理过程文本 */
  reasoning?: string;
  /** 推理过程标题 */
  reasoningLabel?: string;
  /** 推理过程是否可折叠 */
  collapsibleReasoning?: boolean;
  /** 是否显示推理过程 */
  showReasoning?: boolean;
  /** 来源引用 */
  sources?: SourceItem[];
  /** 工具调用列表 */
  toolCalls?: ChatMessageToolCall[];
  /** 时间戳 */
  timestamp?: Date | string | number;
  /** 是否处于流式输出 */
  streaming?: boolean;
  /** 是否显示头像 */
  showAvatar?: boolean;
  /** 是否显示时间 */
  showTimestamp?: boolean;
  /** 是否显示反馈按钮（仅 assistant 生效） */
  showFeedback?: boolean;
  /** 是否显示来源区 */
  showSources?: boolean;
  /** 是否显示工具调用区 */
  showToolCalls?: boolean;
}
