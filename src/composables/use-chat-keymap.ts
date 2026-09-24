import { onMounted, onUnmounted } from "vue";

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
 * 在 chat-page 根上注册全局快捷键，组件卸载时自动注销，避免泄漏。
 * - ⌘K / Ctrl+K → focusInput
 * - ⌘↵ / Ctrl+Enter → send
 * - Esc → escape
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

  onMounted(() => window.addEventListener("keydown", onKeydown));
  onUnmounted(() => window.removeEventListener("keydown", onKeydown));

  return { onKeydown };
}
