/**
 * useMenuMasonry 测试 — 最短列放置、列宽/列高计算、列数 ref/数字、容器缺失与清理。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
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
      slot.itemCount = itemCount;
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  wrappers.push(wrapper);
  return { wrapper, slot, itemCount };
}

async function setupObserverSafe(wrapper: ReturnType<typeof mount>): Promise<void> {
  // ResizeObserver 可能不存在于 happy-dom，提供桩
  if (typeof (globalThis as Record<string, unknown>).ResizeObserver !== "function") {
    (globalThis as Record<string, unknown>).ResizeObserver = class {
      observe(): void {}
      disconnect(): void {}
      unobserve(): void {}
    };
  }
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
