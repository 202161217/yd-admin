/**
 * Tab Fullscreen Composable
 *
 * Manages fullscreen state for tabs with keyboard shortcuts and visual feedback.
 */

import { computed, onMounted, onUnmounted, ref } from "vue";

export interface UseTabFullscreenOptions {
  /** Custom exit key, defaults to 'Escape' */
  exitKey?: string;
  /** Whether to enable Ctrl+Shift+F toggle shortcut (default: true) */
  enableToggleShortcut?: boolean;
  /** Whether to auto-manage keyboard listener (default: true) */
  autoManageKeyboard?: boolean;
  /** Optional callback when entering fullscreen */
  onEnter?: (tabKey: string) => void;
  /** Optional callback when exiting fullscreen */
  onExit?: () => void;
  /** Optional function to get current active tab key */
  getCurrentTabKey?: () => string;
}

export function useTabFullscreen(options: UseTabFullscreenOptions = {}) {
  const {
    exitKey = "Escape",
    enableToggleShortcut = true,
    autoManageKeyboard = true,
    onEnter,
    onExit,
    getCurrentTabKey,
  } = options;

  const fullscreenTabKey = ref<string>("");
  const isFullscreen = computed(() => !!fullscreenTabKey.value);

  /**
   * Enter fullscreen mode for a specific tab
   */
  function enterFullscreen(tabKey: string) {
    if (isFullscreen.value && fullscreenTabKey.value === tabKey) {
      // Already in fullscreen for this tab, do nothing
      return;
    }
    fullscreenTabKey.value = tabKey;
    onEnter?.(tabKey);
  }

  /**
   * Exit fullscreen mode
   */
  function exitFullscreen() {
    if (!isFullscreen.value) return;
    fullscreenTabKey.value = "";
    onExit?.();
  }

  /**
   * Toggle fullscreen for a tab
   */
  function toggleFullscreen(tabKey?: string) {
    if (isFullscreen.value && (!tabKey || fullscreenTabKey.value === tabKey)) {
      exitFullscreen();
    } else if (tabKey) {
      enterFullscreen(tabKey);
    }
  }

  /**
   * Handle keyboard events for shortcuts
   */
  function handleKeydown(event: KeyboardEvent) {
    // Exit fullscreen with Escape
    if (event.key === exitKey && isFullscreen.value) {
      event.preventDefault();
      exitFullscreen();
      return;
    }

    // Toggle fullscreen with Ctrl+Shift+F
    if (enableToggleShortcut && event.ctrlKey && event.shiftKey && event.key === "F") {
      event.preventDefault();

      if (isFullscreen.value) {
        // Already in fullscreen, exit
        exitFullscreen();
      } else {
        // Enter fullscreen for current tab
        const currentTabKey = getCurrentTabKey?.();
        if (currentTabKey) {
          enterFullscreen(currentTabKey);
        }
      }
    }
  }

  // Auto-manage keyboard listener
  let removeListener: (() => void) | null = null;

  if (autoManageKeyboard) {
    onMounted(() => {
      document.addEventListener("keydown", handleKeydown);
      removeListener = () => {
        document.removeEventListener("keydown", handleKeydown);
      };
    });

    onUnmounted(() => {
      removeListener?.();
    });
  }

  return {
    isFullscreen,
    fullscreenTabKey,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
}
