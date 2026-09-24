/**
 * useTableVirtual 测试 — 总高、窗口计算、行缓存、滚动节流与加载更多。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { defineComponent, h } from "vue";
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
});
