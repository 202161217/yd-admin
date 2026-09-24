import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { usePopper } from "../src/composables/use-popper";
import { getSubscriptionCounts } from "../src/utils/event-registry";

function withSetup(factory: () => unknown) {
  let result: any;
  const Comp = defineComponent({
    setup() {
      result = factory();
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { api: result, wrapper };
}

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("usePopper — focus 触发", () => {
  test("focus in/out opens and closes", async () => {
    const { api } = withSetup(() => usePopper({ trigger: () => "focus", delay: () => 0 }));
    api.onFocusIn();
    await wait(0);
    expect(api.visible.value).toBe(true);
    api.onFocusOut();
    await wait(0);
    expect(api.visible.value).toBe(false);
  });

  test("focus handlers ignore non-focus triggers", () => {
    const { api } = withSetup(() => usePopper({ trigger: () => "hover", delay: () => 0 }));
    api.onFocusIn();
    expect(api.visible.value).toBe(false);
    api.onFocusOut();
    expect(api.visible.value).toBe(false);
  });
});

describe("usePopper — Escape 与点击外部", () => {
  test("Escape hides a visible popup", async () => {
    const { api } = withSetup(() => usePopper({ trigger: () => "click", delay: () => 0 }));
    api.setVisible(true);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await wait(0);
    expect(api.visible.value).toBe(false);
  });

  test("Escape does nothing when hidden", async () => {
    const { api } = withSetup(() => usePopper({ trigger: () => "click", delay: () => 0 }));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await wait(0);
    expect(api.visible.value).toBe(false);
  });

  test("click outside hides a visible click-trigger popup", async () => {
    const { api } = withSetup(() => usePopper({ trigger: () => "click", delay: () => 0 }));
    const outside = document.createElement("button");
    document.body.appendChild(outside);
    api.triggerRef.value = document.createElement("button");
    document.body.appendChild(api.triggerRef.value);
    api.setVisible(true);
    outside.click();
    await wait(0);
    expect(api.visible.value).toBe(false);
    outside.remove();
    api.triggerRef.value.remove();
  });

  test("click inside the trigger does not hide", async () => {
    const { api } = withSetup(() => usePopper({ trigger: () => "click", delay: () => 0 }));
    const trigger = document.createElement("button");
    api.triggerRef.value = trigger;
    document.body.appendChild(trigger);
    api.setVisible(true);
    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await wait(0);
    expect(api.visible.value).toBe(true);
    trigger.remove();
  });

  test("popup ref is excluded from click-outside detection", async () => {
    const { api } = withSetup(() =>
      usePopper({
        trigger: () => "click",
        delay: () => 0,
        excludePopupFromClickOutside: true,
      }),
    );
    const popup = document.createElement("div");
    api.popupRef.value = popup;
    document.body.appendChild(popup);
    api.setVisible(true);
    popup.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await wait(0);
    expect(api.visible.value).toBe(true);
    popup.remove();
  });
});

describe("usePopper — 滚动与重定位", () => {
  test("scroll with onScroll=close hides the popup", async () => {
    const { api } = withSetup(() => usePopper({ trigger: () => "click", onScroll: "close" }));
    api.setVisible(true);
    document.dispatchEvent(new Event("scroll"));
    await wait(0);
    expect(api.visible.value).toBe(false);
  });

  test("scroll while hidden does nothing", async () => {
    const { api } = withSetup(() => usePopper({ trigger: () => "click", onScroll: "close" }));
    document.dispatchEvent(new Event("scroll"));
    await wait(0);
    expect(api.visible.value).toBe(false);
  });

  test("scroll with default behavior repositions via rAF", () => {
    let rafCb: (() => void) | null = null;
    vi.stubGlobal("requestAnimationFrame", (cb: () => void) => {
      rafCb = cb;
      return 1;
    });
    const { api } = withSetup(() => usePopper({ trigger: () => "click" }));
    api.setVisible(true);
    document.dispatchEvent(new Event("scroll"));
    expect(api.repositionKey.value).toBe(0);
    rafCb!();
    expect(api.repositionKey.value).toBe(1);
  });

  test("resize repositions when repositionOnResize is enabled", () => {
    let rafCb: (() => void) | null = null;
    vi.stubGlobal("requestAnimationFrame", (cb: () => void) => {
      rafCb = cb;
      return 1;
    });
    const { api } = withSetup(() =>
      usePopper({ trigger: () => "click", repositionOnResize: true }),
    );
    api.setVisible(true);
    document.dispatchEvent(new Event("resize"));
    rafCb!();
    expect(api.repositionKey.value).toBe(1);
  });
});

describe("usePopper — 显隐控制", () => {
  test("toggle closes an open popup and opens a hidden one", async () => {
    const { api } = withSetup(() => usePopper({ trigger: () => "click", delay: () => 0 }));
    api.setVisible(true);
    api.toggle();
    expect(api.visible.value).toBe(false);
    api.toggle();
    await wait(0);
    expect(api.visible.value).toBe(true);
  });

  test("hide cancels a pending show delay", async () => {
    const { api } = withSetup(() => usePopper({ trigger: () => "hover", delay: () => 50 }));
    api.show();
    api.hide();
    await wait(60);
    expect(api.visible.value).toBe(false);
  });

  test("hide cancels a pending scheduleHide timer", async () => {
    const { api } = withSetup(() =>
      usePopper({ trigger: () => "hover", delay: () => 50, interactiveHover: true }),
    );
    api.onMouseEnter();
    await wait(60);
    api.onMouseLeave();
    api.hide();
    await wait(60);
    expect(api.visible.value).toBe(false);
  });

  test("onTriggerClick does nothing for non-click triggers", () => {
    const { api } = withSetup(() => usePopper({ trigger: () => "hover", delay: () => 0 }));
    api.onTriggerClick();
    expect(api.visible.value).toBe(false);
  });
});

describe("usePopper — 卸载清理", () => {
  test("unmount removes the registered global listeners", () => {
    const before = getSubscriptionCounts();
    const { wrapper } = withSetup(() => usePopper({ trigger: () => "click", delay: () => 0 }));
    const mounted = getSubscriptionCounts();
    expect(mounted.click).toBe(before.click + 1);
    expect(mounted.keydown).toBe(before.keydown + 1);
    expect(mounted.scroll).toBe(before.scroll + 1);
    wrapper.unmount();
    const after = getSubscriptionCounts();
    expect(after.click).toBe(before.click);
    expect(after.keydown).toBe(before.keydown);
    expect(after.scroll).toBe(before.scroll);
  });
});
