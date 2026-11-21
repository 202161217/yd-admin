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

function raf(): Promise<void> {
  return new Promise((r) => requestAnimationFrame(() => r(null)));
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

  test("mousemove updates only while dragging", async () => {
    const { handleStart, onUpdateMock } = setup();
    document.dispatchEvent(mouse("mousemove"));
    await raf();
    expect(onUpdateMock).not.toHaveBeenCalled();
    handleStart(mouse("mousedown"));
    document.dispatchEvent(mouse("mousemove"));
    await raf();
    expect(onUpdateMock).toHaveBeenCalledTimes(2);
  });

  test("同一帧内多次 mousemove 合帧为一次回调（latest-wins）", async () => {
    const { handleStart, onUpdateMock } = setup();
    handleStart(mouse("mousedown"));
    document.dispatchEvent(new MouseEvent("mousemove", { clientX: 10 }));
    document.dispatchEvent(new MouseEvent("mousemove", { clientX: 50 }));
    document.dispatchEvent(new MouseEvent("mousemove", { clientX: 90 }));
    await raf();
    expect(onUpdateMock).toHaveBeenCalledTimes(2); // mousedown 1 次 + 合帧 1 次
    expect(onUpdateMock.mock.calls[1]![0].clientX).toBe(90);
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
