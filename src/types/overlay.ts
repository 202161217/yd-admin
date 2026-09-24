/**
 * Modal/Overlay Types / 弹层类型
 */

/** 模态框配置 */
export interface ModalConfig {
  /** 标题 */
  title?: string;
  /** 内容 */
  content?: string;
  /** 确认文字 */
  okText?: string;
  /** 取消文字 */
  cancelText?: string;
  /** 确认加载 */
  okLoading?: boolean;
  /** 显示取消 */
  showCancel?: boolean;
  /** 密闭关闭 */
  closable?: boolean;
  /** 遮罩关闭 */
  maskClosable?: boolean;
  /** 宽度 */
  width?: number | string;
  /** 自定义class */
  class?: string;
}

/** 抽屉配置 */
export interface DrawerConfig extends ModalConfig {
  /** 位置 */
  placement?: "top" | "right" | "bottom" | "left";
  /** 尺寸 */
  size?: number | string;
  /** 嵌套样式 */
  nested?: boolean;
}

/** 消息配置 */
export interface MessageConfig {
  /** 内容 */
  content: string;
  /** 持续时间 */
  duration?: number;
  /** 关闭 */
  closable?: boolean;
}

/** 通知配置 */
export interface NotificationConfig extends MessageConfig {
  /** 标题 */
  title?: string;
  /** 图标 */
  icon?: string;
}
