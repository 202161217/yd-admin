export interface ChatWelcomeProps {
  /** 欢迎屏图标名称 */
  icon?: string;
  /** 标题 */
  title?: string;
  /** 描述文案 */
  description?: string;
  /** 建议问题卡片 */
  suggestions?: string[];
  /** 建议卡片的图标名（透传给 `YdButton`，如 `"sparkles"`） */
  suggestionIcon?: string;
  /** 禁用全部建议卡片（透传给 `YdButton`，用于流式/加载中锁定交互） */
  suggestionDisabled?: boolean;
}
