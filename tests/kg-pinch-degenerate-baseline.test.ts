/**
 * kg 双指捏合：起始间距为 0 时不得伪造基数。
 *
 * 缺陷形态：`pinchPrevDist = Math.hypot(...) || 1` 把「两指落在同一像素」的零基准
 * 替换成 1px，随后张开到 200px 就是 200 倍因子，经 `Math.min(maxZoom, 200)`
 * 直接落到缩放上限 —— 用户只是把双指放开，视图瞬间放大到最大。
 * 移动端把触点量化到同一像素时同样命中。
 *
 * 正确语义与 flow-chart 的同族实现一致：0 是「基准不可信」的哨兵，本次手势只平移。
 */
import { describe, expect, test, vi } from "vite-plus/test";
import { ref } from "vue";
import { useViewport } from "../src/components/data-display/knowledge-graph/use-viewport";
import { useCanvasEvents } from "../src/components/data-display/knowledge-graph/use-canvas-events";

function touchEvent(touches: Array<{ clientX: number; clientY: number }>): TouchEvent {
  return { touches, preventDefault: vi.fn() } as unknown as TouchEvent;
}

function makeHarness() {
  const viewport = useViewport();
  const svgRef = ref<SVGSVGElement | null>({
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
  } as unknown as SVGSVGElement);
  const api = useCanvasEvents({
    svgRef,
    viewport,
    zoomable: ref(true),
    pannable: ref(true),
  });
  return { viewport, api };
}

describe("knowledge-graph — 双指捏合的退化起点", () => {
  test("两指同点起手后张开：本次手势不缩放", () => {
    const h = makeHarness();
    h.api.handleTouchStart(
      touchEvent([
        { clientX: 150, clientY: 200 },
        { clientX: 150, clientY: 200 },
      ]),
    );
    h.api.handleTouchMove(
      touchEvent([
        { clientX: 50, clientY: 200 },
        { clientX: 250, clientY: 200 },
      ]),
    );
    expect(h.viewport.transform.value.scale).toBe(1);
    expect(Number.isFinite(h.viewport.transform.value.scale)).toBe(true);
  });

  test("同点起手后连续两帧张开：第二帧起以真实距离为基准，不再打满上限", () => {
    const h = makeHarness();
    h.api.handleTouchStart(
      touchEvent([
        { clientX: 150, clientY: 200 },
        { clientX: 150, clientY: 200 },
      ]),
    );
    // 第一帧：基准不可信 ⇒ 只记下新基准（100px），不缩放
    h.api.handleTouchMove(
      touchEvent([
        { clientX: 100, clientY: 200 },
        { clientX: 200, clientY: 200 },
      ]),
    );
    expect(h.viewport.transform.value.scale).toBe(1);
    // 第二帧：100px → 200px，比例 2 —— 这是真实比例，不是 200 倍
    h.api.handleTouchMove(
      touchEvent([
        { clientX: 50, clientY: 200 },
        { clientX: 250, clientY: 200 },
      ]),
    );
    expect(h.viewport.transform.value.scale).toBeCloseTo(2, 5);
  });

  test("对照：正常起手时第一帧就按真实比例缩放", () => {
    const h = makeHarness();
    h.api.handleTouchStart(
      touchEvent([
        { clientX: 100, clientY: 200 },
        { clientX: 200, clientY: 200 },
      ]),
    );
    h.api.handleTouchMove(
      touchEvent([
        { clientX: 50, clientY: 200 },
        { clientX: 250, clientY: 200 },
      ]),
    );
    expect(h.viewport.transform.value.scale).toBeCloseTo(2, 5);
  });

  test("对照：起点间距极小但非零时按真实比例缩放，不被夹到 1px 基准", () => {
    // 这条锁的是「另一种错误修法」：把基数夹到 1px。2px 起手张开到 4px 的真实
    // 比例是 2；夹到 1px 会算出 4。取不触顶的比例，两种实现才可区分。
    const h = makeHarness();
    h.api.handleTouchStart(
      touchEvent([
        { clientX: 100, clientY: 200 },
        { clientX: 102, clientY: 200 },
      ]),
    );
    h.api.handleTouchMove(
      touchEvent([
        { clientX: 99, clientY: 200 },
        { clientX: 103, clientY: 200 },
      ]),
    );
    expect(h.viewport.transform.value.scale).toBeCloseTo(2, 5);
  });

  test("手势中途两指重合：该帧只平移，不把缩放打到下限", () => {
    // 这一条单独锁 move 侧的 `dist > 0`：起点可信（100px ≥ 正数），但中途一帧
    // 两指重合。缺守卫时因子是 `0 / 100 = 0`，`clampScale(0)` 直接落到 minZoom 0.1
    // —— 视图在手势中途塌缩，下一帧又因基准为 0 跳到上限。
    const h = makeHarness();
    h.api.handleTouchStart(
      touchEvent([
        { clientX: 100, clientY: 200 },
        { clientX: 200, clientY: 200 },
      ]),
    );
    h.api.handleTouchMove(
      touchEvent([
        { clientX: 150, clientY: 200 },
        { clientX: 150, clientY: 200 },
      ]),
    );
    expect(h.viewport.transform.value.scale).toBe(1);
  });

  test("同点平移仍然生效（退化只跳过缩放，不冻结手势）", () => {
    const h = makeHarness();
    h.api.handleTouchStart(
      touchEvent([
        { clientX: 150, clientY: 200 },
        { clientX: 150, clientY: 200 },
      ]),
    );
    h.api.handleTouchMove(
      touchEvent([
        { clientX: 180, clientY: 220 },
        { clientX: 180, clientY: 220 },
      ]),
    );
    expect(h.viewport.transform.value.scale).toBe(1);
    expect(h.viewport.transform.value.x).toBeCloseTo(30, 5);
    expect(h.viewport.transform.value.y).toBeCloseTo(20, 5);
  });
});
