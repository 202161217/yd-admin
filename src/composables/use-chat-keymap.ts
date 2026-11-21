import { onMounted, onUnmounted, getCurrentInstance } from "vue";

export interface ChatKeymapHandlers {
  /** ⌘K / Ctrl+K：聚焦输入框 */
  focusInput?: () => void;
  /** ⌘↵ / Ctrl+Enter：发送 */
  send?: () => void;
  /** Esc：退出编辑 / 失焦 */
  escape?: () => void;
}

function isMod(e: KeyboardEvent): boolean {
  return e.metaKey || e.ctrlKey;
}

/**
 * 在 chat-page 根上注册快捷键，组件卸载时自动注销，避免泄漏。
 * - ⌘K / Ctrl+K → focusInput
 * - ⌘↵ / Ctrl+Enter → send
 * - Esc → escape
 *
 * 监听挂**当前组件根元素**而非 window：页面同时渲染两个 YdChatPage
 * （如 workspace + copilot）时，window 级监听会让一次 Ctrl+Enter 触发
 * 所有实例各发各的草稿。挂在根元素上后，按键天然只命中焦点所在的实例。
 * 仅当组件没有根元素（极少见）时回退 window。
 */
export function useChatKeymap(handlers: ChatKeymapHandlers) {
  function onKeydown(e: KeyboardEvent) {
    if (isMod(e) && (e.key === "k" || e.key === "K")) {
      e.preventDefault();
      handlers.focusInput?.();
      return;
    }
    if (isMod(e) && e.key === "Enter") {
      e.preventDefault();
      handlers.send?.();
      return;
    }
    if (e.key === "Escape") {
      handlers.escape?.();
    }
  }

  const instance = getCurrentInstance();
  // script setup 执行时组件尚未挂载，$el 要到 onMounted 才可用；
  // 也不能在此处读 window —— VitePress SSR 的 setup 阶段没有 window
  let target: HTMLElement | Window | null = null;
  onMounted(() => {
    const el = instance?.proxy?.$el as HTMLElement | undefined;
    target = el instanceof HTMLElement ? el : window;
    target.addEventListener("keydown", onKeydown as EventListener);
  });
  onUnmounted(() => {
    target?.removeEventListener("keydown", onKeydown as EventListener);
    target = null;
  });

  return { onKeydown };
}
