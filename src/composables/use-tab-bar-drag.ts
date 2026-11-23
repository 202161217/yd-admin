import { ref, shallowRef, onUnmounted } from "vue";
import type { Ref, ComputedRef } from "vue";
import type { TabItem } from "../types";

const AUTO_SCROLL_THRESHOLD = 50;
const AUTO_SCROLL_SPEED = 8;

interface TouchDragState {
  isDragging: boolean;
  startIndex: number;
  currentIndex: number;
  startX: number;
  startY: number;
  currentX: number;
}

type DragEmit = {
  (e: "drag-start", index: number, tab: TabItem): void;
  (e: "drag-end", payload: { from: number; to: number; success: boolean }): void;
  (e: "reorder", payload: { from: number; to: number; tabs: TabItem[]; tab: TabItem }): void;
};

export function useTabBarDrag(
  headerRef: Ref<HTMLElement | undefined>,
  navRef: Ref<HTMLElement | undefined>,
  mergedTabs: ComputedRef<TabItem[]>,
  emit: DragEmit,
) {
  // Drag state
  const dragIndex = shallowRef<number | null>(null);
  const dragOverIndex = shallowRef<number | null>(null);
  const placeholderIndex = ref<number | null>(null);
  const insertIndicatorStyle = ref<Record<string, string>>({});
  const showInsertIndicator = ref(false);

  // Touch drag state
  const touchDragState = ref<TouchDragState>({
    isDragging: false,
    startIndex: -1,
    currentIndex: -1,
    startX: 0,
    startY: 0,
    currentX: 0,
  });

  // Auto-scroll
  let autoScrollTimer: number | null = null;

  // ===== Drag & Drop =====
  function handleDragStart(index: number, event: DragEvent) {
    dragIndex.value = index;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", String(index));
    }
    emit("drag-start", index, mergedTabs.value[index]!);
    (event.target as HTMLElement).dataset.dragStart = String(event.clientX);
  }

  function handleDragOver(event: DragEvent, index: number) {
    dragOverIndex.value = index;
    if (dragIndex.value !== null && index !== dragIndex.value) {
      placeholderIndex.value = index > dragIndex.value ? index - 1 : index;
    }
    updateInsertIndicator(event, index);
    checkAutoScroll(event);
  }

  /** 清空全部拖拽态（不发事件、幂等） */
  function resetDragState() {
    dragIndex.value = null;
    dragOverIndex.value = null;
    placeholderIndex.value = null;
    showInsertIndicator.value = false;
    insertIndicatorStyle.value = {};
    stopAutoScroll();
  }

  /**
   * 拖拽结束（清状态 + 发失败事件）。
   *
   * 入口是原生 `dragend`，它在 `drop` 之后**必然再触发一次**。成功落点后状态已被
   * `handleDrop` 清空，此时不得再发一条 `success:false` —— 否则一次成功操作会连发
   * `true` → `false`（实测还叠加原生 `dragend` 共 3 条），消费者按 `drag-end`
   * 驱动的埋点/状态机会读到「成功了又失败」。故先记 `wasActive` 再做幂等早退。
   */
  function handleDragEnd() {
    const wasActive =
      dragIndex.value !== null ||
      dragOverIndex.value !== null ||
      placeholderIndex.value !== null ||
      showInsertIndicator.value;
    resetDragState();
    if (!wasActive) return;
    emit("drag-end", { from: -1, to: -1, success: false });
  }

  /**
   * 拖放落点确认。**一次 drop 只发一条 `drag-end`**：
   * - 有效落点 → `reorder` + `drag-end{from,to,success:true}`；
   * - 未开始 / 原地落下 → 只发 `drag-end{-1,-1,success:false}`（既有契约）。
   *
   * 关键点：两条路径都必须先清状态（`resetDragState`），这样浏览器随后**必然
   * 再触发的原生 `dragend`** 会走 `handleDragEnd` 的幂等早退、不再补发一条
   * `success:false`（修复前成功操作会连发 `true` → `false`）。
   */
  function handleDrop(targetIndex: number) {
    const fromIndex = dragIndex.value;
    if (fromIndex === null || fromIndex === targetIndex) {
      resetDragState();
      emit("drag-end", { from: -1, to: -1, success: false });
      return;
    }
    const tabs = [...mergedTabs.value];
    const [movedTab] = tabs.splice(fromIndex, 1);
    tabs.splice(targetIndex, 0, movedTab!);
    resetDragState();
    emit("reorder", { from: fromIndex, to: targetIndex, tabs, tab: movedTab! });
    emit("drag-end", { from: fromIndex, to: targetIndex, success: true });
  }

  function updateInsertIndicator(event: DragEvent, index: number) {
    if (!navRef.value || dragIndex.value === null) {
      showInsertIndicator.value = false;
      return;
    }
    const nav = navRef.value;
    const tabElements = nav.querySelectorAll("[data-key]") as NodeListOf<HTMLElement>;
    const targetTab = tabElements[index];
    if (!targetTab) {
      showInsertIndicator.value = false;
      return;
    }
    const rect = targetTab.getBoundingClientRect();
    const isMovingRight = dragIndex.value < index;
    showInsertIndicator.value = true;
    insertIndicatorStyle.value = {
      position: "fixed",
      left: isMovingRight ? `${rect.left - 2}px` : `${rect.right - 1}px`,
      top: `${rect.top + 4}px`,
      height: `${rect.height - 8}px`,
      width: "2px",
      background: "var(--yd-color-primary-500)",
      borderRadius: "1px",
      pointerEvents: "none",
      zIndex: "100",
      transition: "left var(--yd-transition-fast)",
    };
  }

  // ===== Auto Scroll =====
  function checkAutoScroll(event: DragEvent) {
    checkTouchAutoScroll(event.clientX);
  }

  function stopAutoScroll() {
    if (autoScrollTimer !== null) {
      clearInterval(autoScrollTimer);
      autoScrollTimer = null;
    }
  }

  function checkTouchAutoScroll(clientX: number) {
    if (!headerRef.value) return;
    const header = headerRef.value;
    const rect = header.getBoundingClientRect();
    stopAutoScroll();
    let scrollDirection: "left" | "right" | null = null;
    if (clientX < rect.left + AUTO_SCROLL_THRESHOLD) scrollDirection = "left";
    else if (clientX > rect.right - AUTO_SCROLL_THRESHOLD) scrollDirection = "right";
    if (scrollDirection) {
      autoScrollTimer = window.setInterval(() => {
        if (scrollDirection === "left") header.scrollLeft -= AUTO_SCROLL_SPEED;
        else header.scrollLeft += AUTO_SCROLL_SPEED;
      }, 16);
    }
  }

  // ===== Touch Drag =====
  function handleTouchStart(event: TouchEvent, index: number) {
    const touch = event.touches[0];
    if (!touch) return;
    touchDragState.value = {
      isDragging: true,
      startIndex: index,
      currentIndex: index,
      startX: touch.clientX,
      startY: touch.clientY,
      currentX: touch.clientX,
    };
    dragIndex.value = index;
    emit("drag-start", index, mergedTabs.value[index]!);
  }

  function handleTouchMove(event: TouchEvent, _index: number) {
    if (!touchDragState.value.isDragging) return;
    const touch = event.touches[0];
    if (!touch) return;
    const deltaX = touch.clientX - touchDragState.value.startX;
    const deltaY = Math.abs(touch.clientY - touchDragState.value.startY);
    if (Math.abs(deltaX) > 10 && deltaY < 20) {
      touchDragState.value.currentX = touch.clientX;
      const targetIndex = calculateTouchTargetIndex(touch.clientX);
      if (targetIndex !== touchDragState.value.currentIndex && targetIndex >= 0) {
        touchDragState.value.currentIndex = targetIndex;
        placeholderIndex.value = targetIndex;
        updateTouchInsertIndicator(targetIndex);
        checkTouchAutoScroll(touch.clientX);
      }
    }
  }

  /** 清空触摸拖拽态（不发事件） */
  function resetTouchDragState() {
    touchDragState.value = {
      isDragging: false,
      startIndex: -1,
      currentIndex: -1,
      startX: 0,
      startY: 0,
      currentX: 0,
    };
  }

  /**
   * 触摸手势收尾（正常结束 / 被打断共用）。
   *
   * ⚠️ 两条路径（`touchend` / `touchcancel`）都必须复位 `touchDragState`：
   * 旧实现里跨位置落下走的是 `handleDrop`，而 `handleDrop` 只清**鼠标**的
   * `dragIndex`，于是 `touchDragState.isDragging` 永远停在 `true` ——
   * `--touch-dragging` 类**永久留在全部标签上**（直到组件卸载），
   * 标签从此一直是半透明「拖拽中」的样子。
   *
   * `cancelled` 区分语义：取消时**不得**重排（位置未经用户确认）。
   */
  function finishTouchDrag(cancelled: boolean) {
    if (!touchDragState.value.isDragging) {
      stopAutoScroll();
      return;
    }
    const { startIndex, currentIndex } = touchDragState.value;
    const shouldReorder =
      !cancelled && startIndex !== -1 && currentIndex !== -1 && startIndex !== currentIndex;

    // 一次性清干净鼠标与触摸两套状态
    resetTouchDragState();
    resetDragState();

    if (!shouldReorder) {
      stopAutoScroll();
      emit("drag-end", { from: -1, to: -1, success: false });
      return;
    }

    const tabs = [...mergedTabs.value];
    const [movedTab] = tabs.splice(startIndex, 1);
    tabs.splice(currentIndex, 0, movedTab!);
    stopAutoScroll();
    emit("reorder", { from: startIndex, to: currentIndex, tabs, tab: movedTab! });
    emit("drag-end", { from: startIndex, to: currentIndex, success: true });
  }

  function handleTouchEnd(_event: TouchEvent) {
    finishTouchDrag(false);
  }

  /**
   * 手势被打断（来电、系统手势、浏览器接管滚动）时浏览器只发 `touchcancel`、
   * **不发 `touchend`**。
   *
   * 若只监听 `touchend`，此时 `autoScrollTimer` 完全没人停 —— 它是一个
   * **16ms 周期、无限循环**的 `setInterval`，会一直改 `header.scrollLeft`：
   * 手指早已离开，标签栏却自己往一个方向持续滑动，只有组件卸载才停。
   * 实测（fake timers）：cancel 后 320ms 又滑了 160px。
   *
   * 语义上取消 ≠ 正常结束：**不得**触发重排（位置未确认就重排是错的），
   * 只做状态复位 + 停止自动滚动 + 发出 `success:false` 的 `drag-end`。
   */
  function handleTouchCancel() {
    finishTouchDrag(true);
  }

  function calculateTouchTargetIndex(clientX: number): number {
    if (!navRef.value) return -1;
    const tabElements = navRef.value.querySelectorAll("[data-index]") as NodeListOf<HTMLElement>;
    for (let i = 0; i < tabElements.length; i++) {
      const rect = tabElements[i]!.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right) return i;
    }
    if (tabElements.length > 0 && clientX < tabElements[0]!.getBoundingClientRect().left) return 0;
    return tabElements.length - 1;
  }

  function updateTouchInsertIndicator(index: number) {
    if (!navRef.value) return;
    const tabElements = navRef.value.querySelectorAll("[data-index]") as NodeListOf<HTMLElement>;
    const targetTab = tabElements[index];
    if (!targetTab) return;
    const rect = targetTab.getBoundingClientRect();
    const isMovingRight = touchDragState.value.startIndex < index;
    showInsertIndicator.value = true;
    insertIndicatorStyle.value = {
      position: "fixed",
      left: isMovingRight ? `${rect.left - 2}px` : `${rect.right - 1}px`,
      top: `${rect.top + 4}px`,
      height: `${rect.height - 8}px`,
      width: "2px",
      background: "var(--yd-color-primary-500)",
      borderRadius: "1px",
      pointerEvents: "none",
      zIndex: "100",
    };
  }

  // Cleanup
  onUnmounted(() => {
    stopAutoScroll();
  });

  return {
    dragIndex,
    dragOverIndex,
    placeholderIndex,
    insertIndicatorStyle,
    showInsertIndicator,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
    handleDrop,
    touchDragState,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleTouchCancel,
    stopAutoScroll,
  };
}
