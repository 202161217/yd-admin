import { ref, onUnmounted } from "vue";
import { onEvent } from "../utils/event-registry";

export function useSidebarResize(options: {
  initialWidth?: number;
  minWidth: () => number;
  maxWidth: () => number;
  onWidthChange?: (width: number) => void;
}) {
  const draggable = ref(false);
  const localWidth = ref(options.initialWidth ?? 200);
  let startX = 0;
  let startWidth = 0;

  const unsubscribeMove = onEvent("mousemove", (e) => handleDragMove(e as MouseEvent));
  const unsubscribeUp = onEvent("mouseup", () => handleDragEnd());

  function handleDragStart(e: MouseEvent) {
    e.preventDefault();
    draggable.value = true;
    startX = e.clientX;
    startWidth = localWidth.value;
  }

  function handleDragMove(e: MouseEvent) {
    if (!draggable.value) return;
    const delta = e.clientX - startX;
    const newWidth = Math.max(options.minWidth(), Math.min(options.maxWidth(), startWidth + delta));
    localWidth.value = newWidth;
    options.onWidthChange?.(newWidth);
  }

  function handleDragEnd() {
    draggable.value = false;
  }

  /** 键盘调整宽度（a11y：拖拽手柄可聚焦，←/→ 步进，Home/End 到边界） */
  function nudgeWidth(delta: number) {
    const newWidth = Math.max(
      options.minWidth(),
      Math.min(options.maxWidth(), localWidth.value + delta),
    );
    if (newWidth === localWidth.value) return;
    localWidth.value = newWidth;
    options.onWidthChange?.(newWidth);
  }

  onUnmounted(() => {
    unsubscribeMove();
    unsubscribeUp();
  });

  return { draggable, localWidth, handleDragStart, nudgeWidth };
}
