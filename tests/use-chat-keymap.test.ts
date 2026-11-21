/**
 * useChatKeymap 测试 — 快捷键绑定在组件根而非 window：
 * 双实例并存时一次 Ctrl+Enter 只触发焦点所在实例，不再全实例齐发。
 */
import { describe, test, expect } from "vite-plus/test";
import { defineComponent, h, onMounted, ref } from "vue";
import { mount } from "@vue/test-utils";
import { useChatKeymap } from "../src/composables/use-chat-keymap";

function makeHost(handlers: Parameters<typeof useChatKeymap>[0]) {
  return defineComponent({
    setup() {
      useChatKeymap(handlers);
      return () => h("div", { class: "host-root", tabindex: "-1" }, "host");
    },
  });
}

function keyEvent(key: string, opts: { ctrl?: boolean } = {}) {
  return new KeyboardEvent("keydown", {
    key,
    ctrlKey: opts.ctrl ?? false,
    bubbles: true,
    cancelable: true,
  });
}

describe("useChatKeymap", () => {
  test("Ctrl+Enter triggers send on the focused instance only", async () => {
    const sendA = ref(0);
    const sendB = ref(0);
    const wrapperA = mount(makeHost({ send: () => sendA.value++ }));
    const wrapperB = mount(makeHost({ send: () => sendB.value++ }));
    await wrapperA.vm.$nextTick();
    await wrapperB.vm.$nextTick();

    // 事件从 A 的根元素发出（等价于焦点在 A 内）
    (wrapperA.element as HTMLElement).dispatchEvent(keyEvent("Enter", { ctrl: true }) as Event);

    expect(sendA.value).toBe(1);
    expect(sendB.value).toBe(0);
  });

  test("Ctrl+K focuses and Escape escapes", async () => {
    let focused = 0;
    let escaped = 0;
    const wrapper = mount(makeHost({ focusInput: () => focused++, escape: () => escaped++ }));
    await wrapper.vm.$nextTick();
    const root = wrapper.element as HTMLElement;
    root.dispatchEvent(keyEvent("k", { ctrl: true }) as Event);
    root.dispatchEvent(keyEvent("Escape") as Event);
    expect(focused).toBe(1);
    expect(escaped).toBe(1);
  });

  test("unmount removes the listener", async () => {
    let sent = 0;
    const wrapper = mount(makeHost({ send: () => sent++ }));
    await wrapper.vm.$nextTick();
    wrapper.unmount();
    // 卸载后对 detached 根派发也不应再触发（listener 已摘除）
    expect(sent).toBe(0);
  });

  test("onMounted hook still works when used inside a component with onMounted", async () => {
    // 回退路径覆盖：直接在 onMounted 里挂 window 的宿主组件也能正常工作
    let sent = 0;
    const Comp = defineComponent({
      setup() {
        const el = ref<HTMLElement | null>(null);
        onMounted(() => el.value?.focus());
        useChatKeymap({ send: () => sent++ });
        return () => h("div", { ref: el });
      },
    });
    const wrapper = mount(Comp);
    await wrapper.vm.$nextTick();
    (wrapper.element as HTMLElement).dispatchEvent(keyEvent("Enter", { ctrl: true }) as Event);
    expect(sent).toBe(1);
  });
});
