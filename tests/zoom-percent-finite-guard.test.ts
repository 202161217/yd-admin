/**
 * `zoom` 百分比渲染的有限性守卫。
 *
 * `FlowToolbar` 与 `FlowStatusBar` 都从 `data-display/flow-chart` 子入口**公开导出**，
 * `zoom: number` 是必填 prop —— 消费者单独挂它们时不受 `YdFlowChart` 内部
 * 「`zoom` computed setter 归一」的保护。`Math.round(NaN * 100)` 是 `NaN`、
 * `Math.round(Infinity * 100)` 是 `Infinity`，二者都会原样上屏成 `"NaN%"` / `"Infinity%"`。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import FlowToolbar from "../src/components/data-display/flow-chart/components/flow-toolbar.vue";
import FlowStatusBar from "../src/components/data-display/flow-chart/components/flow-status-bar.vue";

let wrapper: ReturnType<typeof mount> | null = null;

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
});

function mountToolbar(zoom: number) {
  wrapper = mount(FlowToolbar, { props: { zoom } });
  return wrapper;
}

function mockStatusBar(zoom: number) {
  wrapper = mount(FlowStatusBar, {
    props: { zoom, nodeCount: 2, connectionCount: 1, selectedCount: 0, isVirtualRendering: false },
  });
  return wrapper;
}

describe("FlowToolbar zoom percentage", () => {
  test("renders a normal zoom as a percentage", () => {
    const w = mountToolbar(1.25);
    expect(w.find(".yd-flow-chart__toolbar-zoom-value").text()).toBe("125%");
  });

  test("NaN falls back to 100% instead of rendering NaN%", () => {
    const w = mountToolbar(Number.NaN);
    expect(w.find(".yd-flow-chart__toolbar-zoom-value").text()).toBe("100%");
  });

  test("Infinity falls back to 100%", () => {
    const w = mountToolbar(Number.POSITIVE_INFINITY);
    expect(w.find(".yd-flow-chart__toolbar-zoom-value").text()).toBe("100%");
  });

  test("clicking to edit seeds the input with the fallback value, not NaN", async () => {
    const w = mountToolbar(Number.NaN);
    await w.find(".yd-flow-chart__toolbar-zoom-value").trigger("click");
    const input = w.find(".yd-flow-chart__toolbar-zoom-input");
    expect(input.exists()).toBe(true);
    expect((input.element as HTMLInputElement).value).toBe("100");
  });
});

describe("FlowStatusBar zoom percentage", () => {
  test("renders a normal zoom as a percentage", () => {
    const w = mockStatusBar(0.8);
    expect(w.find(".yd-flow-chart__status-item").text()).toContain("80%");
  });

  test("NaN falls back to 100%", () => {
    const w = mockStatusBar(Number.NaN);
    expect(w.find(".yd-flow-chart__status-item").text()).toContain("100%");
  });

  test("Infinity falls back to 100%", () => {
    const w = mockStatusBar(Number.POSITIVE_INFINITY);
    expect(w.find(".yd-flow-chart__status-item").text()).toContain("100%");
  });
});
