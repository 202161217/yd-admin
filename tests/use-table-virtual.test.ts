/**
 * useTableVirtual 测试 — 总高、窗口计算、行缓存、滚动节流与加载更多。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { defineComponent, h, nextTick } from "vue";
import { mount } from "@vue/test-utils";
import { useTableVirtual } from "../src/composables/use-table-virtual";

const ROWS = Array.from({ length: 100 }, (_, i) => ({ key: `r${i}` }));

function setup(
  overrides: Partial<{
    virtual: boolean;
    rowHeight: number;
    overscan: number;
    rows: Array<Record<string, unknown>>;
    remote: boolean;
    loadMore: boolean;
    containerHeight: number;
  }> = {},
) {
  const emit = vi.fn();
  const slot = {} as Record<string, unknown>;
  const opts = {
    virtual: overrides.virtual ?? true,
    rowHeight: overrides.rowHeight ?? 40,
    overscan: overrides.overscan ?? 3,
    rows: overrides.rows ?? ROWS,
    remote: overrides.remote ?? false,
    loadMore: overrides.loadMore ?? false,
  };
  const Comp = defineComponent({
    setup() {
      const api = useTableVirtual(
        () => opts.virtual,
        () => opts.rowHeight,
        () => opts.overscan,
        () => opts.rows,
        () => opts.remote,
        () => opts.loadMore,
        emit as never,
      );
      slot.api = api;
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  if (overrides.containerHeight !== undefined) {
    const el = wrapper.element;
    Object.defineProperty(el, "clientHeight", {
      value: overrides.containerHeight,
      configurable: true,
    });
    Object.defineProperty(el, "scrollTop", { value: 0, configurable: true, writable: true });
    slot.api.scrollContainer.value = el as HTMLElement;
  }
  return { wrapper, api: slot.api as ReturnType<typeof useTableVirtual>, emit };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useTableVirtual", () => {
  test("computes totalHeight from data length and row height", () => {
    const { wrapper, api } = setup();
    expect(api.totalHeight.value).toBe(4000);
    wrapper.unmount();
  });

  test("falls back to a configured height when data is empty", () => {
    const opts = { rows: [], virtual: true };
    const slot = {} as Record<string, unknown>;
    const Comp = defineComponent({
      setup() {
        const api = useTableVirtual(
          () => true,
          () => 40,
          () => 3,
          () => opts.rows,
          () => false,
          () => false,
          (() => {}) as never,
          () => "500px",
        );
        slot.api = api;
        return () => h("div");
      },
    });
    const wrapper = mount(Comp);
    expect(slot.api.totalHeight.value).toBe(500);
    wrapper.unmount();
  });

  test("returns full data when virtual scroll is disabled", () => {
    const { wrapper, api } = setup({ virtual: false, rows: ROWS.slice(0, 5) });
    expect(api.startIndex.value).toBe(0);
    expect(api.visibleCount.value).toBe(5);
    expect(api.visibleRows.value).toEqual(ROWS.slice(0, 5));
    wrapper.unmount();
  });

  test("startIndex clamps at zero and subtracts overscan", () => {
    const { wrapper, api } = setup();
    api.scrollTop.value = 200;
    expect(api.startIndex.value).toBe(2); // floor(200/40)=5, -3 → 2
    api.scrollTop.value = 0;
    expect(api.startIndex.value).toBe(0);
    wrapper.unmount();
  });

  test("visibleCount derives from container height and overscan", () => {
    const { wrapper, api } = setup({ containerHeight: 400 });
    // ceil(400/40)=10 + 3*2 = 16
    expect(api.visibleCount.value).toBe(16);
    wrapper.unmount();
  });

  test("visibleRows slices from startIndex and stamps __virtualIndex", () => {
    const { wrapper, api } = setup({ containerHeight: 400 });
    api.scrollTop.value = 400;
    expect(api.startIndex.value).toBe(7);
    const rows = api.visibleRows.value;
    expect(rows[0]!.key).toBe("r7");
    expect((rows[0]! as { __virtualIndex: number }).__virtualIndex).toBe(7);
    expect(rows).toHaveLength(16);
    wrapper.unmount();
  });

  test("visibleRows caches identical results by reference", () => {
    const { wrapper, api } = setup({ containerHeight: 400 });
    const first = api.visibleRows.value;
    const second = api.visibleRows.value;
    expect(second).toBe(first);
    wrapper.unmount();
  });

  test("handleScroll throttles scrollTop via rAF and updates on frame", async () => {
    const raf = (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    };
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(raf);
    const { wrapper, api } = setup({ containerHeight: 400 });
    const container = api.scrollContainer.value!;
    Object.defineProperty(container, "scrollTop", { value: 120, configurable: true });
    api.handleScroll();
    expect(api.scrollTop.value).toBe(120);
    expect(rafSpy).toHaveBeenCalled();
    wrapper.unmount();
    rafSpy.mockRestore();
  });

  test("emits scroll-end near the bottom in remote load-more mode", () => {
    const raf = (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    };
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(raf);
    const { wrapper, api, emit } = setup({ remote: true, loadMore: true, containerHeight: 400 });
    const container = api.scrollContainer.value!;
    Object.defineProperties(container, {
      scrollTop: { value: 3800, configurable: true },
      scrollHeight: { value: 4000, configurable: true },
      clientHeight: { value: 400, configurable: true },
    });
    api.handleScroll();
    expect(emit).toHaveBeenCalledWith("scroll-end");
    wrapper.unmount();
    rafSpy.mockRestore();
  });

  test("does not emit scroll-end when far from the bottom", () => {
    const raf = (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    };
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(raf);
    const { wrapper, api, emit } = setup({ remote: true, loadMore: true, containerHeight: 400 });
    const container = api.scrollContainer.value!;
    Object.defineProperties(container, {
      scrollTop: { value: 100, configurable: true },
      scrollHeight: { value: 4000, configurable: true },
      clientHeight: { value: 400, configurable: true },
    });
    api.handleScroll();
    expect(emit).not.toHaveBeenCalled();
    wrapper.unmount();
    rafSpy.mockRestore();
  });

  test("load-more trigger is coalesced into one rAF per frame (B3-11)", () => {
    // 延迟型 rAF：手动控制帧边界，才能观测「一帧内多次 scroll」的行为。
    // 真实浏览器 scroll 事件频率高于帧率，旧代码在每个 scroll 事件里立即 emit
    // 「触底」→ 一帧内连发多个「加载更多」请求。
    const queue: FrameRequestCallback[] = [];
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      queue.push(cb);
      return queue.length;
    });
    const { wrapper, api, emit } = setup({ remote: true, loadMore: true, containerHeight: 400 });
    const container = api.scrollContainer.value!;
    Object.defineProperties(container, {
      scrollTop: { value: 3800, configurable: true },
      scrollHeight: { value: 4000, configurable: true },
      clientHeight: { value: 400, configurable: true },
    });
    // 同一帧内连续 3 次 scroll
    api.handleScroll();
    api.handleScroll();
    api.handleScroll();
    // 合流：只排了 1 个 rAF，且帧末之前不 emit
    expect(rafSpy).toHaveBeenCalledTimes(1);
    expect(emit).not.toHaveBeenCalled();
    // 帧末：scrollTop 更新 + 触底判定各一次
    for (const cb of queue.splice(0)) cb(0);
    expect(api.scrollTop.value).toBe(3800);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith("scroll-end");
    wrapper.unmount();
    rafSpy.mockRestore();
  });

  test("unmount cancels a pending rAF", () => {
    const raf = (_cb: FrameRequestCallback) => 42;
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(raf);
    const caf = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    const { wrapper, api } = setup({ containerHeight: 400 });
    api.handleScroll();
    wrapper.unmount();
    expect(caf).toHaveBeenCalledWith(42);
    rafSpy.mockRestore();
    caf.mockRestore();
  });

  // ── P0-1：容器尺寸变化后 visibleCount 必须跟随更新 ──────────────────────────
  // 旧实现直接读 `scrollContainer.value?.clientHeight` —— DOM 尺寸不是响应式的，
  // 容器 resize 后 computed 不会重算（表现为「视口变大却仍只渲染原先那么多行」）。
  // 断言量 = visibleCount 的**数值变化**，而不是「ResizeObserver 被调用过」。
  test("容器 resize 后 visibleCount 跟随更新（ResizeObserver）", async () => {
    let roCallback: ResizeObserverCallback | null = null;
    class FakeResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        roCallback = cb;
      }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    const original = (globalThis as Record<string, unknown>).ResizeObserver;
    (globalThis as Record<string, unknown>).ResizeObserver = FakeResizeObserver;
    try {
      const { wrapper, api } = setup({ containerHeight: 400 });
      // 容器 ref 在挂载后才被赋值 → 观察器要到下一个 tick 才建立
      await nextTick();
      expect(api.visibleCount.value).toBe(16); // ceil(400/40)=10 + 3*2
      expect(roCallback).toBeTypeOf("function");

      // 模拟容器被拉高到 800px，并触发 ResizeObserver 回调
      const el = api.scrollContainer.value!;
      Object.defineProperty(el, "clientHeight", { value: 800, configurable: true });
      (roCallback as unknown as ResizeObserverCallback)([], {} as ResizeObserver);
      await nextTick();
      expect(api.visibleCount.value).toBe(26); // ceil(800/40)=20 + 6
      wrapper.unmount();
    } finally {
      (globalThis as Record<string, unknown>).ResizeObserver = original;
    }
  });

  test("无 ResizeObserver 环境安全降级：仍读一次 clientHeight", async () => {
    const original = (globalThis as Record<string, unknown>).ResizeObserver;
    delete (globalThis as Record<string, unknown>).ResizeObserver;
    try {
      const { wrapper, api } = setup({ containerHeight: 400 });
      await nextTick();
      expect(api.visibleCount.value).toBe(16);
      wrapper.unmount();
    } finally {
      (globalThis as Record<string, unknown>).ResizeObserver = original;
    }
  });
});

describe("useTableVirtual — B2-5 rowHeight=0 除零防护", () => {
  test("rowHeight=0 不再白屏（可见行非空、索引有限）", () => {
    const { api } = setup({ rowHeight: 0, containerHeight: 400 });
    expect(Number.isFinite(api.startIndex.value)).toBe(true);
    expect(api.startIndex.value).toBe(0);
    expect(Number.isFinite(api.visibleCount.value)).toBe(true);
    expect(api.visibleCount.value).toBeGreaterThan(0);
    expect(api.visibleRows.value.length).toBeGreaterThan(0);
    expect(api.totalHeight.value).toBeGreaterThan(0);
  });

  test("rowHeight=0 时可见行的虚拟高度按 1 计（不再 Infinity）", () => {
    const { api } = setup({ rowHeight: 0, containerHeight: 400 });
    const first = api.visibleRows.value[0] as Record<string, number>;
    expect(first.__virtualHeight).toBe(1);
    expect(Number.isFinite(first.__virtualTop)).toBe(true);
  });

  test("非法行高（NaN / -1）同样被钳制（正对照 rowHeight=40 不受影响）", () => {
    const nan = setup({ rowHeight: Number.NaN, containerHeight: 400 });
    expect(nan.api.visibleRows.value.length).toBeGreaterThan(0);
    const neg = setup({ rowHeight: -1, containerHeight: 400 });
    expect(neg.api.visibleRows.value.length).toBeGreaterThan(0);
    const normal = setup({ rowHeight: 40, containerHeight: 400 });
    expect(normal.api.visibleCount.value).toBe(Math.ceil(400 / 40) + 3 * 2);
  });
});
