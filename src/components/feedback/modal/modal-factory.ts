/**
 * Modal 命令式 API 工厂
 * 提供 view-ui-plus 兼容的 Modal.info/success/warning/error/confirm 方法
 *
 * 使用示例：
 * ```typescript
 * import { Modal } from 'yd-admin';
 *
 * Modal.confirm({
 *   title: '确认删除',
 *   content: '确定要删除这条记录吗？',
 *   onOk: () => { console.log('confirmed'); },
 *   onCancel: () => { console.log('cancelled'); },
 * });
 * ```
 */

import { createApp, h, ref, shallowRef, defineComponent } from "vue";
import type { App, Component } from "vue";
import { sanitizeHtml } from "../../../utils/sanitize-html.js";
import YdModal from "./modal.vue";
import { getIcon } from "../../base/icon/registry";
import { t } from "../../../locales";

/** 模态框命令式选项 */
export interface ModalOptions {
  /** 标题 */
  title?: string;
  /** 内容（纯文本，复杂内容用 contentRender 或 contentHtml） */
  content?: string;
  /** HTML 内容（会经过 DOMPurify 消毒，防止 XSS） */
  contentHtml?: string;
  /** 自定义内容渲染函数（返回 VNode 或 Component） */
  contentRender?: () => Component;
  /** 宽度 */
  width?: number | string;
  /** 确定按钮文本 */
  okText?: string;
  /** 取消按钮文本 */
  cancelText?: string;
  /** 是否显示取消按钮（confirm 为 true，info/success/warning/error 为 false） */
  showCancel?: boolean;
  /** 是否可关闭（显示关闭按钮） */
  closable?: boolean;
  /** 点击遮罩可关闭 */
  maskClosable?: boolean;
  /** 确定回调 */
  onOk?: () => void | Promise<void>;
  /** 取消回调 */
  onCancel?: () => void;
  /** 关闭回调 */
  onClose?: () => void;
}

interface ModalConfig {
  /** 全局确定按钮文本 */
  okText?: string;
  /** 全局取消按钮文本 */
  cancelText?: string;
}

interface ModalInstance {
  id: string;
  app: App;
  container: HTMLDivElement;
}

const instances = shallowRef<ModalInstance[]>([]);
let seed = 0;

/** 全局配置 */
const globalConfig: ModalConfig = {};

/**
 * 销毁单个模态框实例
 */
function destroy(container: HTMLDivElement, app: App, id: string) {
  app.unmount();
  container.remove();
  const idx = instances.value.findIndex((i) => i.id === id);
  if (idx > -1) instances.value.splice(idx, 1);
}

/**
 * 创建模态框内容渲染函数
 */
function createModalContent(
  variant: "info" | "success" | "warning" | "error" | "confirm",
  options: ModalOptions,
  _confirmLoading: ReturnType<typeof ref<boolean>>,
  _visible: ReturnType<typeof ref<boolean>>,
) {
  return () => {
    if (options.contentRender) {
      return options.contentRender();
    }
    const iconHtml = getTypeIcon(variant);
    const hasHtml = !!options.contentHtml;
    const textContent = options.contentHtml || options.content || "";
    const renderedContent = hasHtml
      ? sanitizeHtml(textContent, {
          USE_PROFILES: { html: true },
          FORBID_TAGS: ["script", "iframe", "object", "embed", "form"],
          FORBID_ATTR: ["onload", "onclick", "onerror", "onmouseover", "onfocus", "onblur"],
        })
      : textContent;
    return h(
      "div",
      {
        style: "display: flex; align-items: flex-start; gap: var(--yd-spacing-base);",
      },
      [
        iconHtml
          ? h("span", {
              innerHTML: iconHtml,
              style: `flex-shrink: 0; width: 24px; height: 24px; color: ${getTypeColor(variant)};`,
            })
          : null,
        hasHtml
          ? h("span", {
              style:
                "flex: 1; font-size: var(--yd-font-size-sm); line-height: 1.6; color: var(--yd-color-fg);",
              innerHTML: renderedContent,
            })
          : h(
              "span",
              {
                style:
                  "flex: 1; font-size: var(--yd-font-size-sm); line-height: 1.6; color: var(--yd-color-fg); white-space: pre-wrap;",
              },
              renderedContent,
            ),
      ],
    );
  };
}

/**
 * 创建模态框页脚渲染函数
 */
function createModalFooter(
  variant: "info" | "success" | "warning" | "error" | "confirm",
  options: ModalOptions,
  confirmLoading: ReturnType<typeof ref<boolean>>,
  visible: ReturnType<typeof ref<boolean>>,
  okText: string,
) {
  const showCancel = options.showCancel ?? variant === "confirm";
  if (showCancel) {
    return undefined;
  }
  return () =>
    h(
      "div",
      {
        style:
          "display: flex; justify-content: flex-end; padding: var(--yd-spacing-md) var(--yd-spacing-xl);",
      },
      [
        h(
          "button",
          {
            class: "yd-btn yd-btn--primary",
            style:
              "padding: var(--yd-spacing-xs) var(--yd-spacing-md); border: none; border-radius: var(--yd-radius-sm); cursor: pointer; background: var(--yd-color-primary); color: var(--yd-color-neutral-50); font-size: var(--yd-font-size-sm);",
            onClick: async () => {
              if (options.onOk) {
                confirmLoading.value = true;
                try {
                  await options.onOk();
                  visible.value = false;
                } catch (e) {
                  console.error("[yd-admin] Modal onOk callback error:", e);
                } finally {
                  confirmLoading.value = false;
                }
              } else {
                visible.value = false;
              }
            },
          },
          okText,
        ),
      ],
    );
}

/**
 * 创建模态框实例
 */
function createModal(
  variant: "info" | "success" | "warning" | "error" | "confirm",
  options: ModalOptions,
) {
  const id = `yd-modal-${seed++}`;
  const visible = ref(true);
  const confirmLoading = ref(false);

  const container = document.createElement("div");
  container.id = id;
  document.body.appendChild(container);

  const okText =
    options.okText ||
    globalConfig.okText ||
    (variant === "confirm" ? t("modal.confirm") : t("modalTypes.know"));
  const cancelText = options.cancelText || globalConfig.cancelText || t("modal.cancel");

  // 由于 createApp 不支持直接传递 slots，我们需要通过包装组件来处理
  // 这里使用一个临时的包装组件来渲染 slots
  const slots = {
    default: createModalContent(variant, options, confirmLoading, visible),
    footer: createModalFooter(variant, options, confirmLoading, visible, okText),
  };

  // 创建一个临时的包装组件来处理 slots
  const TempWrapper = defineComponent({
    setup() {
      return () =>
        h(
          YdModal,
          {
            modelValue: visible.value,
            title: options.title || getDefaultTitle(variant),
            width: options.width ?? 420,
            closable: options.closable ?? true,
            maskClosable: options.maskClosable ?? false,
            showHeader: true,
            showFooter: true,
            cancelText,
            confirmText: okText,
            confirmLoading: confirmLoading.value,
            onCancel: () => {
              visible.value = false;
              options.onCancel?.();
            },
            onConfirm: async () => {
              if (options.onOk) {
                confirmLoading.value = true;
                try {
                  await options.onOk();
                  visible.value = false;
                } catch (e) {
                  console.error("[yd-admin] Modal onOk callback error:", e);
                } finally {
                  confirmLoading.value = false;
                }
              } else {
                visible.value = false;
              }
            },
            onClose: () => {
              visible.value = false;
              options.onClose?.();
            },
            "onUpdate:modelValue": (val: boolean) => {
              if (!val) {
                destroy(container, app, id);
                options.onClose?.();
              }
            },
          },
          slots,
        );
    },
  });

  const app = createApp(TempWrapper);
  app.mount(container);
  instances.value.push({ id, app, container });
}

function getDefaultTitle(type: string): string {
  const titles: Record<string, string> = {
    info: t("modalTypes.info"),
    success: t("modalTypes.success"),
    warning: t("modalTypes.warning"),
    error: t("modalTypes.error"),
    confirm: t("modalTypes.confirm"),
  };
  return titles[type] || t("modalTypes.info");
}

function getTypeColor(type: string): string {
  const colors: Record<string, string> = {
    info: "var(--yd-color-info)",
    success: "var(--yd-color-success)",
    warning: "var(--yd-color-warning)",
    error: "var(--yd-color-error)",
    confirm: "var(--yd-color-primary)",
  };
  return colors[type] || "var(--yd-color-info)";
}

function getTypeIcon(type: string): string {
  const iconMap: Record<string, string> = {
    info: "info-circle",
    success: "success-circle",
    warning: "warning-circle",
    error: "error-circle",
    confirm: "info-circle",
  };
  const iconName = iconMap[type];
  if (!iconName) return "";
  const pathContent = getIcon(iconName);
  if (!pathContent) return "";
  return sanitizeHtml(
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${pathContent}</svg>`,
    {
      USE_PROFILES: { svg: true },
      FORBID_TAGS: ["foreignObject", "script", "iframe", "object", "embed", "form", "a"],
      FORBID_ATTR: ["onload", "onclick", "onerror", "onmouseover", "onfocus", "onblur"],
    },
  );
}

/**
 * view-ui-plus 兼容的 Modal 命令式 API
 *
 * 注意：组件模式仍使用 <YdModal>
 * 命令式 API: Modal.info(), Modal.confirm(), Modal.destroy() 等
 */
export const Modal = {
  info: (options: ModalOptions) => createModal("info", options),
  success: (options: ModalOptions) => createModal("success", options),
  warning: (options: ModalOptions) => createModal("warning", options),
  error: (options: ModalOptions) => createModal("error", options),
  confirm: (options: ModalOptions) => createModal("confirm", options),
  /** 设置全局配置 */
  config: (cfg: ModalConfig) => {
    Object.assign(globalConfig, cfg);
  },
  /** 销毁所有模态框 */
  destroy: () => {
    instances.value.forEach((inst) => {
      inst.app.unmount();
      inst.container.remove();
    });
    instances.value = [];
  },
};

export default Modal;
