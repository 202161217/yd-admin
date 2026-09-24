/**
 * useCopyAction 组合式测试（R11-2）
 *
 * 覆盖 R11-2 收敛出的共享复制逻辑，含相对旧实现的改进：
 * 重复点击**重置**计时而非叠加定时器、卸载时清理计时器。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { defineComponent, h } from "vue";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { useCopyAction } from "../src/composables/use-copy-action";

function stubClipboardOk() {
  vi.stubGlobal("navigator", { clipboard: { writeText: async () => {} } });
}

function stubClipboardFail() {
  vi.stubGlobal("navigator", {
    clipboard: { writeText: () => Promise.reject(new Error("denied")) },
  });
  document.execCommand = vi.fn<() => boolean>(() => false);
}

function mountHarness(options: { resetDelay?: number } = {}) {
  const copiedCalls: string[] = [];
  const Harness = defineComponent({
    setup() {
      const { copied, copy } = useCopyAction({
        ...options,
        onCopied: () => copiedCalls.push("copied"),
      });
      return () =>
        h(
          "button",
          {
            "data-copied": String(copied.value),
            onClick: () => void copy("payload"),
          },
          "go",
        );
    },
  });
  return { wrapper: mount(Harness), copiedCalls };
}

function isCopied(wrapper: VueWrapper): boolean {
  return wrapper.find("button").attributes("data-copied") === "true";
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("useCopyAction", () => {
  test("复制成功后进入 copied 态并触发 onCopied", async () => {
    stubClipboardOk();
    const { wrapper, copiedCalls } = mountHarness();
    await wrapper.find("button").trigger("click");
    await flushPromises();
    expect(isCopied(wrapper)).toBe(true);
    expect(copiedCalls).toEqual(["copied"]);
  });

  test("复制失败时不进入 copied 态、不触发 onCopied", async () => {
    stubClipboardFail();
    const { wrapper, copiedCalls } = mountHarness();
    await wrapper.find("button").trigger("click");
    await flushPromises();
    expect(isCopied(wrapper)).toBe(false);
    expect(copiedCalls).toEqual([]);
  });

  test("resetDelay 后自动复位", async () => {
    vi.useFakeTimers();
    stubClipboardOk();
    const { wrapper } = mountHarness({ resetDelay: 500 });
    await wrapper.find("button").trigger("click");
    await flushPromises();
    expect(isCopied(wrapper)).toBe(true);
    await vi.advanceTimersByTimeAsync(500);
    expect(isCopied(wrapper)).toBe(false);
  });

  test("重复点击重置计时而非叠加（旧实现会提前复位）", async () => {
    vi.useFakeTimers();
    stubClipboardOk();
    const { wrapper } = mountHarness({ resetDelay: 500 });
    const btn = wrapper.find("button");

    await btn.trigger("click");
    await flushPromises();
    await vi.advanceTimersByTimeAsync(300);
    // 第二次点击：重新计时
    await btn.trigger("click");
    await flushPromises();
    // 距第一次点击已 600ms，若计时器叠加则此处已被复位
    await vi.advanceTimersByTimeAsync(300);
    expect(isCopied(wrapper)).toBe(true);
    // 距第二次点击满 500ms 后才复位
    await vi.advanceTimersByTimeAsync(200);
    expect(isCopied(wrapper)).toBe(false);
  });

  test("卸载时清理计时器", async () => {
    vi.useFakeTimers();
    stubClipboardOk();
    const { wrapper } = mountHarness({ resetDelay: 500 });
    await wrapper.find("button").trigger("click");
    await flushPromises();
    const clearSpy = vi.spyOn(globalThis, "clearTimeout");
    wrapper.unmount();
    expect(clearSpy).toHaveBeenCalled();
    clearSpy.mockRestore();
  });
});
