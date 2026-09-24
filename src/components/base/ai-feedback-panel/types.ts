/**
 * YdAiFeedbackPanel 属性（库内部共享基件，R11-2）
 *
 * 收敛 `YdFeedbackButtons` 原有的反馈浮层（textarea + 提交），
 * 使 `YdMessageActions` 补反馈入口时不必再抄一份。
 */
export interface AiFeedbackPanelProps {
  /** 是否展开浮层（受控） */
  open?: boolean;
  /** 浮层元素 id，供触发按钮的 `aria-controls` 关联 */
  panelId?: string;
  /** textarea 行数，默认 3 */
  rows?: number;
}

export interface AiFeedbackPanelEmits {
  /** 提交非空反馈后触发（提交成功会自行清空并收起） */
  (e: "submit", text: string): void;
}
