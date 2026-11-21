import { onUnmounted, ref } from "vue";

/**
 * 拖拽更新合帧（latest-wins）：同一帧内的 N 次 mousemove 只回调一次
 * `onUpdate`，取最后一次位置。指针 move 可达 120Hz+，而回调里的
 * getBoundingClientRect + 状态写回 + emit 在节点多时是持续开销。
 *
 * mousedown 与 mouseup 的回调保持同步（起止必须立即生效）；
 * 卸载时取消未决帧并移除 document 监听。
 */
export function useDragSlider(onUpdate: (e: MouseEvent) => void) {
  const isDragging = ref(false);
  let pendingEvent: MouseEvent | null = null;
  let frame: number | null = null;

  function flush() {
    frame = null;
    if (!pendingEvent) return;
    const e = pendingEvent;
    pendingEvent = null;
    onUpdate(e);
  }

  function handleMove(e: MouseEvent) {
    if (!isDragging.value) return;
    pendingEvent = e;
    if (frame === null) frame = requestAnimationFrame(flush);
  }

  function handleStart(e: MouseEvent) {
    isDragging.value = true;
    onUpdate(e);
    document.addEventListener("mousemove", handleMove);
    document.addEventListener("mouseup", handleEnd);
  }

  function handleEnd() {
    isDragging.value = false;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    pendingEvent = null;
    document.removeEventListener("mousemove", handleMove);
    document.removeEventListener("mouseup", handleEnd);
  }

  onUnmounted(() => {
    if (isDragging.value) {
      handleEnd();
    }
  });

  return { handleStart, isDragging };
}
