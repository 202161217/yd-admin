import type { ComponentSize } from "../../../types";

/**
 * YdFeedbackButtons 属性
 */
export interface Props {
  /** 是否已点赞 */
  liked?: boolean | null;
  /** 是否已收藏 */
  bookmarked?: boolean;
  /** 是否显示点赞按钮 */
  showLike?: boolean;
  /** 是否显示点踩按钮 */
  showDislike?: boolean;
  /** 是否显示复制按钮 */
  showCopy?: boolean;
  /** 是否显示分享按钮 */
  showShare?: boolean;
  /** 是否显示收藏按钮 */
  showBookmark?: boolean;
  /** 是否显示重新生成按钮 */
  showRegenerate?: boolean;
  /** 是否显示分隔线 */
  showDivider?: boolean;
  /** 是否显示反馈表单 */
  showFeedbackForm?: boolean;
  /** 要复制的内容 */
  content?: string;
  /** 尺寸 */
  size?: ComponentSize;
}
