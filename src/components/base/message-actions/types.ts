export interface MessageActionsProps {
  /** 待复制/操作的正文内容 */
  content?: string;
  /** 显示复制按钮 */
  showCopy?: boolean;
  /** 显示重新生成按钮 */
  showRegenerate?: boolean;
  /** 显示编辑按钮 */
  showEdit?: boolean;
  /**
   * 显示反馈入口（点赞 / 点踩 + 反馈浮层）。默认 `false`（R11-2 新增），
   * 因此既有消费方（chat-page 消息操作区）视觉零变化。
   */
  showFeedback?: boolean;
  /** 是否已点赞（受控，仅在 `showFeedback` 时生效；`null` 表示未表态） */
  liked?: boolean | null;
  /**
   * 版本总数（R15）。> 1 时在操作区渲染 `< 2/3 >` 切换器；
   * 缺省 `1`（单版本，不渲染，既有消费方视觉零变化）。
   */
  versionCount?: number;
  /** 当前活动版本下标（0 起；越界 / 非数会被夹取） */
  versionIndex?: number;
  /**
   * 禁用版本切换（R15）。**流式进行中必须置 `true`**：
   * 切换会让后续增量写进刚切过去的旧版本，把那一版的内容污染掉。
   */
  versionsDisabled?: boolean;
}
