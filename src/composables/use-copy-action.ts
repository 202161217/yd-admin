import { onUnmounted, ref, type Ref } from "vue";
import { copyText } from "../utils/clipboard.js";

export interface UseCopyActionOptions {
  /** 复制成功后 `copied` 保持为 `true` 的时长（ms），默认 2000 */
  resetDelay?: number;
  /** 复制成功后的回调（通常用于 emit） */
  onCopied?: () => void;
}

export interface UseCopyActionResult {
  /** 是否处于「已复制」反馈态 */
  copied: Ref<boolean>;
  /** 执行复制；返回是否成功（失败不进入反馈态） */
  copy: (content: string) => Promise<boolean>;
}

/**
 * 复制到剪贴板 + 「已复制」反馈态（R11-2）
 *
 * 收敛 `YdFeedbackButtons` / `YdMessageActions` 各自内联的同一段逻辑：
 * - 仅在复制**成功**时进入反馈态（失败保持原状，避免误导）；
 * - `resetDelay` 后自动复位；
 * - 重复点击**重置**计时而非叠加（旧实现每次点击都新起一个定时器，
 *   连点两下会在第一个定时器到点时提前复位）；
 * - 卸载时清理计时器，避免在已卸载组件上写 ref。
 */
export function useCopyAction(options: UseCopyActionOptions = {}): UseCopyActionResult {
  const { resetDelay = 2000, onCopied } = options;
  const copied = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  function clearTimer(): void {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  }

  async function copy(content: string): Promise<boolean> {
    const ok = await copyText(content);
    if (!ok) return false;
    copied.value = true;
    onCopied?.();
    clearTimer();
    timer = setTimeout(() => {
      copied.value = false;
      timer = undefined;
    }, resetDelay);
    return true;
  }

  onUnmounted(clearTimer);

  return { copied, copy };
}
