/**
 * YdMarkdown 的 `fullscreen` 是双向绑定 prop（文档同列 `update:fullscreen`）。
 * 原实现只在 onMounted 读一次，父组件后续把 `fullscreen` 改为 true 时
 * 既不进入全屏、也不挂 Esc 监听（弹层关不掉）。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { defineComponent, h, ref } from "vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";

function mountBound(initial: boolean) {
  const flag = ref(initial);
  const host = defineComponent({
    setup() {
      return () =>
        h(YdMarkdown, {
          modelValue: "# hi",
          fullscreen: flag.value,
          "onUpdate:fullscreen": (v: boolean) => (flag.value = v),
        });
    },
  });
  const w = mount(host, { attachTo: document.body });
  return { w, flag };
}

const isFullscreen = (w: ReturnType<typeof mount>) =>
  w.find(".yd-markdown").classes().includes("is-fullscreen");

describe("YdMarkdown fullscreen 双向绑定", () => {
  test("父组件把 fullscreen 改为 true → 进入全屏，Esc 退出并回传", async () => {
    const { w, flag } = mountBound(false);
    await flushPromises();
    expect(isFullscreen(w)).toBe(false);

    flag.value = true;
    await flushPromises();
    expect(isFullscreen(w)).toBe(true);

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await flushPromises();
    expect(isFullscreen(w)).toBe(false);
    expect(flag.value).toBe(false);

    w.unmount();
  });

  test("父组件把 fullscreen 改回 false → 退出全屏", async () => {
    const { w, flag } = mountBound(true);
    await flushPromises();
    expect(isFullscreen(w)).toBe(true);

    flag.value = false;
    await flushPromises();
    expect(isFullscreen(w)).toBe(false);

    w.unmount();
  });
});
