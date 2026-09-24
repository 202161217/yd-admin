import type { AiNodeStatus } from "../../../types/ai-status";

/**
 * 思考链节点状态（R11）
 *
 * 收敛自统一 `AiNodeStatus`：本组件视觉仅支持这 4 值（`warning`/`approval`
 * 为其他 AI 组件专有，此处不接受，避免传入后无样式可用）。
 */
export type ThoughtStatus = Extract<AiNodeStatus, "pending" | "running" | "success" | "error">;

export interface ThoughtNode {
  id: string;
  title: string;
  description?: string;
  status?: ThoughtStatus;
  /**
   * 节点图标名（见 icon registry），渲染在状态点与标题之间。
   * R11-3 前该字段只声明未渲染（死字段），现已实现。
   */
  icon?: string;
  children?: ThoughtNode[];
}

export interface ThoughtChainProps {
  items: ThoughtNode[];
  title?: string;
}
