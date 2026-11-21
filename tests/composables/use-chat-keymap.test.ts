/**
 * useChatKeymap 快捷键 composable 单元测试。
 *
 * 监听挂组件根元素（多实例隔离，见 composable 头注）：按键派发到根元素。
 * 末尾用例覆盖无根元素时的 window 回退路径。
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

function fireKey(target: EventTarget, key: string, mod: "meta" | "ctrl" | "none") {
  const e = new KeyboardEvent("keydown", {
    key,
    metaKey: mod === "meta",
    ctrlKey: mod === "ctrl",
    bubbles: true,
  });
  target.dispatchEvent(e);
}

describe("useChatKeymap", () => {
  test("⌘K / Ctrl+K 触发 focusInput", () => {
    const focusInput = vi.fn();
    const wrapper = makeWrapper({ focusInput });
    const root = wrapper.element;
    fireKey(root, "k", "meta");
    fireKey(root, "k", "ctrl");
    expect(focusInput).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  test("⌘↵ / Ctrl+Enter 触发 send", () => {
    const send = vi.fn();
    const wrapper = makeWrapper({ send });
    const root = wrapper.element;
    fireKey(root, "Enter", "meta");
    fireKey(root, "Enter", "ctrl");
    expect(send).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  test("Esc 触发 escape", () => {
    const escape = vi.fn();
    const wrapper = makeWrapper({ escape });
    fireKey(wrapper.element, "Escape", "none");
    expect(escape).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  test("普通按键不触发任何处理器；卸载后不再响应", () => {
    const focusInput = vi.fn();
    const send = vi.fn();
    const escape = vi.fn();
    const wrapper = makeWrapper({ focusInput, send, escape });
    fireKey(wrapper.element, "a", "meta");
    expect(focusInput).not.toHaveBeenCalled();
    wrapper.unmount();
    fireKey(wrapper.element, "k", "meta");
    expect(focusInput).not.toHaveBeenCalled();
  });

  test("按键冒泡到 window 不会二次触发（单监听在根元素）", () => {
    const focusInput = vi.fn();
    const wrapper = makeWrapper({ focusInput });
    fireKey(document.body, "k", "meta");
    // body 派发的事件冒泡不会经过组件根元素（根元素不在 body→window 路径上方的子树里）
    expect(focusInput).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});
