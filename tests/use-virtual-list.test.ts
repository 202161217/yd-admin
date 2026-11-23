/**
 * useVirtualList —— 固定行高虚拟滚动。
 *
 * 关键契约：
 *   - 只渲染视口内的条目（+ overscan），但 `index` 是**原始索引**（键盘导航/选中态依赖它）
 *   - `totalHeight` 撑开滚动条，`offsetY` 让可见区落到正确位置
 *   - 视口高度为 0（未挂载 / happy-dom 无布局）时退化为全量渲染 —— 宁多勿缺
 */
import { describe, expect, test } from "vite-plus/test";
import { computed, nextTick, ref } from "vue";
import { useVirtualList } from "../src/composables/use-virtual-list";

function makeList(n: number) {
  return Array.from({ length: n }, (_, i) => ({ id: `item-${i}` }));
}

describe("useVirtualList", () => {
  test("只渲染视口内条目，索引保持原始位置", () => {
    const items = computed(() => makeList(1000));
    const { visibleItems, totalHeight } = useVirtualList({
      items,
      itemHeight: 30,
      buffer: 2,
      viewportHeight: 300, // 10 行可见
    });

    // 顶部：10 行可见 + 上下 overscan（buffer=2，顶部被 clamp 到 0 故只有下方 2 行）
    // 实现取 ceil(viewport/itemHeight) + buffer*2 = 10 + 4 = 14
    expect(visibleItems.value.length).toBe(14);
    expect(visibleItems.value[0]).toEqual({ item: { id: "item-0" }, index: 0 });
    // 总高度 = 条目数 × 行高
    expect(totalHeight.value).toBe(1000 * 30);
  });

  test("滚动后渲染窗口跟随，索引仍是原始索引", async () => {
    const items = computed(() => makeList(1000));
    const { visibleItems, offsetY, scrollTop, containerRef } = useVirtualList({
      items,
      itemHeight: 30,
      buffer: 2,
      viewportHeight: 300,
    });

    // 模拟容器滚动到第 100 行
    const fakeEl = { scrollTop: 100 * 30, clientHeight: 300 } as unknown as HTMLElement;
    containerRef.value = fakeEl;
    scrollTop.value = fakeEl.scrollTop;

    const first = visibleItems.value[0];
    expect(first, "滚动后应有可见条目").toBeDefined();
    // 首项索引 = floor(scrollTop/itemHeight) - buffer = 100 - 2 = 98
    expect(first!.index).toBe(98);
    // offsetY 对齐首项位置
    expect(offsetY.value).toBe(98 * 30);
  });

  test("视口高度为 0 时退化为全量渲染（宁多勿缺）", () => {
    const items = computed(() => makeList(50));
    const { visibleItems } = useVirtualList({
      items,
      itemHeight: 30,
      viewportHeight: 0,
    });
    expect(visibleItems.value.length).toBe(50);
  });

  test("空列表不报错", () => {
    const { visibleItems, totalHeight, offsetY } = useVirtualList({
      items: computed(() => [] as Array<{ id: string }>),
      itemHeight: 30,
      viewportHeight: 300,
    });
    expect(visibleItems.value).toEqual([]);
    expect(totalHeight.value).toBe(0);
    expect(offsetY.value).toBe(0);
  });

  test("scrollToIndex 在视口外时调整 scrollTop", () => {
    const items = computed(() => makeList(1000));
    const { scrollToIndex, containerRef } = useVirtualList({
      items,
      itemHeight: 30,
      viewportHeight: 300,
    });
    const fakeEl = { scrollTop: 0, clientHeight: 300 } as unknown as HTMLElement;
    containerRef.value = fakeEl;

    // 滚到第 200 行（远超视口）→ 应把该项带入视野
    scrollToIndex(200);
    expect(fakeEl.scrollTop).toBeGreaterThan(0);
    // 目标项底部应在视口内
    const itemBottom = 200 * 30 + 30;
    expect(fakeEl.scrollTop + 300).toBeGreaterThanOrEqual(itemBottom);
  });

  test("scrollToIndex 对已在视口内的项不移动", () => {
    const items = computed(() => makeList(1000));
    const { scrollToIndex, containerRef } = useVirtualList({
      items,
      itemHeight: 30,
      viewportHeight: 300,
    });
    const fakeEl = { scrollTop: 0, clientHeight: 300 } as unknown as HTMLElement;
    containerRef.value = fakeEl;

    scrollToIndex(5); // 第 5 行在视口内（0..10）
    expect(fakeEl.scrollTop).toBe(0);
  });

  test("列表变短后可见窗口自动收敛", async () => {
    const items = ref(makeList(1000));
    const { visibleItems, scrollTop, containerRef, totalHeight } = useVirtualList({
      items,
      itemHeight: 30,
      viewportHeight: 300,
    });
    const fakeEl = { scrollTop: 900 * 30, clientHeight: 300 } as unknown as HTMLElement;
    containerRef.value = fakeEl;
    scrollTop.value = fakeEl.scrollTop;

    // 数据骤减到 10 条
    items.value = makeList(10);
    await nextTick();

    expect(totalHeight.value).toBe(300);
    // 不应渲染越界条目
    for (const v of visibleItems.value) {
      expect(v.index).toBeLessThan(10);
    }
  });
});

/**
 * 数值参数归一 —— 与 `use-table-virtual` / `use-tree-virtual` /
 * `use-chat-scroll-virtual` 同口径。
 *
 * 实测（100 条、viewport 320）：
 *   - `itemHeight=0` / `NaN` → `Math.floor(scrollTop / 0)` 或 NaN 传导 ⇒ visibleItems 为 **0**
 *     （整块列表空白、无任何报错）
 *   - `buffer=NaN` → first/last 全 NaN，for 循环一次都不跑 ⇒ 同样空白
 *   - `buffer=-1` → first 多前进 1，**首项被剪掉**（实测 indices 从 1 开始）
 *   - `viewportHeight=NaN` → `viewport <= 0` 为 false，NaN 穿透退化分支 ⇒ 空白
 */
describe("useVirtualList — 数值参数归一", () => {
  const items = computed(() => makeList(100));

  test("itemHeight=0 不再产出空列表（回落到 32）", () => {
    const { visibleItems, totalHeight } = useVirtualList({
      items,
      itemHeight: 0,
      viewportHeight: 320,
    });
    expect(visibleItems.value.length).toBeGreaterThan(0);
    expect(totalHeight.value).toBe(100 * 32);
  });

  test("itemHeight=NaN / Infinity / 负数 同样回落", () => {
    for (const itemHeight of [Number.NaN, Number.POSITIVE_INFINITY, -16]) {
      const { visibleItems, totalHeight } = useVirtualList({
        items,
        itemHeight,
        viewportHeight: 320,
      });
      expect(visibleItems.value.length).toBeGreaterThan(0);
      expect(Number.isFinite(totalHeight.value)).toBe(true);
      expect(totalHeight.value).toBe(100 * 32);
    }
  });

  test("正向对照：itemHeight=30 时总高与可见行数按 30 算", () => {
    const { visibleItems, totalHeight } = useVirtualList({
      items,
      itemHeight: 30,
      buffer: 2,
      viewportHeight: 300,
    });
    expect(totalHeight.value).toBe(3000);
    expect(visibleItems.value.length).toBe(14); // ceil(300/30) + 2*2
  });

  test("buffer=NaN 不再产出空列表；buffer=0 合法（关闭预渲染）", () => {
    const nan = useVirtualList({ items, itemHeight: 32, buffer: Number.NaN, viewportHeight: 320 });
    // NaN 回落 4：ceil(320/32)=10 + 8 = 18
    expect(nan.visibleItems.value.length).toBe(18);

    const zero = useVirtualList({ items, itemHeight: 32, buffer: 0, viewportHeight: 320 });
    expect(zero.visibleItems.value.length).toBe(10);
  });

  test("buffer=-1 不再剪掉首项", () => {
    const { visibleItems } = useVirtualList({
      items,
      itemHeight: 32,
      buffer: -1,
      viewportHeight: 320,
    });
    // 负数回落 4 ⇒ 起点仍被 clamp 到 0
    expect(visibleItems.value[0]?.index).toBe(0);
  });

  test("viewportHeight=NaN 退化为全量渲染，而非空列表", () => {
    const { visibleItems } = useVirtualList({
      items,
      itemHeight: 32,
      viewportHeight: Number.NaN,
    });
    expect(visibleItems.value.length).toBe(100);
  });

  test("scrollToIndex 用归一后的行高，scrollTop 不会是 NaN", () => {
    const { containerRef, scrollToIndex } = useVirtualList({
      items,
      itemHeight: Number.NaN,
      viewportHeight: 320,
    });
    const el = { scrollTop: 0, clientHeight: 320 } as unknown as HTMLElement;
    containerRef.value = el;
    scrollToIndex(10);
    expect(Number.isNaN(el.scrollTop)).toBe(false);
    // 归一后 h=32：itemBottom(352) 越过视口底(320) ⇒ scrollTop = 352 - 320 = 32。
    // 未归一时 itemTop/itemBottom 都是 NaN，两个比较均为 false，scrollTop 停在 0 —— 可区分。
    expect(el.scrollTop).toBe(32);
  });
});
