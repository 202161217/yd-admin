/**
 * knowledge-graph 指针中断（pointercancel）修复测试。
 *
 * 系统手势（触摸板滚动、笔中断、来电）会发出 pointercancel 而不是 pointerup；
 * 三个拖拽交互（画布平移 / 圈选 / 实体节点拖拽）必须复位，否则状态卡死：
 * 平移卡 true → 之后悬停都平移；圈选卡 active → 矩形永远挂在画布上；
 * 节点拖拽卡 window 监听 → 卸载后仍响应指针。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, ref } from "vue";
import YdKnowledgeGraph from "../src/components/data-display/knowledge-graph/knowledge-graph.vue";
import { useCanvasEvents } from "../src/components/data-display/knowledge-graph/use-canvas-events";
import { useMarquee } from "../src/components/data-display/knowledge-graph/use-marquee";
import type { KnowledgeGraphData } from "../src/components/data-display/knowledge-graph/types";

afterEach(() => {
  document.body.innerHTML = "";
});

function pointerEvent(overrides: Partial<PointerEvent> = {}): PointerEvent {
  const target = document.createElement("div");
  return {
    pointerId: 1,
    pointerType: "mouse",
    button: 0,
    clientX: 10,
    clientY: 10,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    target,
    type: "pointerdown",
    ...overrides,
  } as unknown as PointerEvent;
}

function makeData(): KnowledgeGraphData {
  return {
    schema: {
      entityTypes: { person: { label: "人物", color: "#3b82f6" } },
      relationTypes: {},
    },
    entities: [
      { id: "u1", type: "person", label: "张三" },
      { id: "u2", type: "person", label: "李四" },
    ],
    relations: [],
  };
}

describe("use-canvas-events pointercancel", () => {
  test("cancel 复位 dragging，后续 move 不再平移", () => {
    const panBy = vi.fn();
    const svgRef = ref<SVGSVGElement | null>(null);
    const api = useCanvasEvents({
      svgRef,
      viewport: {
        zoomBy: vi.fn(),
        panBy,
        transform: ref({ scale: 1, x: 0, y: 0 }),
      } as never,
      zoomable: ref(true),
      pannable: ref(true),
    });

    api.handlePointerDown(pointerEvent());
    expect(api.dragging.value).toBe(true);

    api.handlePointerCancel(pointerEvent({ type: "pointercancel" }));
    expect(api.dragging.value).toBe(false);

    // 卡死场景回归：cancel 后悬停移动不再平移
    panBy.mockClear();
    api.handlePointerMove(pointerEvent({ clientX: 100, clientY: 100 }));
    expect(panBy).not.toHaveBeenCalled();
  });

  test("非拖拽状态下的 cancel 是 no-op", () => {
    const panBy = vi.fn();
    const svgRef = ref<SVGSVGElement | null>(null);
    const api = useCanvasEvents({
      svgRef,
      viewport: { zoomBy: vi.fn(), panBy, transform: ref({ scale: 1, x: 0, y: 0 }) } as never,
      zoomable: ref(true),
      pannable: ref(true),
    });
    expect(() => api.handlePointerCancel(pointerEvent({ type: "pointercancel" }))).not.toThrow();
  });
});

describe("use-marquee pointercancel", () => {
  function makeMarquee(enabled = true) {
    const svgRef = ref<SVGSVGElement | null>(
      document.createElementNS("http://www.w3.org/2000/svg", "svg"),
    );
    const onSelect = vi.fn();
    const marquee = useMarquee({
      svgRef,
      enabled: ref(enabled),
      transform: ref({ scale: 1, x: 0, y: 0 }),
      positions: ref({}),
      getSelectableIds: () => [],
      onSelect,
    });
    return { marquee, onSelect };
  }

  test("cancel 清除 active 与矩形，不触发 onSelect", () => {
    const { marquee, onSelect } = makeMarquee();
    expect(marquee.handlePointerDown(pointerEvent())).toBe(true);
    expect(marquee.active.value).toBe(true);

    marquee.cancel();
    expect(marquee.active.value).toBe(false);
    expect(marquee.rect.value).toBeNull();

    // 卡死场景回归：取消后 onCanvasClick 的抑制立即解除（画布点击应生效）
    marquee.handlePointerMove(pointerEvent({ type: "pointermove", clientX: 50, clientY: 50 }));
    expect(marquee.rect.value).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();
  });

  test("enabled=false 时 pointerdown 不启动圈选", () => {
    const { marquee } = makeMarquee(false);
    expect(marquee.handlePointerDown(pointerEvent())).toBe(false);
    expect(marquee.active.value).toBe(false);
  });
});

describe("knowledge-graph 实体拖拽 pointercancel", () => {
  test("pointercancel 摘除 window 拖拽监听，unmount 后无残留", async () => {
    const before = getEventListenersCount();
    const w = mount(YdKnowledgeGraph, { props: { data: makeData() } });
    await nextTick();

    // 起一次拖拽（pointerdown 在实体节点上）
    const node = w.find("[data-kg-node]");
    expect(node.exists()).toBe(true);
    const pd = new Event("pointerdown", { bubbles: true }) as unknown as PointerEvent;
    Object.defineProperties(pd, {
      pointerId: { value: 7 },
      pointerType: { value: "mouse" },
      button: { value: 0 },
      clientX: { value: 10 },
      clientY: { value: 10 },
    });
    pd.stopImmediatePropagation = () => {};
    node.element.dispatchEvent(pd);
    await nextTick();
    expect(getEventListenersCount()).toBeGreaterThan(before);

    // pointercancel：监听必须全部摘除
    const pc = new Event("pointercancel", { bubbles: true }) as unknown as PointerEvent;
    Object.defineProperties(pc, { pointerId: { value: 7 }, pointerType: { value: "mouse" } });
    window.dispatchEvent(pc);
    await nextTick();
    expect(getEventListenersCount()).toBe(before);

    // unmount 同样无残留（拖拽中卸载的路径）
    const pd2 = new Event("pointerdown", { bubbles: true }) as unknown as PointerEvent;
    Object.defineProperties(pd2, {
      pointerId: { value: 9 },
      pointerType: { value: "mouse" },
      button: { value: 0 },
      clientX: { value: 10 },
      clientY: { value: 10 },
    });
    pd2.stopImmediatePropagation = () => {};
    node.element.dispatchEvent(pd2);
    await nextTick();
    w.unmount();
    await nextTick();
    expect(getEventListenersCount()).toBe(before);
  });
});

/** 统计 window 上 pointermove/pointerup/pointercancel 监听总数（shim 维护） */
function getEventListenersCount(): number {
  const counts = (window as unknown as { __kgListenerShim?: Map<string, number> }).__kgListenerShim;
  if (!counts) return 0;
  // "all" 是 defineProperty 挂在 Map 实例上的汇总 getter，不是真实键
  return (counts as unknown as { all: number }).all;
}

// 在模块加载即装 shim：包装 add/removeEventListener 维护计数
(() => {
  const counts = new Map<string, number>();
  const tracked = new Set(["pointermove", "pointerup", "pointercancel"]);
  const origAdd = window.addEventListener.bind(window);
  const origRemove = window.removeEventListener.bind(window);
  window.addEventListener = function (
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ) {
    if (tracked.has(type)) {
      counts.set(type, (counts.get(type) ?? 0) + 1);
    }
    return origAdd(type, listener, options);
  } as typeof window.addEventListener;
  window.removeEventListener = function (
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | EventListenerOptions,
  ) {
    if (tracked.has(type)) {
      counts.set(type, Math.max(0, (counts.get(type) ?? 0) - 1));
    }
    return origRemove(type, listener, options);
  } as typeof window.removeEventListener;
  (window as unknown as { __kgListenerShim?: Map<string, number> }).__kgListenerShim = counts;
  // "all" 汇总
  Object.defineProperty(counts, "all", {
    get(this: Map<string, number>) {
      let sum = 0;
      for (const v of this.values()) sum += v;
      return sum;
    },
    configurable: true,
  });
})();
