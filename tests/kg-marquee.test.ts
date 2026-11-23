/**
 * useMarquee 拖拽圈选测试 — 命中、增量选择、指针取消，
 * 以及 handlePointerUp 的「是否真的拖动过」返回值（用于抑制随后的 click）。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";
import { useMarquee } from "../src/components/data-display/knowledge-graph/use-marquee";
import type { KgPositions } from "../src/components/data-display/knowledge-graph/types";

function fakeSvg(rect = { left: 0, top: 0, width: 400, height: 400 }, scale = 1): SVGSVGElement {
  // 恒等 CTM（按 scale 缩放）：clientToWorld 走 CTM 分支，避免 rect 兜底
  const ctm = { a: scale, b: 0, c: 0, d: scale, e: rect.left, f: rect.top };
  return {
    getScreenCTM: () => ctm,
    getBoundingClientRect: () => rect as DOMRect,
  } as unknown as SVGSVGElement;
}

function pointerEvent(init: {
  clientX: number;
  clientY: number;
  pointerId?: number;
  button?: number;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  target?: Element;
}): PointerEvent {
  const target = init.target ?? document.createElement("div");
  return {
    button: init.button ?? 0,
    clientX: init.clientX,
    clientY: init.clientY,
    pointerId: init.pointerId ?? 1,
    shiftKey: init.shiftKey ?? false,
    ctrlKey: init.ctrlKey ?? false,
    metaKey: false,
    target,
  } as unknown as PointerEvent;
}

function setup(options: { enabled?: boolean } = {}) {
  const svgRef = ref<SVGSVGElement | null>(fakeSvg());
  const enabled = ref(options.enabled ?? true);
  const transform = ref({ scale: 1, x: 0, y: 0 });
  const positions = ref<KgPositions>({
    a: { x: 10, y: 10 },
    b: { x: 300, y: 300 },
  });
  const onSelect = vi.fn();
  const api = useMarquee({
    svgRef,
    enabled,
    transform,
    positions: positions as never,
    getSelectableIds: () => ["a", "b"],
    onSelect,
  });
  return { api, enabled, onSelect, svgRef, positions };
}

describe("useMarquee — 基本流程", () => {
  test("拖动后松开按矩形命中实体并回调", () => {
    const { api, onSelect } = setup();
    expect(api.handlePointerDown(pointerEvent({ clientX: 0, clientY: 0 }))).toBe(true);
    expect(api.active.value).toBe(true);
    api.handlePointerMove(pointerEvent({ clientX: 50, clientY: 50 }));
    const moved = api.handlePointerUp(pointerEvent({ clientX: 50, clientY: 50 }));

    expect(moved).toBe(true);
    expect(api.active.value).toBe(false);
    expect(api.rect.value).toBeNull();
    expect(onSelect).toHaveBeenCalledWith(["a"], false);
  });

  test("shift/ctrl 为增量选择", () => {
    const { api, onSelect } = setup();
    api.handlePointerDown(pointerEvent({ clientX: 0, clientY: 0, shiftKey: true }));
    api.handlePointerMove(pointerEvent({ clientX: 400, clientY: 400 }));
    api.handlePointerUp(pointerEvent({ clientX: 400, clientY: 400 }));
    expect(onSelect).toHaveBeenCalledWith(["a", "b"], true);
  });

  test("非多选模式或非主键不启动", () => {
    const { api } = setup({ enabled: false });
    expect(api.handlePointerDown(pointerEvent({ clientX: 0, clientY: 0 }))).toBe(false);
    expect(api.active.value).toBe(false);

    const h2 = setup();
    expect(h2.api.handlePointerDown(pointerEvent({ clientX: 0, clientY: 0, button: 2 }))).toBe(
      false,
    );
    expect(h2.api.active.value).toBe(false);
  });

  test("按在实体节点上不启动圈选", () => {
    const { api } = setup();
    const node = document.createElement("div");
    node.setAttribute("data-kg-node", "");
    expect(api.handlePointerDown(pointerEvent({ clientX: 0, clientY: 0, target: node }))).toBe(
      false,
    );
    expect(api.active.value).toBe(false);
  });

  test("指针 id 不匹配时 move/up 被忽略", () => {
    const { api, onSelect } = setup();
    api.handlePointerDown(pointerEvent({ clientX: 0, clientY: 0, pointerId: 1 }));
    api.handlePointerMove(pointerEvent({ clientX: 100, clientY: 100, pointerId: 2 }));
    expect(api.rect.value).toEqual({ x0: 0, y0: 0, x1: 0, y1: 0 });

    expect(api.handlePointerUp(pointerEvent({ clientX: 100, clientY: 100, pointerId: 2 }))).toBe(
      false,
    );
    expect(api.active.value).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe("useMarquee — 是否拖动过的判定", () => {
  test("原地按下的 click 不算拖动，返回 false", () => {
    const { api } = setup();
    api.handlePointerDown(pointerEvent({ clientX: 100, clientY: 100 }));
    // pointerup 与 pointerdown 同点：浏览器随后会派发 click，应视为点击而非框选
    expect(api.handlePointerUp(pointerEvent({ clientX: 100, clientY: 100 }))).toBe(false);
  });

  test("亚像素抖动仍视为点击", () => {
    const { api } = setup();
    api.handlePointerDown(pointerEvent({ clientX: 100, clientY: 100 }));
    expect(api.handlePointerUp(pointerEvent({ clientX: 101, clientY: 101 }))).toBe(false);
  });

  test("拖动距离按屏幕像素判定，世界坐标被缩放时阈值不跟着变", () => {
    const { api, svgRef, positions } = setup();
    // CTM 放大 10 倍：5 屏幕像素只等于 0.5 世界单位，仍应判定为拖动
    svgRef.value = fakeSvg({ left: 0, top: 0, width: 400, height: 400 }, 10);
    positions.value = {
      a: { x: 0, y: 0 },
      b: { x: 100, y: 100 },
    };
    api.handlePointerDown(pointerEvent({ clientX: 0, clientY: 0 }));
    api.handlePointerMove(pointerEvent({ clientX: 5, clientY: 5 }));
    expect(api.handlePointerUp(pointerEvent({ clientX: 5, clientY: 5 }))).toBe(true);
    // 世界坐标里只移动了 0.5 单位，证明判定用的是屏幕距离
    expect(api.rect.value).toBeNull();
  });
});

describe("useMarquee — cancel", () => {
  test("cancel 复位状态且不回调", () => {
    const { api, onSelect } = setup();
    api.handlePointerDown(pointerEvent({ clientX: 0, clientY: 0 }));
    api.cancel();
    expect(api.active.value).toBe(false);
    expect(api.rect.value).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();
  });
});
