/**
 * useDragSlider 测试 — 拖拽状态、document 级 mousemove/mouseup 订阅与卸载清理。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { useDragSlider } from "../src/composables/use-drag-slider";

function setup(onUpdate = vi.fn()) {
  const onUpdateMock = onUpdate;
  const slot = { start: null as unknown, dragging: false };
  const Comp = defineComponent({
    setup() {
      const { handleStart } = useDragSlider(onUpdateMock);
      slot.start = handleStart;
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  const handleStart = slot.start as (e: MouseEvent) => void;
  return { wrapper, handleStart, onUpdateMock };
}

function mouse(type: string): MouseEvent {
  return new MouseEvent(type, { clientX: 100 });
}

afterEach(() => {
  // 确保测试间不残留 document 级监听器
  document.onmousemove = null;
  document.onmouseup = null;
});

describe("useDragSlider", () => {
  test("handleStart marks dragging and calls onUpdate immediately", () => {
    const { handleStart, onUpdateMock } = setup();
    expect(onUpdateMock).not.toHaveBeenCalled();
    handleStart(mouse("mousedown"));
    expect(onUpdateMock).toHaveBeenCalledTimes(1);
  });

  test("mousemove updates only while dragging", () => {
    const { handleStart, onUpdateMock } = setup();
    document.dispatchEvent(mouse("mousemove"));
    expect(onUpdateMock).not.toHaveBeenCalled();
    handleStart(mouse("mousedown"));
    document.dispatchEvent(mouse("mousemove"));
    expect(onUpdateMock).toHaveBeenCalledTimes(2);
  });

  test("mouseup stops dragging and detaches listeners", () => {
    const { handleStart, onUpdateMock } = setup();
    handleStart(mouse("mousedown"));
    document.dispatchEvent(mouse("mouseup"));
    const callsAfterEnd = onUpdateMock.mock.calls.length;
    document.dispatchEvent(mouse("mousemove"));
    expect(onUpdateMock.mock.calls.length).toBe(callsAfterEnd);
  });

  test("unmount while dragging detaches document listeners", () => {
    const { wrapper, handleStart, onUpdateMock } = setup();
    handleStart(mouse("mousedown"));
    wrapper.unmount();
    const calls = onUpdateMock.mock.calls.length;
    document.dispatchEvent(mouse("mousemove"));
    document.dispatchEvent(mouse("mouseup"));
    expect(onUpdateMock.mock.calls.length).toBe(calls);
  });
});
