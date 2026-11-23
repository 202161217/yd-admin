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
  const _throttledUpdateTooltip = throttle((...args: unknown[]) => {
    const [event, content] = args as [MouseEvent, string];
    const target = event.currentTarget as HTMLElement;
    if (!target) return;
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
    _throttledUpdateTooltip(event, content);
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
