import type { AiToolCall } from "../../../composables/use-chat";

export interface ToolUiProps {
  call: AiToolCall;
  /** 默认是否展开交互 UI */
  defaultExpanded?: boolean;
}

export interface GenerativeUiProps {
  /** 工具调用列表 */
  calls: AiToolCall[];
  /** 默认是否展开每个工具 UI */
  defaultExpanded?: boolean;
}
