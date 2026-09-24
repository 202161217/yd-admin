/**
 * YdModal 拖拽 + 全屏测试（P4.2）
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";

import YdModal from "../src/components/feedback/modal/modal.vue";

describe("YdModal draggable & fullscreen", () => {
  test("fullscreen applies fullscreen class and 100vw width", () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: true, title: "T", fullscreen: true, teleport: false },
    });
    expect(wrapper.find(".yd-modal--fullscreen").exists()).toBe(true);
    const modal = wrapper.find(".yd-modal");
    expect(modal.attributes("style")).toContain("100vw");
  });

  test("fullscreenable renders toggle button and toggles with event", async () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: true, title: "T", fullscreenable: true, teleport: false },
    });
    const toggle = wrapper.find(".yd-modal__fullscreen-toggle");
    expect(toggle.exists()).toBe(true);
    await toggle.trigger("click");
    expect(wrapper.emitted("update:fullscreen")![0]).toEqual([true]);
    expect(wrapper.find(".yd-modal--fullscreen").exists()).toBe(true);
    await toggle.trigger("click");
    expect(wrapper.emitted("update:fullscreen")![1]).toEqual([false]);
  });

  test("draggable header has move cursor class, disabled in fullscreen", async () => {
    const wrapper = mount(YdModal, {
      props: { modelValue: true, title: "T", draggable: true, teleport: false },
    });
    expect(wrapper.find(".yd-modal--draggable").exists()).toBe(true);
    // 直接驱动拖拽生命周期（happy-dom 的 document 级 mousemove 派发不可靠）
    const vm = wrapper.vm as any;
    vm.onDragStart({
      clientX: 100,
      clientY: 100,
      target: {},
      preventDefault: () => {},
    } as unknown as MouseEvent);
    vm.onDragMove({ clientX: 160, clientY: 130 } as MouseEvent);
    vm.onDragEnd();
    expect(vm.getDragOffset()).toEqual({ x: 60, y: 30 });
    await nextTick();
    expect(wrapper.find(".yd-modal").attributes("style")).toContain("translate(60px, 30px)");
    // 全屏后拖拽禁用：onDragStart 拒绝，offset 保持不变
    await wrapper.setProps({ fullscreen: true });
    vm.onDragStart({
      clientX: 0,
      clientY: 0,
      target: {},
      preventDefault: () => {},
    } as unknown as MouseEvent);
    vm.onDragMove({ clientX: 500, clientY: 500 } as MouseEvent);
    vm.onDragEnd();
    expect(vm.getDragOffset()).toEqual({ x: 60, y: 30 });
    expect(vm.getFullscreen()).toBe(true);
    // 通过全屏切换复位 offset 并双向同步（按钮 UI 行为已在上方用例覆盖）
    vm.toggleFullscreen();
    await nextTick();
    expect(vm.getDragOffset()).toEqual({ x: 0, y: 0 });
    expect(vm.getFullscreen()).toBe(false);
  });
});
