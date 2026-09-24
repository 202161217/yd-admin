import { onUnmounted, ref } from "vue";

export interface Toast {
  id: number;
  message: string;
  variant: "info" | "success" | "warning";
}

export interface ToastReturn {
  toasts: ReturnType<typeof ref<Toast[]>>;
  showToast: (message: string, variant?: Toast["variant"]) => void;
}

let toastIdCounter = 0;

export function useToast(): ToastReturn {
  const toasts = ref<Toast[]>([]);
  const timers = new Set<ReturnType<typeof setTimeout>>();

  function showToast(message: string, variant: Toast["variant"] = "info") {
    const id = ++toastIdCounter;
    toasts.value.push({ id, message, variant });
    const timer = setTimeout(() => {
      timers.delete(timer);
      toasts.value = toasts.value.filter((t) => t.id !== id);
    }, 2000);
    timers.add(timer);
  }

  onUnmounted(() => {
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
  });

  return {
    toasts,
    showToast,
  };
}
