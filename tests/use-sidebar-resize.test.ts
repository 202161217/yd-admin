/**
 * useSidebarResize 测试 — 宽度钳制、onWidthChange 回调、document 拖拽事件与卸载清理。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import {
  useSidebarResize,
  normalizeWidthBounds,
  MAX_SIDEBAR_WIDTH,
} from "../src/composables/use-sidebar-resize";
import { getActiveListenerCount } from "../src/utils/event-registry";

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

  test("document listeners only exist while dragging (idle = zero subscriptions)", () => {
    // 空闲时不订阅 document：mousemove/mouseup 只在拖拽期间挂上
    const before = getActiveListenerCount();
    const { api, wrapper } = setup();
    expect(getActiveListenerCount()).toBe(before);
    api.handleDragStart(dragStart(0));
    expect(getActiveListenerCount()).toBeGreaterThan(before);
    document.dispatchEvent(new MouseEvent("mouseup"));
    expect(getActiveListenerCount()).toBe(before);
    wrapper.unmount();
    expect(getActiveListenerCount()).toBe(before);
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

/**
 * 退化输入：`minWidth` / `maxWidth` / `expandedWidth` 都是消费者可传的 prop。
 *
 * 旧实现用 `Math.max(min, Math.min(max, x))` —— 它能处理「越界」但处理不了：
 *  - `NaN`（两个 Math 调用都原样返回 NaN → `width: NaNpx`、`aria-valuenow="NaN"`）
 *  - `min > max`（结果恒为 min，高于 max → `aria-valuenow > aria-valuemax`）
 *  - 负数（`width: -50px`，浏览器丢弃整条声明）
 */
describe("useSidebarResize — 退化输入", () => {
  test("initialWidth 低于 min 时被夹到 min（而不是保留原值）", () => {
    const { api, wrapper } = setup({ initialWidth: 20 }); // min=100
    expect(api.localWidth.value).toBe(100);
    wrapper.unmount();
  });

  test("initialWidth 高于 max 时被夹到 max", () => {
    const { api, wrapper } = setup({ initialWidth: 9999 }); // max=400
    expect(api.localWidth.value).toBe(400);
    wrapper.unmount();
  });

  test("initialWidth 为负或 NaN 时落到 min", () => {
    const neg = setup({ initialWidth: -50 });
    expect(neg.api.localWidth.value).toBe(100);
    neg.wrapper.unmount();

    const nan = setup({ initialWidth: Number.NaN });
    expect(nan.api.localWidth.value).toBe(100);
    nan.wrapper.unmount();
  });

  test("min > max（传反）时结果落在交换后的区间内", () => {
    const { api, onWidthChange, wrapper } = setup({
      initialWidth: 300,
      minWidth: () => 400,
      maxWidth: () => 200,
    });
    // 交换后 [200, 400]，300 在区间内
    expect(api.localWidth.value).toBe(300);
    api.nudgeWidth(10000);
    expect(api.localWidth.value).toBe(400);
    api.nudgeWidth(-10000);
    expect(api.localWidth.value).toBe(200);
    expect(onWidthChange).toHaveBeenCalledWith(200);
    wrapper.unmount();
  });

  test("min/max 为 NaN 时边界退化为 [0, MAX_SIDEBAR_WIDTH]，宽度保持有限", () => {
    const { api, wrapper } = setup({
      initialWidth: 200,
      minWidth: () => Number.NaN,
      maxWidth: () => Number.NaN,
    });
    // NaN 边界归一成 [0, MAX]：200 落在这个区间内，保持不变（不是被压到 0）
    expect(api.localWidth.value).toBe(200);
    api.nudgeWidth(MAX_SIDEBAR_WIDTH * 2);
    expect(api.localWidth.value).toBe(MAX_SIDEBAR_WIDTH);
    wrapper.unmount();
  });

  test("nudgeWidth 的 delta 为 NaN 时不污染宽度", () => {
    const { api, onWidthChange, wrapper } = setup({ initialWidth: 200 });
    api.nudgeWidth(Number.NaN);
    expect(api.localWidth.value).toBe(200);
    expect(onWidthChange).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  test("normalizeWidthBounds 导出且口径一致", () => {
    expect(normalizeWidthBounds(160, 480)).toEqual([160, 480]);
    // min > max → 交换
    expect(normalizeWidthBounds(400, 200)).toEqual([200, 400]);
    // NaN → min 0 / max 有限兜底（aria-valuemax="Infinity" 不是合法 ARIA 值）
    expect(normalizeWidthBounds(Number.NaN, Number.NaN)).toEqual([0, MAX_SIDEBAR_WIDTH]);
    // 负 min → 0
    expect(normalizeWidthBounds(-50, 480)).toEqual([0, 480]);
  });
});
