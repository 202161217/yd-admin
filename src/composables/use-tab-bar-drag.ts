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

  function handleDragEnd() {
    dragIndex.value = null;
    dragOverIndex.value = null;
    placeholderIndex.value = null;
    showInsertIndicator.value = false;
    insertIndicatorStyle.value = {};
    stopAutoScroll();
    emit("drag-end", { from: -1, to: -1, success: false });
  }

  function handleDrop(targetIndex: number) {
    const fromIndex = dragIndex.value;
    if (fromIndex === null || fromIndex === targetIndex) {
      handleDragEnd();
      return;
    }
    const tabs = [...mergedTabs.value];
    const [movedTab] = tabs.splice(fromIndex, 1);
    tabs.splice(targetIndex, 0, movedTab!);
    emit("reorder", { from: fromIndex, to: targetIndex, tabs, tab: movedTab! });
    emit("drag-end", { from: fromIndex, to: targetIndex, success: true });
    handleDragEnd();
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
    const isMovingRight = (dragIndex.value as number) < index;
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

  function handleTouchEnd(_event: TouchEvent) {
    if (!touchDragState.value.isDragging) return;
    const { startIndex, currentIndex } = touchDragState.value;
    if (startIndex !== -1 && currentIndex !== -1 && startIndex !== currentIndex) {
      handleDrop(currentIndex);
    } else {
      touchDragState.value = {
        isDragging: false,
        startIndex: -1,
        currentIndex: -1,
        startX: 0,
        startY: 0,
        currentX: 0,
      };
      dragIndex.value = null;
      placeholderIndex.value = null;
      showInsertIndicator.value = false;
      emit("drag-end", { from: -1, to: -1, success: false });
    }
    stopAutoScroll();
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
    stopAutoScroll,
  };
}
