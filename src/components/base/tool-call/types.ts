import type { ComponentSize } from "../../../types";
import type { AiNodeStatus } from "../../../types/ai-status";

/**
 * 工具调用状态（R11）
 *
 * 收敛自统一 `AiNodeStatus`：本组件视觉支持这 5 值（`warning` 为 agent-workflow
 * 专有，此处不接受）。
 */
export type ToolCallStatus = Extract<
  AiNodeStatus,
  "pending" | "running" | "success" | "error" | "approval"
>;

/**
 * YdToolCall 属性
 */
export interface Props {
  /** 工具名称 */
  toolName: string;
  /** 副标题（如文件路径、搜索关键词） */
  subtitle?: string;
  /** 工具状态 */
  status?: ToolCallStatus;
  /** 链式调用序号（1 起） */
  index?: number;
  /** 输入参数 */
  input?: Record<string, unknown> | string;
  /** 输出结果 */
  output?: Record<string, unknown> | string;
  /** 错误信息 */
  error?: string;
  /** 执行耗时（毫秒） */
  duration?: number;
  /** 尺寸 */
  size?: ComponentSize;
  /** 是否默认展开 */
  defaultExpanded?: boolean;
  /** 是否可折叠 */
  collapsible?: boolean;
}
