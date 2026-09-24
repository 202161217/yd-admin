export interface MarkdownToolbarProps {
  /** 当前显示的工具按钮列表 */
  toolbars?: string[];
  /** 是否可以撤销 */
  canUndo?: boolean;
  /** 是否可以重做 */
  canRedo?: boolean;
  /** 当前主题 */
  theme?: "light" | "dark" | "auto";
  /** 编辑模式 */
  mode?: "edit" | "preview" | "split";
  /** 是否全屏 */
  isFullscreen?: boolean;
}
