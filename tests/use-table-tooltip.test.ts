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
});
