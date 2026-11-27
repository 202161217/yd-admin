/**
 * useMenuMasonry 测试 — 最短列放置、列宽/列高计算、列数 ref/数字、容器缺失与清理、
 * 两遍布局（复测重排）、reset 清位、RO 观察目标跟随（2026-11 重构）。
 */
import { describe, test, expect, afterEach, vi } from "vite-plus/test";
import { defineComponent, h, nextTick, ref, type Ref } from "vue";
import { mount } from "@vue/test-utils";

let wrappers: ReturnType<typeof mount>[] = [];

afterEach(() => {
  wrappers.forEach((w) => w.unmount());
  wrappers = [];
});

function makeContainer(
  width: number,
  heights: number[],
): { container: HTMLElement; items: HTMLElement[] } {
  const container = document.createElement("div");
  Object.defineProperty(container, "clientWidth", { value: width, configurable: true });
  const items = heights.map((height, i) => {
    const item = document.createElement("div");
    item.className = "yd-menu__dropdown-group";
    Object.defineProperty(item, "offsetHeight", { value: height, configurable: true });
    item.dataset.index = String(i);
    container.appendChild(item);
    return item;
  });
  return { container, items };
}

function mountMasonry(options: {
  container: HTMLElement | null;
  columnCount?: number | Ref<number>;
  itemCount?: number;
  columnGap?: number;
  rowGap?: number;
}) {
  const containerRef = ref<HTMLElement | null>(options.container);
  const itemCount = ref(options.itemCount ?? 0);
  const slot = {} as Record<string, unknown>;
  const Comp = defineComponent({
    setup() {
      const api = useMenuMasonrySafe({
        containerRef,
        columnCount: options.columnCount ?? 4,
        columnGap: options.columnGap,
        rowGap: options.rowGap,
        itemCount,
      });
      slot.positions = api.positions;
      slot.height = api.containerHeight;
      slot.recalc = api.recalculate;
      slot.reset = api.reset;
      slot.itemCount = itemCount;
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  wrappers.push(wrapper);
  return { wrapper, slot, itemCount };
}

async function setupObserverSafe(wrapper: ReturnType<typeof mount>): Promise<void> {
  // ResizeObserver 兜底桩由 tests/setup.ts 全局提供
  await wrapper.vm.$nextTick();
  await nextTick();
}

import { useMenuMasonry } from "../src/composables/use-menu-masonry";

// 本地包装，避免测试文件直接依赖 vue 组件的生命周期细节
function useMenuMasonrySafe(opts: Parameters<typeof useMenuMasonry>[0]) {
  return useMenuMasonry(opts);
}

describe("useMenuMasonry", () => {
  test("positions items into the shortest column and computes container height", async () => {
    const { container } = makeContainer(400, [100, 150, 80, 120]);
    const { slot } = mountMasonry({
      container,
      columnCount: 2,
      columnGap: 16,
      rowGap: 16,
      itemCount: 4,
    });
    await setupObserverSafe(wrappers[0] as ReturnType<typeof mount>);
    const positions = slot.positions.value;
    expect(positions).toHaveLength(4);
    // 列宽 = floor((400 - 16) / 2) = 192
    expect(positions[0].width).toBe(192);
    // 第 3 项放入最短列（col0: 100, col1: 150 → 最短 col0）
    expect(positions[2].left).toBe(0);
    // 第 4 项放入最短列（col0: 100+80+16=196, col1: 150+16=166 → 最短 col1）
    expect(positions[3].left).toBe(192 + 16);
    expect(positions[3].top).toBe(166);
    // 容器高度 = max(196, 166+120+16=302) = 302
    expect(slot.height.value).toBe(302);
  });

  test("empty container or zero items yields empty state", async () => {
    const { container } = makeContainer(400, []);
    const a = mountMasonry({ container, columnCount: 2, itemCount: 0 });
    await setupObserverSafe(a.wrapper);
    expect(a.slot.positions.value).toEqual([]);
    expect(a.slot.height.value).toBe(0);
    a.wrapper.unmount();

    const b = mountMasonry({ container: null, columnCount: 2, itemCount: 3 });
    await setupObserverSafe(b.wrapper);
    expect(b.slot.positions.value).toEqual([]);
    expect(b.slot.height.value).toBe(0);
    b.wrapper.unmount();
  });

  test("supports a ref column count that changes", async () => {
    const { container } = makeContainer(400, [100, 100, 100]);
    const colCount = ref(1);
    const { slot, wrapper } = mountMasonry({ container, columnCount: colCount, itemCount: 3 });
    await setupObserverSafe(wrapper);
    expect(slot.positions.value[1].left).toBe(0);
    colCount.value = 2;
    slot.recalc();
    await nextTick();
    expect(slot.positions.value[1].left).toBe(192 + 16);
  });

  test("recalculate recomputes after DOM changes", async () => {
    const { container, items } = makeContainer(400, [100, 100, 100]);
    const { slot, wrapper } = mountMasonry({ container, columnCount: 2, itemCount: 3 });
    await setupObserverSafe(wrapper);
    expect(slot.positions.value[2].top).toBe(116);
    // item0 变高、item1 变矮 → 第 3 项应落入 col1（顶 66）
    Object.defineProperty(items[0], "offsetHeight", { value: 200, configurable: true });
    Object.defineProperty(items[1], "offsetHeight", { value: 50, configurable: true });
    slot.recalc();
    await nextTick();
    await nextTick();
    expect(slot.positions.value[2].left).toBe(192 + 16);
    expect(slot.positions.value[2].top).toBe(66);
  });
});

describe("useMenuMasonry — 两遍布局 / reset / RO 观察目标（2026-11 重构）", () => {
  test("复测轮捕获应用定位后的高度漂移并以新输入重排", async () => {
    // 手动捕获 rAF 回调：布局应用后的「第二遍复测」由测试显式触发
    const rafCallbacks: Array<() => void> = [];
    vi.stubGlobal("requestAnimationFrame", (cb: (time: number) => void) => {
      rafCallbacks.push(() => cb(0));
      return rafCallbacks.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    try {
      const { container, items } = makeContainer(400, [100, 100, 100]);
      const { slot } = mountMasonry({
        container,
        columnCount: 2,
        columnGap: 16,
        rowGap: 16,
        itemCount: 3,
      });
      await setupObserverSafe(wrappers[0] as ReturnType<typeof mount>);
      // 首遍：i2 并列最短落 c0（tie → 左列）
      expect(slot.positions.value[2].left).toBe(0);
      expect(slot.positions.value[2].top).toBe(116);
      expect(rafCallbacks.length).toBeGreaterThan(0);

      // 卡片应用列宽后真实高度变化（模拟测量时机差）
      Object.defineProperty(items[0]!, "offsetHeight", { value: 300, configurable: true });
      rafCallbacks.splice(0).forEach((cb) => cb());
      await nextTick();
      // 漂移被捕获并以新高度重排：i2 改落 c1
      expect(slot.positions.value[2].left).toBe(192 + 16);
      expect(slot.positions.value[2].top).toBe(116);
      expect(slot.height.value).toBe(316);

      // 第二遍复测无进一步漂移 → 停止排队（防振荡）
      rafCallbacks.splice(0).forEach((cb) => cb());
      expect(rafCallbacks.length).toBe(0);
      expect(slot.positions.value[2].left).toBe(192 + 16);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("reset 清空定位与高度（弹层关闭场景）", async () => {
    const { container } = makeContainer(400, [100, 100]);
    const { slot } = mountMasonry({ container, columnCount: 2, itemCount: 2 });
    await setupObserverSafe(wrappers[0] as ReturnType<typeof mount>);
    expect(slot.positions.value).toHaveLength(2);
    expect(slot.height.value).toBeGreaterThan(0);
    slot.reset();
    expect(slot.positions.value).toEqual([]);
    expect(slot.height.value).toBe(0);
  });

  test("ResizeObserver 观察目标跟随当前弹层容器（重挂后改挂新元素）", async () => {
    const observed: Element[] = [];
    const OriginalResizeObserver = globalThis.ResizeObserver;
    class RORecorder {
      constructor(_cb: ResizeObserverCallback) {}
      observe(el: Element) {
        observed.push(el);
      }
      disconnect() {}
      unobserve() {}
    }
    (globalThis as Record<string, unknown>).ResizeObserver = RORecorder;
    try {
      const a = makeContainer(400, [100]);
      const b = makeContainer(400, [100]);
      const containerRef = ref<HTMLElement | null>(a.container);
      const slot = {} as Record<string, unknown>;
      const Comp = defineComponent({
        setup() {
          const api = useMenuMasonry({ containerRef, columnCount: 2, itemCount: ref(1) });
          slot.positions = api.positions;
          slot.recalc = api.recalculate;
          return () => h("div");
        },
      });
      const wrapper = mount(Comp);
      wrappers.push(wrapper);
      await setupObserverSafe(wrapper);
      expect(observed).toEqual([a.container]);

      // 弹层重挂：容器元素更换 → 下一次布局把观察改挂到新元素
      containerRef.value = b.container;
      (slot.recalc as () => void)();
      await nextTick();
      expect(observed.at(-1)).toBe(b.container);
      expect(observed).toHaveLength(2);
    } finally {
      (globalThis as Record<string, unknown>).ResizeObserver = OriginalResizeObserver;
    }
  });
});

/**
 * 数值参数归一 —— `columnGap` / `rowGap` / `columnCount` 都是公共 composable 的入参，
 * 且直接参与列宽与列高累加。`columnGap=NaN` ⇒ `columnWidth` 为 NaN ⇒ 每个卡片的
 * `left`/`width` 全 NaN（masonry 布局整块消失，控制台无报错）。
 * `?? ` 兜不住 `NaN`，必须显式判有限数。
 */
describe("useMenuMasonry — 数值参数归一", () => {
  const dirty = [
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["负数", -8],
  ] as const;

  for (const [label, gap] of dirty) {
    test(`columnGap=${label} 回落到 16，布局仍可计算`, async () => {
      const { container } = makeContainer(400, [100, 100]);
      const { slot } = mountMasonry({
        container,
        columnCount: 2,
        columnGap: gap,
        rowGap: 16,
        itemCount: 2,
      });
      await setupObserverSafe(wrappers[0] as ReturnType<typeof mount>);
      const positions = slot.positions.value;
      expect(positions).toHaveLength(2);
      // 回落 16 ⇒ 列宽 = floor((400 - 16) / 2) = 192
      expect(positions[0]!.width).toBe(192);
      expect(Number.isNaN(slot.height.value)).toBe(false);
    });

    test(`rowGap=${label} 回落到 16，容器高度仍有限`, async () => {
      const { container } = makeContainer(400, [100, 100]);
      const { slot } = mountMasonry({
        container,
        columnCount: 2,
        columnGap: 16,
        rowGap: gap,
        itemCount: 2,
      });
      await setupObserverSafe(wrappers[0] as ReturnType<typeof mount>);
      expect(Number.isNaN(slot.height.value)).toBe(false);
      // 每项放置后都会累加一次 rowGap ⇒ 回落 16 时列高 = 100 + 16 = 116
      // （未归一时 rowGap 为 NaN ⇒ 高度直接是 NaN，可区分）
      expect(slot.height.value).toBe(116);
    });
  }

  test("columnCount=NaN 回落到 4，不再产出空布局", async () => {
    const { container } = makeContainer(400, [80, 80, 80, 80]);
    const { slot } = mountMasonry({
      container,
      columnCount: Number.NaN,
      columnGap: 0,
      rowGap: 0,
      itemCount: 4,
    });
    await setupObserverSafe(wrappers[0] as ReturnType<typeof mount>);
    // 4 列 ⇒ 列宽 floor(400/4) = 100，四项各占一列
    expect(slot.positions.value).toHaveLength(4);
    expect(slot.positions.value[3]!.left).toBe(300);
  });

  test("正向对照：columnGap=20 时列宽按 20 计算", async () => {
    const { container } = makeContainer(420, [100, 100]);
    const { slot } = mountMasonry({
      container,
      columnCount: 2,
      columnGap: 20,
      rowGap: 0,
      itemCount: 2,
    });
    await setupObserverSafe(wrappers[0] as ReturnType<typeof mount>);
    // floor((420 - 20) / 2) = 200
    expect(slot.positions.value[0]!.width).toBe(200);
  });
});

/**
 * 容器宽度不可测 —— `clientWidth` 读到 0 是任意元素都可能出现的状态（display:none、
 * v-show 隐藏面板、挂载首帧尚未布局）。未归一时 availableWidth = 0 − (cols−1)×gap
 * 为负数 ⇒ 每个卡片拿到 `width:-8px` 这类非法定位，浏览器丢弃宽度后卡片叠成一堆，
 * 控制台无任何报错。未可测时的正确行为是「先不布局」，等 RO 拿到有效宽度再排。
 */
describe("useMenuMasonry — 容器宽度不可测（2026-11 修复）", () => {
  test("clientWidth=0 时不出定位，而非产出负宽度", async () => {
    const { container } = makeContainer(0, [100, 120, 80]);
    const { slot } = mountMasonry({
      container,
      columnCount: 2,
      columnGap: 16,
      rowGap: 16,
      itemCount: 3,
    });
    await setupObserverSafe(wrappers[0] as ReturnType<typeof mount>);
    // 修复前：floor((0−16)/2) = −8 ⇒ 三项都拿到 width:-8 / left 逐列递增的定位
    expect(slot.positions.value).toEqual([]);
    expect(slot.height.value).toBe(0);
  });

  test("正向对照：相同数据下 clientWidth=400 正常出布局", async () => {
    const { container } = makeContainer(400, [100, 120, 80]);
    const { slot } = mountMasonry({
      container,
      columnCount: 2,
      columnGap: 16,
      rowGap: 16,
      itemCount: 3,
    });
    await setupObserverSafe(wrappers[0] as ReturnType<typeof mount>);
    expect(slot.positions.value).toHaveLength(3);
    expect(slot.positions.value[0]!.width).toBe(192);
  });

  test("空布局在容器可测后由 RO 补测恢复，不会永久停在空白", async () => {
    const rafCallbacks: Array<() => void> = [];
    vi.stubGlobal("requestAnimationFrame", (cb: (time: number) => void) => {
      rafCallbacks.push(() => cb(0));
      return rafCallbacks.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    const OriginalResizeObserver = globalThis.ResizeObserver;
    let roCallback: ResizeObserverCallback | null = null;
    class ROCapture {
      constructor(cb: ResizeObserverCallback) {
        roCallback = cb;
      }
      observe() {}
      disconnect() {}
      unobserve() {}
    }
    (globalThis as Record<string, unknown>).ResizeObserver = ROCapture;
    try {
      const { container } = makeContainer(0, [100, 100]);
      const { slot, wrapper } = mountMasonry({
        container,
        columnCount: 2,
        columnGap: 16,
        rowGap: 16,
        itemCount: 2,
      });
      await setupObserverSafe(wrapper);
      expect(slot.positions.value).toEqual([]);

      // 容器进入可视区宽度到位：RO 通知 → 待执行复测以新宽度补测量
      Object.defineProperty(container, "clientWidth", { value: 400, configurable: true });
      roCallback?.([], {} as ResizeObserver);
      rafCallbacks.splice(0).forEach((cb) => cb());
      await nextTick();

      expect(slot.positions.value).toHaveLength(2);
      expect(slot.positions.value[0]!.width).toBe(192);
      expect(slot.height.value).toBeGreaterThan(0);
    } finally {
      (globalThis as Record<string, unknown>).ResizeObserver = OriginalResizeObserver;
      vi.unstubAllGlobals();
    }
  });
});
