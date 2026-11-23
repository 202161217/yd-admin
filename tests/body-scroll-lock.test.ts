/**
 * useBodyScrollLock 的引用计数契约（客户端）。
 *
 * 多个覆盖层可能同时打开；各自直接写 `body.style.overflow` 时，先关的那个会把
 * 后关的那个「脚下的地」抽走。计数归零才真正解锁，且恢复的是首个锁之前的原值。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { defineComponent, h, nextTick, ref } from "vue";
import { mount } from "@vue/test-utils";
import {
  lockBodyScroll,
  unlockBodyScroll,
  useBodyScrollLock,
} from "../src/composables/use-body-scroll-lock";

function mountLocked(active = ref(true)) {
  return mount(
    defineComponent({
      setup() {
        useBodyScrollLock(active);
        return () => h("div");
      },
    }),
  );
}

describe("useBodyScrollLock", () => {
  afterEach(() => {
    document.body.style.overflow = "";
  });

  test("挂载即上锁，卸载即解锁", () => {
    const w = mountLocked();
    expect(document.body.style.overflow).toBe("hidden");
    w.unmount();
    expect(document.body.style.overflow).toBe("");
  });

  test("两个持锁者：先关的不解锁，归零才恢复", () => {
    const a = mountLocked();
    const b = mountLocked();
    expect(document.body.style.overflow).toBe("hidden");

    a.unmount();
    expect(document.body.style.overflow).toBe("hidden");

    b.unmount();
    expect(document.body.style.overflow).toBe("");
  });

  test("恢复首个锁之前的内联原值，而不是清空", () => {
    document.body.style.overflow = "auto";
    const w = mountLocked();
    expect(document.body.style.overflow).toBe("hidden");
    w.unmount();
    expect(document.body.style.overflow).toBe("auto");
  });

  test("active 往返翻转不会泄漏计数", async () => {
    const active = ref(false);
    const w = mountLocked(active);

    active.value = true;
    await nextTick();
    expect(document.body.style.overflow).toBe("hidden");

    active.value = false;
    await nextTick();
    expect(document.body.style.overflow).toBe("");

    active.value = true;
    await nextTick();
    expect(document.body.style.overflow).toBe("hidden");

    active.value = false;
    await nextTick();
    expect(document.body.style.overflow).toBe("");

    // watch 与 onBeforeUnmount 对同一个 false 各调一次，不应把计数压穿
    w.unmount();
    const other = mountLocked();
    expect(document.body.style.overflow).toBe("hidden");
    other.unmount();
    expect(document.body.style.overflow).toBe("");
  });

  test("unlock 多余调用是 no-op，不会压成负数", () => {
    unlockBodyScroll();
    unlockBodyScroll();
    lockBodyScroll();
    expect(document.body.style.overflow).toBe("hidden");
    unlockBodyScroll();
    expect(document.body.style.overflow).toBe("");
  });
});
