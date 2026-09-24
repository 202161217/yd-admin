/**
 * use-toast 测试 — 通知入队、自动过期与卸载清理。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, ref } from "vue";
import { useToast } from "../src/components/data-display/flow-chart/use-toast";

function makeHost() {
  const toasts = ref<{ id: number; message: string; variant: string }[]>([]);
  let showToast: (message: string, variant?: "info" | "success" | "warning") => void = () => {};
  const Host = defineComponent({
    setup() {
      const api = useToast();
      toasts.value = api.toasts.value;
      showToast = api.showToast;
      return { api };
    },
    render: () => null,
  });
  const wrapper = mount(Host);
  return { wrapper, toasts, getShowToast: () => showToast };
}

describe("useToast", () => {
  test("shows toasts with incrementing ids and default variant", () => {
    const host = makeHost();
    host.getShowToast()("hello");
    host.getShowToast()("world", "success");
    expect(host.wrapper.vm.api.toasts.value).toEqual([
      { id: 1, message: "hello", variant: "info" },
      { id: 2, message: "world", variant: "success" },
    ]);
    host.wrapper.unmount();
  });

  test("auto-removes toasts after 2000ms", () => {
    vi.useFakeTimers();
    const host = makeHost();
    host.getShowToast()("temp");

    vi.advanceTimersByTime(1999);
    expect(host.wrapper.vm.api.toasts.value).toHaveLength(1);

    vi.advanceTimersByTime(1);
    expect(host.wrapper.vm.api.toasts.value).toHaveLength(0);
    host.wrapper.unmount();
    vi.useRealTimers();
  });

  test("unmount clears pending timers", () => {
    vi.useFakeTimers();
    const host = makeHost();
    host.getShowToast()("sticky");

    host.wrapper.unmount();
    vi.advanceTimersByTime(5000);
    expect(host.wrapper.vm.api.toasts.value).toHaveLength(1);
    vi.useRealTimers();
  });
});
