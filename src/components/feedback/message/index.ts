import { createApp, shallowRef } from "vue";
import type { App } from "vue";
import { createNoticeFactory } from "../../../composables/use-notice-factory";
import YdMessage from "./message.vue";

interface MessageOptions extends Record<string, unknown> {
  content: string;
  /** 语义变体 */
  variant?: "info" | "success" | "warning" | "error";
  duration?: number;
  closable?: boolean;
}

interface MessageInstance {
  id: string;
  app: App;
  container: HTMLDivElement;
}

interface MessageConfig extends Record<string, unknown> {
  top?: number;
  duration?: number;
}

const instances = shallowRef<MessageInstance[]>([]);
let seed = 0;

/** 全局配置 */
const globalConfig: MessageConfig = {};

function recalculateOffsets() {
  const baseTop = globalConfig.top ?? 16;
  instances.value.forEach((inst, i) => {
    const messageEl = inst.container.querySelector(".yd-message") as HTMLElement | null;
    if (messageEl) {
      messageEl.style.top = `${baseTop + i * 52}px`;
    }
  });
}

function createMessage(type: string, options: string | MessageOptions) {
  const opts = typeof options === "string" ? { content: options } : options;
  const id = `yd-message-${seed++}`;
  const offset = instances.value.length * 52 + (globalConfig.top ?? 16);

  const container = document.createElement("div");
  container.id = id;
  document.body.appendChild(container);

  const app = createApp(YdMessage, {
    variant: opts.variant ?? type,
    content: opts.content,
    duration: opts.duration ?? globalConfig.duration ?? 3000,
    closable: opts.closable ?? false,
    offset,
    onDestroy: () => {
      app.unmount();
      container.remove();
      const idx = instances.value.findIndex((i) => i.id === id);
      if (idx > -1) instances.value.splice(idx, 1);
      recalculateOffsets();
    },
  });

  app.mount(container);
  instances.value.push({ id, app, container });
  return { id };
}

export const Message = createNoticeFactory(
  createMessage,
  (raw: string | MessageOptions): MessageOptions =>
    typeof raw === "string" ? { content: raw } : raw,
  globalConfig,
  () => {
    instances.value.forEach((inst) => {
      inst.app.unmount();
      inst.container.remove();
    });
    instances.value = [];
  },
);

export { default as YdMessageComponent } from "./message.vue";
export default Message;
