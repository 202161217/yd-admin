/**
 * useChatKeymap 快捷键 composable 单元测试。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { useChatKeymap } from "../../src/composables/use-chat-keymap";

function makeWrapper(handlers: {
  focusInput?: () => void;
  send?: () => void;
  escape?: () => void;
}) {
  const Comp = defineComponent({
    setup() {
      useChatKeymap(handlers);
      return () => h("div", "x");
    },
  });
  return mount(Comp);
}

function fireKey(key: string, mod: "meta" | "ctrl" | "none") {
  const e = new KeyboardEvent("keydown", {
    key,
    metaKey: mod === "meta",
    ctrlKey: mod === "ctrl",
    bubbles: true,
  });
  window.dispatchEvent(e);
}

describe("useChatKeymap", () => {
  test("⌘K / Ctrl+K 触发 focusInput", () => {
    const focusInput = vi.fn();
    const wrapper = makeWrapper({ focusInput });
    fireKey("k", "meta");
    fireKey("k", "ctrl");
    expect(focusInput).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  test("⌘↵ / Ctrl+Enter 触发 send", () => {
    const send = vi.fn();
    const wrapper = makeWrapper({ send });
    fireKey("Enter", "meta");
    fireKey("Enter", "ctrl");
    expect(send).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  test("Esc 触发 escape", () => {
    const escape = vi.fn();
    const wrapper = makeWrapper({ escape });
    fireKey("Escape", "none");
    expect(escape).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  test("普通按键不触发任何处理器；卸载后不再响应", () => {
    const focusInput = vi.fn();
    const send = vi.fn();
    const escape = vi.fn();
    const wrapper = makeWrapper({ focusInput, send, escape });
    fireKey("a", "meta");
    expect(focusInput).not.toHaveBeenCalled();
    wrapper.unmount();
    fireKey("k", "meta");
    expect(focusInput).not.toHaveBeenCalled();
  });
});
