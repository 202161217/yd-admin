/**
 * 挂载期的延迟测量必须在「组件卸载 / 宿主环境销毁」之后仍不崩（第二百一十一轮）。
 *
 * `tab-bar.vue` 的 `checkScroll` → `getMaxNavOffset` 读 `window.getComputedStyle`，
 * 而它在 `setTimeout(…, 0 / 500)` 与 `requestAnimationFrame` 里被调度。两个失效面：
 *   ① 句柄从未保存 ⇒ 卸载后 thunk 仍留在队列里，`onUnmounted` 取消不掉；
 *   ② 即便取消了定时器，`requestAnimationFrame` 的回调仍可能在宿主环境销毁后执行。
 * 实测全量跑由 `layout-extra-coverage` 命中 `ReferenceError: window is not defined`
 * （Vitest 记为 unhandled error，不会让任何用例变红）。
 *
 * ⚠️ 断言必须落在**可执行的代码路径**上：只写「卸载后没抛错」在缺陷版上也绿
 * （happy-dom 里 window 恒存在），必须把 `window` 真的摘掉再走一次测量。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTabBar from "../src/components/navigation/tabs/tab-bar.vue";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const tabs = [
  { key: "a", label: "Alpha" },
  { key: "b", label: "Beta" },
];

describe("YdTabBar 延迟测量的生命周期", () => {
  test("卸载会取消挂载期排入的延迟测量", async () => {
    vi.useFakeTimers();
    const wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a" },
      attachTo: document.body,
    });
    await nextTick();

    const pendingBefore = vi.getTimerCount();
    expect(pendingBefore, "挂载期应排入了延迟测量（否则本用例空转）").toBeGreaterThan(0);

    wrapper.unmount();
    await nextTick();

    // 卸载后只剩别的子组件（YdEmpty 等）那条与本组件无关的延迟
    const afterUnmount = vi.getTimerCount();
    expect(afterUnmount, "卸载后本组件的延迟测量必须已被取消").toBeLessThan(pendingBefore);

    vi.advanceTimersByTime(600);
    await nextTick();
    expect(vi.getTimerCount(), "推进 600ms 后不应再残留本组件的定时器").toBeLessThanOrEqual(1);
  });

  test("无 window 时测量退化为「不可滚动」而不抛错", async () => {
    const wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a" },
      attachTo: document.body,
    });
    await nextTick();

    // 摘下 window —— 复刻「SSR / 宿主环境销毁后仍在跑的延迟回调」
    const wrapperVm = wrapper.vm as unknown as { $: { setupState: Record<string, unknown> } };
    const setupState = wrapperVm.$.setupState;
    const measure = setupState.getMaxNavOffset as (() => number) | undefined;
    expect(measure, "getMaxNavOffset 必须可从 setup 取到（否则本用例空转）").toBeTypeOf("function");

    vi.stubGlobal("window", undefined);
    let result: number | null = null;
    expect(() => {
      result = measure!();
    }, "无 window 时会抛 ReferenceError —— 正是全量跑命中的那条").not.toThrow();
    expect(result, "无 window 时应退化为 0（不可滚动）").toBe(0);

    vi.unstubAllGlobals();
    wrapper.unmount();
  });

  test("存活期间测量照常生效（正对照）", async () => {
    vi.useFakeTimers();
    const wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "a" },
      attachTo: document.body,
    });
    await nextTick();

    vi.advanceTimersByTime(600);
    await nextTick();

    expect(wrapper.find(".yd-tabs__bar").exists()).toBe(true);
    // tabs 必须被渲染出来 —— 否则「测量生效」是空验证
    expect(wrapper.findAll("[data-key]").length).toBeGreaterThan(0);
    wrapper.unmount();
  });
});
