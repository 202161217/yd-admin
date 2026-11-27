/**
 * useDataZoom 的可见范围必须跟住**异步到达**的数据总量。
 *
 * 图表数据几乎总是异步的（挂载时 `[]`，请求 / SSE 回来才有内容），而 `endIndex`
 * 只在 setup 期按当时的 `totalCount` 求值一次。缺陷版实测：`dataZoom` 打开、
 * 挂载于空数据、随后到达 100 条 ⇒ `visibleRange` 仍是 `{ start: 0, end: 0 }`
 * ⇒ 消费侧的 `slice(0, 0)` 返回空数组，**整张图空白**，同时 `isZoomed` 变 `true`，
 * 「重置缩放」按钮被误显示（看起来像用户自己把图缩没了）。
 *
 * 修复后仍必须保证：**用户刷选出来的窗口不能被新到达的数据重置**。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref, computed, nextTick } from "vue";
import { useDataZoom } from "../src/components/data-display/chart/composables/use-data-zoom";

const makeCats = (n: number) => Array.from({ length: n }, (_, i) => `c${i}`);
const sliceBy = (cats: string[], range: { start: number; end: number }) =>
  cats.slice(range.start, range.end);

describe("useDataZoom 跟随异步数据总量", () => {
  test("空数据挂载后到达 100 条：可见范围跟到 [0, 100]，且不进入缩放态", async () => {
    const cats = ref<string[]>([]);
    const zoom = useDataZoom({ totalCount: computed(() => cats.value.length) });
    expect(zoom.visibleRange.value).toEqual({ start: 0, end: 0 });

    cats.value = makeCats(100);
    await nextTick();

    expect(zoom.visibleRange.value).toEqual({ start: 0, end: 100 });
    expect(zoom.isZoomed.value).toBe(false);
    expect(sliceBy(cats.value, zoom.visibleRange.value)).toHaveLength(100);
  });

  test("接近空时挂载（1 条）后增长到 100：不得只渲染 1 条", async () => {
    const cats = ref<string[]>(["only"]);
    const zoom = useDataZoom({ totalCount: computed(() => cats.value.length) });

    cats.value = makeCats(100);
    await nextTick();

    expect(zoom.visibleRange.value).toEqual({ start: 0, end: 100 });
    expect(sliceBy(cats.value, zoom.visibleRange.value)).toHaveLength(100);
  });

  test("正对照：挂载即有数据时行为不变，后续增长同样跟随", async () => {
    const cats = ref<string[]>(makeCats(50));
    const zoom = useDataZoom({ totalCount: computed(() => cats.value.length) });
    expect(zoom.visibleRange.value).toEqual({ start: 0, end: 50 });

    cats.value = makeCats(51);
    await nextTick();
    expect(zoom.visibleRange.value).toEqual({ start: 0, end: 51 });
  });

  test("负对照：用户刷选后的窗口不能因数据增长被重置", async () => {
    const cats = ref<string[]>(makeCats(100));
    const zoom = useDataZoom({ totalCount: computed(() => cats.value.length) });
    zoom.zoomTo(20, 60);
    expect(zoom.visibleRange.value).toEqual({ start: 20, end: 60 });

    cats.value = makeCats(120);
    await nextTick();

    expect(zoom.visibleRange.value).toEqual({ start: 20, end: 60 });
    expect(zoom.isZoomed.value).toBe(true);
  });

  test("reset 之后重新跟随数据总量", async () => {
    const cats = ref<string[]>(makeCats(100));
    const zoom = useDataZoom({ totalCount: computed(() => cats.value.length) });
    zoom.zoomTo(10, 40);
    zoom.reset();
    expect(zoom.visibleRange.value).toEqual({ start: 0, end: 100 });

    cats.value = makeCats(130);
    await nextTick();
    expect(zoom.visibleRange.value).toEqual({ start: 0, end: 130 });
    expect(zoom.isZoomed.value).toBe(false);
  });

  test("数据缩短时（未缩放）跟随到新总量", async () => {
    const cats = ref<string[]>(makeCats(100));
    const zoom = useDataZoom({ totalCount: computed(() => cats.value.length) });

    cats.value = makeCats(30);
    await nextTick();

    expect(zoom.visibleRange.value).toEqual({ start: 0, end: 30 });
    expect(zoom.isZoomed.value).toBe(false);
  });
});
