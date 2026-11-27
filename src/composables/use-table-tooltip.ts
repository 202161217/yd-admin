/**
 * useTableTooltip — Table cell overflow tooltip composable
 *
 * Manages tooltip state (content, visibility, position) for cells
 * that have overflow content, using throttled mouse event handling
 * to prevent layout thrashing on rapid mouse movement.
 */

import { ref, onUnmounted } from "vue";
import type { Ref } from "vue";
import { throttle } from "../utils/core";
import type { Column } from "../components/data-display/table/types.js";

export interface UseTableTooltipReturn {
  tooltipContent: Ref<string>;
  tooltipVisible: Ref<boolean>;
  tooltipStyle: Ref<Record<string, string>>;
  showCellTooltip: (event: MouseEvent, content: string) => void;
  hideCellTooltip: () => void;
  shouldShowTooltip: (col: Column) => boolean;
}

export function useTableTooltip(showOverflowTooltip: boolean): UseTableTooltipReturn {
  const tooltipContent = ref("");
  const tooltipVisible = ref(false);
  const tooltipStyle = ref<Record<string, string>>({});
  let _tooltipTimer: ReturnType<typeof setTimeout> | null = null;

  // Throttled tooltip position update - prevents layout thrashing on rapid mouse movement
  //
  // ⚠️ 必须在**同步阶段**取出 `event.currentTarget`，不能留给 throttle 里读：
  // throttle 把窗口期内的后续调用暂存到 `pendingArgs`，50ms 后由 trailing 补发，
  // 而按 DOM 规范事件派发一结束 `currentTarget` 就被置为 `null`。实测两种后果：
  // ① 只有一次调用但落在 trailing ⇒ `target` 为 null ⇒ 直接 return，tooltip 不显示；
  // ② 快速划过多个单元格 ⇒ 内容永远停在第一个，后续单元格的 tooltip 内容丢失。
  const _throttledUpdateTooltip = throttle((...args: unknown[]) => {
    const [target, content] = args as [HTMLElement, string];
    // Only show tooltip if content is actually overflowing
    if (target.scrollWidth <= target.clientWidth) return;
    // Clear previous pending show timer
    if (_tooltipTimer) {
      clearTimeout(_tooltipTimer);
      _tooltipTimer = null;
    }
    tooltipContent.value = String(content);
    const rect = target.getBoundingClientRect();
    tooltipStyle.value = {
      position: "fixed",
      top: `${rect.top - 8}px`,
      left: `${rect.left + rect.width / 2}px`,
      transform: "translate(-50%, -100%)",
      zIndex: "3000",
    };
    _tooltipTimer = setTimeout(() => {
      tooltipVisible.value = true;
      _tooltipTimer = null;
    }, 300);
  }, 50);

  function showCellTooltip(event: MouseEvent, content: string) {
    const target = event.currentTarget as HTMLElement | null;
    if (!target) return;
    _throttledUpdateTooltip(target, content);
  }

  function hideCellTooltip() {
    if (_tooltipTimer) {
      clearTimeout(_tooltipTimer);
      _tooltipTimer = null;
    }
    tooltipVisible.value = false;
  }

  function shouldShowTooltip(col: Column): boolean {
    return col.showOverflowTooltip ?? showOverflowTooltip;
  }

  onUnmounted(() => {
    if (_tooltipTimer) {
      clearTimeout(_tooltipTimer);
      _tooltipTimer = null;
    }
    // throttle 的 trailing 边缘会在 300ms 后重启一个 setTimeout，写已卸载组件的 ref
    _throttledUpdateTooltip.cancel();
  });

  return {
    tooltipContent,
    tooltipVisible,
    tooltipStyle,
    showCellTooltip,
    hideCellTooltip,
    shouldShowTooltip,
  };
}
