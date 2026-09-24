/**
 * YdConversation 测试 — 滚动按钮显隐、滚动到底部与 scroll 事件。
 *
 * 注意：requestAnimationFrame 需 stub 为「同步执行回调且返回 null」，
 * 否则组件内的 `rafId !== null` 节流守卫会在首次滚动后吞掉后续事件。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdConversation from "../src/components/base/conversation/conversation.vue";

function syncRaf() {
  vi.stubGlobal("requestAnimationFrame", (cb: () => void) => {
    cb();
    return null;
  });
}

const noTransition = { global: { stubs: { transition: false } } };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("YdConversation — rendering", () => {
  test("renders slot content", () => {
    const wrapper = mount(YdConversation, { slots: { default: "<p>msg</p>" } });
    expect(wrapper.find("p").text()).toBe("msg");
  });

  test("hides scroll button when at bottom", () => {
    const wrapper = mount(YdConversation, noTransition);
    expect(wrapper.find(".yd-conversation__scroll-btn").exists()).toBe(false);
  });
});

describe("YdConversation — scroll behavior", () => {
  function mountFar() {
    syncRaf();
    const wrapper = mount(YdConversation, {
      ...noTransition,
      slots: { default: "<p>msg</p>" },
    });
    const el = wrapper.element as HTMLElement;
    Object.defineProperty(el, "scrollHeight", { value: 1000, configurable: true });
    Object.defineProperty(el, "clientHeight", { value: 200, configurable: true });
    Object.defineProperty(el, "scrollTop", { value: 0, writable: true, configurable: true });
    return { wrapper, el };
  }

  test("shows scroll button when scrolled away from bottom", async () => {
    const { wrapper } = mountFar();
    await wrapper.trigger("scroll");
    expect(wrapper.find(".yd-conversation__scroll-btn").exists()).toBe(true);
  });

  test("clicking scroll button scrolls to bottom and hides button", async () => {
    const { wrapper, el } = mountFar();
    await wrapper.trigger("scroll");
    const btn = wrapper.find(".yd-conversation__scroll-btn");
    await btn.trigger("click");
    expect(el.scrollTop).toBe(1000);
    await wrapper.trigger("scroll");
    expect(wrapper.find(".yd-conversation__scroll-btn").exists()).toBe(false);
  });

  test("emits scroll event on every scroll", async () => {
    const { wrapper } = mountFar();
    await wrapper.trigger("scroll");
    await wrapper.trigger("scroll");
    expect(wrapper.emitted("scroll")?.length).toBe(2);
  });
});

describe("YdConversation — options", () => {
  test("hideScrollButton keeps button hidden even when not at bottom", async () => {
    syncRaf();
    const wrapper = mount(YdConversation, {
      ...noTransition,
      props: { hideScrollButton: true },
    });
    const el = wrapper.element as HTMLElement;
    Object.defineProperty(el, "scrollHeight", { value: 1000, configurable: true });
    Object.defineProperty(el, "clientHeight", { value: 200, configurable: true });
    Object.defineProperty(el, "scrollTop", { value: 0, writable: true, configurable: true });
    await wrapper.trigger("scroll");
    expect(wrapper.find(".yd-conversation__scroll-btn").exists()).toBe(false);
  });
});

describe("YdConversation — exposed api", () => {
  test("followIfAtBottom only scrolls when already at bottom", async () => {
    const wrapper = mount(YdConversation, noTransition);
    const el = wrapper.element as HTMLElement;
    Object.defineProperty(el, "scrollHeight", { value: 1000, configurable: true });
    Object.defineProperty(el, "clientHeight", { value: 200, configurable: true });
    Object.defineProperty(el, "scrollTop", { value: 0, writable: true, configurable: true });
    const vm = wrapper.vm as unknown as {
      followIfAtBottom: () => void;
      isAtBottom: { value: boolean };
    };
    // 距底部 800px：不跟随
    vm.followIfAtBottom();
    expect(el.scrollTop).toBe(0);
    // 距底部 0px：跟随滚动到底
    Object.defineProperty(el, "scrollTop", { value: 800, writable: true, configurable: true });
    vm.followIfAtBottom();
    expect(el.scrollTop).toBe(1000);
  });

  test("unmount cancels a pending rAF frame", async () => {
    vi.stubGlobal("requestAnimationFrame", () => 1);
    const cancelSpy = vi.fn();
    vi.stubGlobal("cancelAnimationFrame", cancelSpy);
    const wrapper = mount(YdConversation);
    await wrapper.trigger("scroll");
    wrapper.unmount();
    expect(cancelSpy).toHaveBeenCalledWith(1);
  });
});
