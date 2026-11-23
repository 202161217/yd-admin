/**
 * YdModal 补充测试 — 覆盖 confirm/cancel 按钮、遮罩点击关闭、ESC 关闭、
 * header/footer/closable/teleport 渲染分支、width 数字转 px、defineExpose open/close。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdModal from "../src/components/feedback/modal/modal.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

function overlay() {
  return document.body.querySelector(".yd-modal-overlay") as HTMLElement;
}

function buttons() {
  return Array.from(document.body.querySelectorAll(".yd-modal-overlay button")) as HTMLElement[];
}

describe("YdModal (extra)", () => {
  test("confirm button emits confirm only", async () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: true, teleport: false },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    const confirmBtn = buttons().find((b) => b.textContent?.includes("确定"))!;
    confirmBtn.click();
    expect(wrapper.emitted("confirm")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
    wrapper.unmount();
  });

  test("cancel button emits cancel and update:modelValue false", async () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: true, teleport: false },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    const cancelBtn = buttons().find((b) => b.textContent?.includes("取消"))!;
    cancelBtn.click();
    expect(wrapper.emitted("cancel")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([false]);
    wrapper.unmount();
  });

  test("clicking mask closes when maskClosable is true", async () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: true, teleport: false, maskClosable: true },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    overlay().dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([false]);
    expect(wrapper.emitted("close")).toBeTruthy();
    wrapper.unmount();
  });

  test("clicking mask does not close when maskClosable is false", async () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: true, teleport: false, maskClosable: false },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    overlay().dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
    wrapper.unmount();
  });

  test("pressing Escape closes the modal", async () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: true, teleport: false },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    // happy-dom 不触发 Transition after-enter，而 document 级监听由 onAfterEnter
    // 注册 —— 手动补一次（等价于真实浏览器里动画结束后的状态）
    const internals = wrapper.vm.$ as unknown as {
      setupState: { onAfterEnterWrapped?: () => void };
    };
    internals.setupState.onAfterEnterWrapped?.();
    // Esc 由 use-overlay 的 trapFocus 在 document 上监听（焦点落在 body 时元素级收不到）
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([false]);
    wrapper.unmount();
  });

  test("hides header when showHeader is false", async () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: true, teleport: false, showHeader: false },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    expect(document.body.querySelector(".yd-modal__header")).toBeNull();
    wrapper.unmount();
  });

  test("hides footer when showFooter is false and no footer slot", async () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: true, teleport: false, showFooter: false },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    expect(document.body.querySelector(".yd-modal__footer")).toBeNull();
    wrapper.unmount();
  });

  test("hides close button when closable is false", async () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: true, teleport: false, closable: false },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    expect(document.body.querySelector(".yd-modal__close")).toBeNull();
    wrapper.unmount();
  });

  test("renders custom footer slot", async () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: true, teleport: false },
      slots: { footer: "<div class='custom-footer'>F</div>" },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    expect(document.body.querySelector(".custom-footer")).not.toBeNull();
    wrapper.unmount();
  });

  test("numeric width is applied as px", async () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: true, teleport: false, width: 400 },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    const modal = document.body.querySelector(".yd-modal") as HTMLElement;
    expect(modal.getAttribute("style")).toContain("400px");
    wrapper.unmount();
  });

  test("defineExpose open/close toggle visibility", async () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: false, teleport: false },
      attachTo: document.body,
    });
    wrapper.vm.open();
    await wrapper.vm.$nextTick();
    expect(document.body.querySelector(".yd-modal-overlay")).not.toBeNull();
    // 暴露方法必须回写 update:modelValue，否则父组件的 v-model 永远停在 false，
    // 之后父组件再写 false 不会触发 watch(modelValue)，弹窗无法关闭。
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([true]);
    wrapper.unmount();
  });

  test("defineExpose close() 在受控打开时回写 false", async () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: true, teleport: false },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
    wrapper.vm.close();
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([false]);
    wrapper.unmount();
  });

  test("teleport=false renders modal inside the component root", async () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: true, teleport: false },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".yd-modal-overlay").exists()).toBe(true);
    wrapper.unmount();
  });
});
