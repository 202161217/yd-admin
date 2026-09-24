import { onUnmounted, ref } from "vue";

export function useDragSlider(onUpdate: (e: MouseEvent) => void) {
  const isDragging = ref(false);

  function handleStart(e: MouseEvent) {
    isDragging.value = true;
    onUpdate(e);
    document.addEventListener("mousemove", handleMove);
    document.addEventListener("mouseup", handleEnd);
  }

  function handleMove(e: MouseEvent) {
    if (isDragging.value) {
      onUpdate(e);
    }
  }

  function handleEnd() {
    isDragging.value = false;
    document.removeEventListener("mousemove", handleMove);
    document.removeEventListener("mouseup", handleEnd);
  }

  onUnmounted(() => {
    if (isDragging.value) {
      document.removeEventListener("mousemove", handleMove);
      document.removeEventListener("mouseup", handleEnd);
      isDragging.value = false;
    }
  });

  return { handleStart, isDragging };
}
