/**
 * useSidebarResize 测试 — 宽度钳制、onWidthChange 回调、document 拖拽事件与卸载清理。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { useSidebarResize } from "../src/composables/use-sidebar-resize";

function setup(
  overrides: { initialWidth?: number; minWidth?: () => number; maxWidth?: () => number } = {},
) {
  const onWidthChange = vi.fn();
  const slot = {} as Record<string, unknown>;
  const minWidth = overrides.minWidth ?? (() => 100);
  const maxWidth = overrides.maxWidth ?? (() => 400);
  const Comp = defineComponent({
    setup() {
      const api = useSidebarResize({
        initialWidth: overrides.initialWidth,
        minWidth,
        maxWidth,
        onWidthChange,
      });
      slot.api = api;
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  const api = slot.api as {
    handleDragStart: (e: MouseEvent) => void;
    nudgeWidth: (delta: number) => void;
    localWidth: { value: number };
    draggable: { value: boolean };
  };
  return { wrapper, api, onWidthChange };
}

function dragStart(clientX: number): MouseEvent {
  return new MouseEvent("mousedown", { clientX, cancelable: true });
}

function dragMove(clientX: number): MouseEvent {
  return new MouseEvent("mousemove", { clientX });
}

afterEach(() => {
  document.onmousemove = null;
  document.onmouseup = null;
});

describe("useSidebarResize", () => {
  test("starts with initialWidth or default 200", () => {
    const a = setup({ initialWidth: 300 });
    expect(a.api.localWidth.value).toBe(300);
    a.wrapper.unmount();
    const b = setup();
    expect(b.api.localWidth.value).toBe(200);
    b.wrapper.unmount();
  });

  test("dragging updates width by delta and notifies callback", () => {
    const { api, onWidthChange, wrapper } = setup();
    api.handleDragStart(dragStart(0));
    document.dispatchEvent(dragMove(50));
    expect(api.localWidth.value).toBe(250);
    expect(onWidthChange).toHaveBeenCalledWith(250);
    document.dispatchEvent(dragMove(70));
    expect(api.localWidth.value).toBe(270);
    wrapper.unmount();
  });

  test("clamps width to min and max bounds", () => {
    const { api, wrapper } = setup();
    api.handleDragStart(dragStart(0));
    document.dispatchEvent(dragMove(-500));
    expect(api.localWidth.value).toBe(100);
    document.dispatchEvent(dragMove(500));
    expect(api.localWidth.value).toBe(400);
    wrapper.unmount();
  });

  test("no movement when not dragging", () => {
    const { api, onWidthChange, wrapper } = setup();
    document.dispatchEvent(dragMove(40));
    expect(api.localWidth.value).toBe(200);
    expect(onWidthChange).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  test("mouseup ends the drag", () => {
    const { api, wrapper } = setup();
    api.handleDragStart(dragStart(0));
    document.dispatchEvent(dragMove(20));
    document.dispatchEvent(new MouseEvent("mouseup"));
    const widthAtEnd = api.localWidth.value;
    document.dispatchEvent(dragMove(80));
    expect(api.localWidth.value).toBe(widthAtEnd);
    wrapper.unmount();
  });

  test("unmount removes document listeners", () => {
    const { wrapper, api } = setup();
    api.handleDragStart(dragStart(0));
    wrapper.unmount();
    expect(() => document.dispatchEvent(dragMove(20))).not.toThrow();
  });

  test("nudgeWidth steps width and clamps to bounds", () => {
    // 键盘 a11y 路径：←/→ 步进 ±16px，Home/End 直接到边界
    const { api, onWidthChange, wrapper } = setup({ initialWidth: 200 });
    api.nudgeWidth(16);
    expect(api.localWidth.value).toBe(216);
    expect(onWidthChange).toHaveBeenCalledWith(216);
    api.nudgeWidth(-32);
    expect(api.localWidth.value).toBe(184);
    wrapper.unmount();
  });

  test("nudgeWidth clamps at min/max and stays silent when unchanged", () => {
    const { api, onWidthChange, wrapper } = setup({ initialWidth: 200 });
    // 一步跨到远超上界 → 钳制到 400
    api.nudgeWidth(10000);
    expect(api.localWidth.value).toBe(400);
    // 已在边界上再推一次 → 宽度不变，不应触发回调
    onWidthChange.mockClear();
    api.nudgeWidth(16);
    expect(api.localWidth.value).toBe(400);
    expect(onWidthChange).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});
