/**
 * useTableTooltip 测试 — 溢出判定、节流显示、延迟隐藏与卸载清理。
 */
import { describe, test, expect, vi, afterEach, beforeEach } from "vite-plus/test";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { useTableTooltip } from "../src/composables/use-table-tooltip";

function makeCell(
  overrides: { scrollWidth?: number; clientWidth?: number; rect?: Partial<DOMRect> } = {},
) {
  const el = document.createElement("td");
  Object.defineProperty(el, "scrollWidth", {
    value: overrides.scrollWidth ?? 200,
    configurable: true,
  });
  Object.defineProperty(el, "clientWidth", {
    value: overrides.clientWidth ?? 100,
    configurable: true,
  });
  el.getBoundingClientRect = () =>
    ({ top: 50, left: 20, width: 100, ...overrides.rect }) as DOMRect;
  return el;
}

function setup(showOverflowTooltip = true) {
  const slot = {} as Record<string, unknown>;
  const Comp = defineComponent({
    setup() {
      const api = useTableTooltip(showOverflowTooltip);
      slot.api = api;
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { wrapper, api: slot.api as ReturnType<typeof useTableTooltip> };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function mouseAt(el: HTMLElement): MouseEvent {
  return { currentTarget: el } as unknown as MouseEvent;
}

describe("useTableTooltip", () => {
  test("shouldShowTooltip falls back to the composable option", () => {
    const { wrapper, api } = setup(true);
    expect(api.shouldShowTooltip({ title: "t", key: "k" } as never)).toBe(true);
    expect(
      api.shouldShowTooltip({ title: "t", key: "k", showOverflowTooltip: false } as never),
    ).toBe(false);
    expect(
      api.shouldShowTooltip({ title: "t", key: "k", showOverflowTooltip: true } as never),
    ).toBe(true);
    wrapper.unmount();
  });

  test("shows tooltip after the delay when content overflows", () => {
    const { wrapper, api } = setup();
    const cell = makeCell();
    api.showCellTooltip(mouseAt(cell), "too long text");
    expect(api.tooltipVisible.value).toBe(false);
    expect(api.tooltipContent.value).toBe("too long text");
    expect(api.tooltipStyle.value.position).toBe("fixed");
    expect(api.tooltipStyle.value.top).toBe("42px");
    expect(api.tooltipStyle.value.left).toBe("70px");
    vi.advanceTimersByTime(300);
    expect(api.tooltipVisible.value).toBe(true);
    wrapper.unmount();
  });

  test("never shows when content does not overflow", () => {
    const { wrapper, api } = setup();
    const cell = makeCell({ scrollWidth: 80, clientWidth: 100 });
    api.showCellTooltip(mouseAt(cell), "short");
    expect(api.tooltipContent.value).toBe("");
    vi.advanceTimersByTime(400);
    expect(api.tooltipVisible.value).toBe(false);
    wrapper.unmount();
  });

  test("hideCellTooltip clears the pending show timer", () => {
    const { wrapper, api } = setup();
    const cell = makeCell();
    api.showCellTooltip(mouseAt(cell), "hover me");
    api.hideCellTooltip();
    vi.advanceTimersByTime(400);
    expect(api.tooltipVisible.value).toBe(false);
    wrapper.unmount();
  });

  test("hideCellTooltip hides an already visible tooltip", () => {
    const { wrapper, api } = setup();
    const cell = makeCell();
    api.showCellTooltip(mouseAt(cell), "shown");
    vi.advanceTimersByTime(300);
    expect(api.tooltipVisible.value).toBe(true);
    api.hideCellTooltip();
    expect(api.tooltipVisible.value).toBe(false);
    wrapper.unmount();
  });

  test("ignores events without a currentTarget", () => {
    const { wrapper, api } = setup();
    api.showCellTooltip({} as MouseEvent, "x");
    vi.advanceTimersByTime(400);
    expect(api.tooltipVisible.value).toBe(false);
    wrapper.unmount();
  });

  test("repeated shows within the throttle window reuse state", () => {
    const { wrapper, api } = setup();
    const cell = makeCell();
    api.showCellTooltip(mouseAt(cell), "first");
    // 同一节流窗口内的第二次调用被跳过
    vi.advanceTimersByTime(30);
    api.showCellTooltip(mouseAt(cell), "second");
    expect(api.tooltipContent.value).toBe("first");
    // 窗口结束（t=50）时 trailing 补发 "second"：清掉旧 show 定时器重设 300ms
    vi.advanceTimersByTime(20);
    expect(api.tooltipContent.value).toBe("second");
    // 显示时刻 = trailing 补发 + 300ms
    vi.advanceTimersByTime(300);
    expect(api.tooltipVisible.value).toBe(true);
    wrapper.unmount();
  });

  /**
   * 真实浏览器里 `currentTarget` 只在**事件派发期间**有值，派发一结束就被置为
   * `null`（DOM 规范）。throttle 把窗口期内的后续调用暂存到 `pendingArgs`，
   * 50ms 后才补发 —— 如果实现留到那个时刻再读 `event.currentTarget`，
   * 拿到的一定是 `null`。
   *
   * 上面所有用例的 `mouseAt()` 都是对象字面量，`currentTarget` 永远有值，
   * 所以从诞生起就测不出这条。下面的 `liveEvent()` 复刻真实生命周期。
   */
  function liveEvent(cell: HTMLElement): { event: MouseEvent; end: () => void } {
    let live: HTMLElement | null = cell;
    const event = {
      get currentTarget() {
        return live;
      },
      clientX: 0,
      clientY: 0,
    } as unknown as MouseEvent;
    return { event, end: () => (live = null) };
  }

  test("trailing 补发时 currentTarget 已归 null，仍必须显示（取元素不能延后）", () => {
    const { wrapper, api } = setup();
    const cell = makeCell();

    const first = liveEvent(cell);
    api.showCellTooltip(first.event, "first");
    first.end();

    vi.advanceTimersByTime(30);
    const second = liveEvent(cell);
    api.showCellTooltip(second.event, "second");
    second.end();

    vi.advanceTimersByTime(20);
    expect(api.tooltipContent.value).toBe("second");
    vi.advanceTimersByTime(300);
    expect(api.tooltipVisible.value).toBe(true);
    wrapper.unmount();
  });

  test("窗口外第一次调用立即处理后，同一格再次进入也走 trailing（对照）", () => {
    const { wrapper, api } = setup();
    const cell = makeCell();

    const first = liveEvent(cell);
    api.showCellTooltip(first.event, "a");
    first.end();
    expect(api.tooltipContent.value).toBe("a");

    // 越过整个节流窗口，第二次调用回到 leading
    vi.advanceTimersByTime(60);
    const second = liveEvent(cell);
    api.showCellTooltip(second.event, "b");
    second.end();
    expect(api.tooltipContent.value).toBe("b");
    wrapper.unmount();
  });
});
