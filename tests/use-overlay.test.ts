/**
 * useOverlay 测试 — v-model 同步、滚动锁、遮罩/Esc 关闭、焦点捕获与陷阱。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { defineComponent, nextTick, ref } from "vue";
import { mount } from "@vue/test-utils";
import { useOverlay } from "../src/composables/use-overlay";

function mountOverlay(opts?: Record<string, unknown>) {
  const modelValue = ref(false);
  const update = vi.fn();
  const close = vi.fn();
  const open = vi.fn();
  const Comp = defineComponent({
    setup() {
      const api = useOverlay(modelValue, update, close, open, opts);
      return { ...api, modelValue };
    },
    template: `<div><button class="first">First</button><button class="last">Last</button></div>`,
  });
  const wrapper = mount(Comp, { attachTo: document.body });
  wrapper.vm.containerRef = wrapper.element;
  return { wrapper, update, close, open, modelValue };
}

afterEach(() => {
  document.body.style.overflow = "";
  document.body.innerHTML = "";
});

describe("useOverlay — visibility sync", () => {
  test("visibleValue mirrors modelValue", () => {
    const { wrapper } = mountOverlay();
    expect(wrapper.vm.visibleValue).toBe(false);
  });

  test("external model change updates visibleValue and locks body scroll", async () => {
    const { wrapper, modelValue } = mountOverlay();
    modelValue.value = true;
    await nextTick();
    expect(wrapper.vm.visibleValue).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");
    wrapper.vm.onAfterLeave();
  });
});

describe("useOverlay — close handlers", () => {
  test("handleClose emits update:false and close", () => {
    const { wrapper, update, close } = mountOverlay();
    wrapper.vm.handleClose();
    expect(wrapper.vm.visibleValue).toBe(false);
    expect(update).toHaveBeenCalledWith(false);
    expect(close).toHaveBeenCalled();
  });

  test("overlay click closes when maskClosable is true", async () => {
    const { wrapper, close } = mountOverlay();
    wrapper.vm.handleOverlayClick();
    expect(close).toHaveBeenCalled();
  });

  test("overlay click does not close when maskClosable is false", async () => {
    const { wrapper, close } = mountOverlay({ maskClosable: false });
    wrapper.vm.handleOverlayClick();
    expect(close).not.toHaveBeenCalled();
  });

  test("escape closes when escapeClosable is true", async () => {
    const { wrapper, close, modelValue } = mountOverlay({ escapeClosable: true });
    // Escape 只对「已打开」的层生效（层级栈按打开状态入栈）
    modelValue.value = true;
    await nextTick();
    wrapper.vm.handleEscape();
    expect(close).toHaveBeenCalled();
    // 卸载释放模块级滚动锁，避免污染后续用例
    wrapper.unmount();
  });

  test("escape does not close when escapeClosable is false", async () => {
    const { wrapper, close } = mountOverlay({ escapeClosable: false });
    wrapper.vm.handleEscape();
    expect(close).not.toHaveBeenCalled();
  });

  test("escapeClosable defaults to maskClosable", async () => {
    const masked = mountOverlay({ maskClosable: false });
    masked.modelValue.value = true;
    await nextTick();
    masked.wrapper.vm.handleEscape();
    expect(masked.close).not.toHaveBeenCalled();
    masked.wrapper.unmount();

    const unmasked = mountOverlay({ maskClosable: true });
    unmasked.modelValue.value = true;
    await nextTick();
    unmasked.wrapper.vm.handleEscape();
    expect(unmasked.close).toHaveBeenCalled();
    unmasked.wrapper.unmount();
  });
});

describe("useOverlay — focus management", () => {
  test("onAfterEnter focuses the first focusable and emits open", () => {
    const { wrapper, open } = mountOverlay();
    wrapper.vm.onAfterEnter();
    expect(document.activeElement?.classList.contains("first")).toBe(true);
    expect(open).toHaveBeenCalled();
  });

  test("onAfterEnter records previous focus and onAfterLeave restores it", () => {
    const { wrapper } = mountOverlay();
    const prev = document.activeElement;
    wrapper.vm.onAfterEnter();
    expect(wrapper.vm.previousFocus).toBeTruthy();
    wrapper.vm.onAfterLeave();
    expect(document.activeElement).toBe(prev);
  });

  test("tab trap wraps from last to first", async () => {
    const { wrapper } = mountOverlay();
    wrapper.vm.onAfterEnter();
    const buttons = wrapper.element.querySelectorAll("button");
    (buttons[1] as HTMLButtonElement).focus();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" }));
    expect(document.activeElement?.classList.contains("first")).toBe(true);
  });

  test("shift-tab trap wraps from first to last", async () => {
    const { wrapper } = mountOverlay();
    wrapper.vm.onAfterEnter();
    const buttons = wrapper.element.querySelectorAll("button");
    (buttons[0] as HTMLButtonElement).focus();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true }));
    expect(document.activeElement?.classList.contains("last")).toBe(true);
  });

  test("onAfterLeave releases the body scroll lock", async () => {
    const { wrapper, modelValue } = mountOverlay();
    modelValue.value = true;
    await nextTick();
    expect(document.body.style.overflow).toBe("hidden");
    wrapper.vm.onAfterLeave();
    expect(document.body.style.overflow).toBe("");
  });
});
