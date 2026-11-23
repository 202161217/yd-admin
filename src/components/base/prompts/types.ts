export interface PromptItem {
  /** 展示文本 */
  text: string;
  /** 选中时回传的值；缺省回传 `text` */
  value?: string;
  /** 图标名称 */
  icon?: string;
  /** 次要说明文字 */
  description?: string;
}

export interface PromptsProps {
  /** 提示项列表 */
  items?: PromptItem[];
  /** 分组标签（如「你可能想问」） */
  label?: string;
  /** 禁用全部提示项（用于流式/加载中锁定交互） */
  disabled?: boolean;
  /** 提示项排列方向；wrap 适合首页横排卡片，vertical 适合侧栏列表 */
  direction?: "wrap" | "vertical";
}
