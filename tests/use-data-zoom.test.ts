/**
 * use-data-zoom 测试 — 程序化缩放、重置、可见范围与拖拽刷选。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import { useDataZoom } from "../src/components/data-display/chart/composables/use-data-zoom";

describe("useDataZoom", () => {
  test("defaults reflect empty range", () => {
    const api = useDataZoom();
    expect(api.visibleRange.value).toEqual({ start: 0, end: 0 });
    expect(api.visibleCount.value).toBe(0);
    expect(api.isZoomed.value).toBe(false);
    expect(api.getDragRect()).toBeNull();
  });

  test("zoomTo clamps to total count and min span", () => {
    const total = ref(100);
    const api = useDataZoom({ totalCount: total });
    api.zoomTo(10, 30);
    expect(api.startIndex.value).toBe(10);
    expect(api.endIndex.value).toBe(30);
    expect(api.visibleCount.value).toBe(20);
    expect(api.isZoomed.value).toBe(true);

    api.zoomTo(40, 100);
    expect(api.endIndex.value).toBe(100);
    expect(api.startIndex.value).toBe(40);
  });

  test("zoomTo enforces min span", () => {
    const total = ref(100);
    const api = useDataZoom({ totalCount: total, minSpan: 5 });
    api.zoomTo(10, 12);
    expect(api.startIndex.value).toBe(10);
    expect(api.endIndex.value).toBe(15);
  });

  test("zoomTo clamps beyond-bounds ranges to the span", () => {
    const total = ref(50);
    const api = useDataZoom({ totalCount: total });
    api.zoomTo(40, 200);
    // span 160 → clampedEnd 50 → clampedStart 0
    expect(api.endIndex.value).toBe(50);
    expect(api.startIndex.value).toBe(0);

    api.zoomTo(-10, 20);
    // span 30 → clampedEnd 20 → clampedStart 0
    expect(api.startIndex.value).toBe(0);
    expect(api.endIndex.value).toBe(20);
  });

  test("reset restores full range", () => {
    const total = ref(100);
    const api = useDataZoom({ totalCount: total });
    api.zoomTo(10, 30);
    api.reset();
    expect(api.startIndex.value).toBe(0);
    expect(api.endIndex.value).toBe(100);
    expect(api.isZoomed.value).toBe(false);
  });

  test("zoomTo with reversed range collapses to min span", () => {
    const total = ref(100);
    const api = useDataZoom({ totalCount: total });
    api.zoomTo(20, 10);
    // span = max(2, -10) = 2 → start stays 20, end 22
    expect(api.visibleRange.value).toEqual({ start: 20, end: 22 });
    expect(api.visibleCount.value).toBe(2);
  });

  test("brush flow computes drag rect and zooms on release", () => {
    const total = ref(100);
    const api = useDataZoom({ totalCount: total });
    api.brushStart(100);
    expect(api.getDragRect()).toEqual({ x: 100, width: 0 });

    api.brushMove(300);
    expect(api.getDragRect()).toEqual({ x: 100, width: 200 });

    api.brushEnd(400);
    expect(api.getDragRect()).toBeNull();
    // ratioStart 0.25 → 25, ratioEnd 0.75 → 75
    expect(api.startIndex.value).toBe(25);
    expect(api.endIndex.value).toBe(75);
  });

  test("brushEnd ignores drags shorter than 20px", () => {
    const total = ref(100);
    const api = useDataZoom({ totalCount: total });
    api.brushStart(100);
    api.brushMove(115);
    api.brushEnd(400);
    expect(api.getDragRect()).toBeNull();
    expect(api.isZoomed.value).toBe(false);
  });

  test("brushEnd without an active drag is a no-op", () => {
    const api = useDataZoom({ totalCount: ref(100) });
    api.brushEnd(400);
    expect(api.isZoomed.value).toBe(false);
  });

  test("brushMove is ignored outside an active drag", () => {
    const total = ref(100);
    const api = useDataZoom({ totalCount: total });
    api.brushMove(200);
    expect(api.getDragRect()).toBeNull();
  });
});
