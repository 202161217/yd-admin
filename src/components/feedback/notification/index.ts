import { createApp, h, ref, TransitionGroup } from "vue";
import { createNoticeFactory } from "../../../composables/use-notice-factory";
import { Z_INDEX } from "../../../styles/tokens";
import YdNotification from "./notification.vue";

export interface NotificationOptions extends Record<string, unknown> {
  title?: string;
  message?: string;
  /** 语义变体 */
  variant?: "info" | "success" | "warning" | "error";
  /** view-ui-plus 兼容：desc 是 message 的别名 */
  desc?: string;
  duration?: number;
  closable?: boolean;
}

interface NotificationInstance {
  id: string;
  type: string;
  variant: string;
  props: NotificationOptions & { offset: number };
}

interface NoticeConfig extends Record<string, unknown> {
  top?: number;
  duration?: number;
}

const instances = ref<NotificationInstance[]>([]);
let seed = 0;
let managerApp: ReturnType<typeof createApp> | null = null;

/** 全局配置 */
const globalConfig: NoticeConfig = {};

/**
 * 通知管理器组件 - 单例挂载，所有通知共享一个 Vue 实例
 */
const NotificationManager = {
  setup() {
    return () =>
      h(
        TransitionGroup,
        {
          // 与 notification.css 的 .yd-notification-{enter,leave}-* 过渡类对齐：
          // closeAll 直接清空数组时只有本层负责离场动画，name 若指向不存在的
          // -list-* 类（无 CSS），leave 过渡永远不触发，通知 DOM 会残留不消失
          name: "yd-notification",
          tag: "div",
          style: {
            position: "fixed",
            right: "24px",
            top: `${globalConfig.top ?? 16}px`,
            zIndex: String(Z_INDEX.OVERLAY),
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          },
        } as Record<string, unknown>,
        // 函数插槽：TransitionGroup 默认插槽传非函数值会触发 Vue 性能告警
        () =>
          instances.value.map((item) =>
            h(YdNotification, {
              key: item.id,
              variant: item.variant ?? item.type,
              title: item.props.title,
              message: item.props.message,
              duration: item.props.duration ?? globalConfig.duration,
              closable: item.props.closable,
              offset: item.props.offset,
              onDestroy: () => removeNotification(item.id),
            } as Record<string, unknown>),
          ),
      );
  },
};

/** 确保管理器已挂载 */
function ensureManager() {
  if (managerApp) return;
  const container = document.createElement("div");
  container.id = "yd-notification-manager";
  document.body.appendChild(container);
  managerApp = createApp(NotificationManager);
  managerApp.mount(container);
}

/** 移除指定通知 */
function removeNotification(id: string) {
  const idx = instances.value.findIndex((i) => i.id === id);
  if (idx > -1) instances.value.splice(idx, 1);
}

/** 创建通知 */
function createNotification(type: string, options: string | NotificationOptions) {
  ensureManager();
  const opts = typeof options === "string" ? { message: options } : options;
  const id = `yd-notification-${seed++}`;
  const offset = instances.value.length * 80 + 16;

  // view-ui-plus 兼容：desc 映射为 message
  const message = opts.message ?? opts.desc;

  instances.value.push({
    id,
    type,
    variant: opts.variant ?? type,
    props: {
      title: opts.title,
      message: message,
      duration: opts.duration ?? globalConfig.duration ?? 4500,
      closable: opts.closable ?? true,
      offset,
    },
  });

  return { id };
}

export const Notification = {
  info: (options: string | NotificationOptions) => createNotification("info", options),
  success: (options: string | NotificationOptions) => createNotification("success", options),
  warning: (options: string | NotificationOptions) => createNotification("warning", options),
  error: (options: string | NotificationOptions) => createNotification("error", options),
  /** 关闭指定通知 */
  close: (id: string) => removeNotification(id),
  /** 关闭所有通知 */
  closeAll: () => {
    instances.value = [];
  },
};

/**
 * view-ui-plus 兼容的 Notice API
 * - Notice.info/success/warning/error 与 Notification API 签名相同
 * - Notice.config() 设置全局配置
 * - Notice.destroy() 关闭所有通知
 */
export const Notice = {
  ...createNoticeFactory(
    createNotification,
    (raw: string | NotificationOptions): NotificationOptions => {
      if (typeof raw === "string") return { message: raw };
      // view-ui-plus 兼容：desc 映射为 message
      if (raw.desc && !raw.message) return { ...raw, message: raw.desc };
      return raw;
    },
    globalConfig,
    () => {
      instances.value = [];
    },
  ),
  /** 关闭指定通知 */
  close: (id: string) => removeNotification(id),
};

export default Notification;
