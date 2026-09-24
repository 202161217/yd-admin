/**
 * YdAgentWorkflow 类型定义
 */

import type { AiNodeStatus } from "../../../types/ai-status";

/**
 * 步骤状态（R11）
 *
 * 收敛自统一 `AiNodeStatus`：本组件视觉支持全集 6 值，
 * 故直接取其别名，二者可互相赋值。
 */
export type StepStatus = AiNodeStatus;

/** 步骤排布模式 */
export type WorkflowMode = "serial" | "parallel";

/**
 * 工作流步骤。
 * 所有新增字段均为可选，保持与旧数据兼容。
 */
export interface WorkflowStep {
  id?: string;
  title?: string;
  description?: string;
  status?: StepStatus;
  /** 排布模式：serial（串行，默认）/ parallel（并行分支） */
  mode?: WorkflowMode;
  /** 折叠态展示的紧凑摘要（覆盖默认的 title+status 摘要） */
  summary?: string;
  /** 状态自定义徽标文案（如 "搜索中"、"已通过"） */
  statusLabel?: string;
  /** 是否在折叠态隐藏摘要（仅展示 title） */
  compact?: boolean;
  /** 执行耗时（毫秒） */
  duration?: number;
  /** 消耗 tokens */
  tokens?: number;
  /** 输入参数 */
  input?: unknown;
  /** 输出结果 */
  output?: unknown;
  /** 错误信息 */
  error?: string;
  /** 子步骤（用于嵌套/并行分支） */
  children?: WorkflowStep[];
  /** 步骤开始时间（时间戳） */
  startTime?: number;
  /** 步骤结束时间（时间戳） */
  endTime?: number;
}
