/**
 * 覆盖层「初始即打开」的滚动锁。
 *
 * `useOverlay` 的滚动锁只挂在 `watch(modelValue)` 上，而该 watch 没有 `immediate` ——
 * `visibleValue` 在 setup 里已取到初始值，锁却从未上过。于是同一个组件、同一个可见状态
 * 有两套行为：
 *
 * - `<YdModal :model-value="true">` 首帧 ⇒ 弹窗可见、**背景照常滚动**；
 * - `<YdModal :model-value="false">` 之后置 true ⇒ 弹窗可见、背景锁住。
 *
 * 消费者最常见的用法恰恰是「首帧就打开」（详情弹窗、路由直达的抽屉），
 * 因此这一条比「之后打开」更常被走到。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdModal from "../src/components/feedback/modal/modal.vue";
import YdDrawer from "../src/components/feedback/drawer/drawer.vue";

function overflow(): string {
  return document.body.style.overflow;
}

afterEach(() => {
  document.body.innerHTML = "";
  document.body.style.overflow = "";
});

describe("覆盖层 initial-open 的滚动锁", () => {
  test("baseline：挂载后由 false 置 true 会锁住（对照）", async () => {
    const w = mount(YdModal, {
      props: { modelValue: false },
      attachTo: document.body,
      slots: { default: "body" },
    });
    await nextTick();
    expect(overflow()).toBe("");

    await w.setProps({ modelValue: true });
    await nextTick();
    expect(overflow()).toBe("hidden");

    w.unmount();
    expect(overflow()).toBe("");
  });

  test("modal 首帧即 modelValue: true 也要锁住", async () => {
    const w = mount(YdModal, {
      props: { modelValue: true },
      attachTo: document.body,
      slots: { default: "body" },
    });
    await nextTick();
    expect(overflow()).toBe("hidden");

    w.unmount();
    // 首帧上锁必须与卸载解锁配对，否则 body 永久滚不动
    expect(overflow()).toBe("");
  });

  test("drawer 首帧即 modelValue: true 也要锁住", async () => {
    const w = mount(YdDrawer, {
      props: { modelValue: true },
      attachTo: document.body,
      slots: { default: "body" },
    });
    await nextTick();
    expect(overflow()).toBe("hidden");

    w.unmount();
    expect(overflow()).toBe("");
  });

  test("首帧为 false 时不锁（防止修复把「打开」误判成「总是锁」）", async () => {
    const w = mount(YdModal, {
      props: { modelValue: false },
      attachTo: document.body,
      slots: { default: "body" },
    });
    await nextTick();
    expect(overflow()).toBe("");
    w.unmount();
    expect(overflow()).toBe("");
  });
});

/**
 * 同一根因在生命周期上的第二个后果。
 *
 * `<Transition>` 未设 `appear` 时，**首帧渲染不播放 enter 过渡**，`@after-enter`
 * 一次都不触发（实测连 `before-enter` 都没有）。而 `open` 事件、焦点采集、
 * 焦点陷阱（Esc 处理挂在它的 document 监听上）全都只在 `onAfterEnter` 里 ——
 * 首帧打开的弹窗因此 Esc 无效、焦点留在 body、`open` 不触发，
 * 而「之后打开」的同一组件全都有。
 */
function pressEscape() {
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
}

describe("覆盖层 initial-open 的生命周期", () => {
  test("modal 首帧打开也会 emit open", async () => {
    const opened: number[] = [];
    const w = mount(YdModal, {
      props: { modelValue: true, onOpen: () => opened.push(1) },
      attachTo: document.body,
      slots: { default: "<button>x</button>" },
    });
    await nextTick();
    expect(opened.length).toBe(1);
    w.unmount();
  });

  test("modal 首帧打开时 Esc 能关闭（依赖 trapFocus 的 document 监听）", async () => {
    const w = mount(YdModal, {
      props: { modelValue: true },
      attachTo: document.body,
      slots: { default: "<button>x</button>" },
    });
    await nextTick();
    pressEscape();
    await nextTick();
    expect(w.emitted("update:modelValue")?.at(-1)).toEqual([false]);
    w.unmount();
  });

  test("drawer 首帧打开也会 emit open 且 Esc 能关闭", async () => {
    const opened: number[] = [];
    const w = mount(YdDrawer, {
      props: { modelValue: true, onOpen: () => opened.push(1) },
      attachTo: document.body,
      slots: { default: "<button>x</button>" },
    });
    await nextTick();
    expect(opened.length).toBe(1);
    pressEscape();
    await nextTick();
    expect(w.emitted("update:modelValue")?.at(-1)).toEqual([false]);
    w.unmount();
  });

  test("首帧为 false 时不 emit open（对照）", async () => {
    const opened: number[] = [];
    const w = mount(YdModal, {
      props: { modelValue: false, onOpen: () => opened.push(1) },
      attachTo: document.body,
    });
    await nextTick();
    expect(opened.length).toBe(0);
    w.unmount();
  });
});
