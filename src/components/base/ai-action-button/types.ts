/**
 * YdAiActionButton 属性（库内部共享基件，R11-2）
 *
 * 仅供库内 AI 组件复用，**不从 `components/base/index.ts` 导出**。
 * 之所以要它：`YdFeedbackButtons` 与 `YdMessageActions` 各自维护了一套
 * 结构相同、仅几何参数不同的图标按钮（模板 + hover/active/focus 样式），
 * 复制逻辑也是两份。收敛到本基件后，几何由调用方以 prop 传入，
 * 双方视觉**逐像素不变**。
 */
export interface AiActionButtonProps {
  /** 图标名（见 icon registry） */
  icon: string;
  /** 无障碍标签 / `title`（文案由调用方做 i18n） */
  label: string;
  /** 是否处于激活态（选中高亮） */
  active?: boolean;
  /**
   * 按钮盒边长：**CSS 长度值**（默认 `var(--yd-ai-control-sm)` = 28px）。
   * 传 token 而非 px 数字，与 `radius` 一致——否则尺寸只能钉死在 JS 里，
   * 主题 / 密度切换时改不动（详见 `radius` 的注释）。
   */
  boxSize?: string;
  /** 图标边长：CSS 长度值（默认 `var(--yd-ai-icon-sm)` = 14px） */
  iconSize?: string;
  /**
   * 圆角 CSS 值，默认 `var(--yd-radius-base)`。
   * 传 CSS 值而非 token 名，便于调用方复用自身设计令牌（如 `var(--yd-ai-radius-sm)`）。
   */
  radius?: string;
  /**
   * `aria-pressed`。**不传则完全不输出该属性**——
   * 对「一次性动作」按钮（复制 / 重新生成 / 分享）而言，
   * `aria-pressed="false"` 是错误语义，会让人误以为是切换按钮。
   */
  pressed?: boolean;
  /** `aria-controls`，用于关联弹出面板 */
  controls?: string;
  /** `aria-expanded`，仅在面板受控时传 */
  expanded?: boolean;
  /** 是否禁用 */
  disabled?: boolean;
}

export interface AiActionButtonEmits {
  (e: "click", event: MouseEvent): void;
}
