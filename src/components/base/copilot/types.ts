import type { ChatPageMessage } from "../chat-page";
import type { ComponentSize } from "../../../types";

/** 展开形态：右侧全高抽屉 / 右下角悬浮卡片 */
export type CopilotVariant = "panel" | "popover";

export interface CopilotProps {
  /** 展开状态（`v-model`） */
  modelValue?: boolean;
  /** 标题。`panel`/`popover` 头部与内置 `YdChatPage` 共用 */
  title?: string;
  /**
   * 展开形态：
   * - `panel`（默认）右侧全高抽屉 + 半透明遮罩
   * - `popover` 右下角悬浮卡片（不铺遮罩底色，点击卡片外部关闭）
   */
  variant?: CopilotVariant;
  /** `panel` 的宽度 / `popover` 的最大宽度（px）。移动端（≤768px）一律全宽 */
  width?: number;
  /** 点击遮罩（`panel`）或卡片外部（`popover`）关闭，默认 `true` */
  closeOnOverlay?: boolean;
  /** 按 `Esc` 关闭，默认 `true` */
  closeOnEsc?: boolean;
  /** 是否渲染右下角悬浮触发球，默认 `true`（关闭后需自行控制 `modelValue`） */
  showTrigger?: boolean;
  /**
   * 是否渲染组件自带的标题栏（标题 + 关闭按钮），默认 `true`。
   * **走内置组合时该标题栏一律不渲染**——标题与关闭按钮并入 `YdChatPage`
   * 自己的头部（关闭按钮注入其 `header-right` 插槽），避免出现上下两条标题栏。
   */
  showHeader?: boolean;

  // ── 内置默认组合：透传给内置 YdChatPage ──────────────────────────────
  // 仅在未提供默认插槽时生效。需要更强定制（侧边栏、多选、Artifact
  // 工作区等）时请改用默认插槽自行组合。
  /** 会话消息 */
  messages?: ChatPageMessage[];
  /** 流式态 */
  streaming?: boolean;
  /** 流式正文 */
  streamingContent?: string;
  /** 输入框占位文案 */
  placeholder?: string;
  /** 禁用输入 */
  disabled?: boolean;
  /** 当前模型名 */
  model?: string;
  /** 可选模型列表；**非空时**内置组合才显示模型选择器 */
  models?: string[];
  /** 尺寸档位（透传给内置 YdChatPage） */
  size?: ComponentSize;
}
