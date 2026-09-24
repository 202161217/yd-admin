/**
 * YdStatistic 组件测试 — 数值格式化、标题/前后缀、趋势箭头、动画与背景装饰。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdStatistic from "../src/components/data-display/statistic/statistic.vue";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("YdStatistic", () => {
  test("formats a number with thousands separators", () => {
    const wrapper = mount(YdStatistic, { props: { value: 1234567.89 } });
    expect(wrapper.find(".yd-statistic__value").text()).toBe("1,234,567.89");
  });

  test("applies the precision override", () => {
    const wrapper = mount(YdStatistic, { props: { value: 3.14159, precision: 2 } });
    expect(wrapper.find(".yd-statistic__value").text()).toBe("3.14");
  });

  test("uses a custom decimal separator", () => {
    const wrapper = mount(YdStatistic, { props: { value: 1234.5, decimalSeparator: "," } });
    expect(wrapper.find(".yd-statistic__value").text()).toBe("1,234,5");
  });

  test("returns string values as-is", () => {
    const wrapper = mount(YdStatistic, { props: { value: "12K" } });
    expect(wrapper.find(".yd-statistic__value").text()).toBe("12K");
  });

  test("renders the title, prefix and suffix", () => {
    const wrapper = mount(YdStatistic, {
      props: { value: 1, title: "T", prefix: "¥", suffix: "元" },
    });
    expect(wrapper.text()).toContain("T");
    expect(wrapper.text()).toContain("¥");
    expect(wrapper.text()).toContain("元");
  });

  test("prefix and suffix slots override props", () => {
    const wrapper = mount(YdStatistic, {
      props: { value: 1, prefix: "old", suffix: "old" },
      slots: { prefix: "<b>P</b>", suffix: "<b>S</b>" },
    });
    expect(wrapper.find(".yd-statistic__prefix b").text()).toBe("P");
    expect(wrapper.find(".yd-statistic__suffix b").text()).toBe("S");
  });

  test("renders an up trend arrow when status is up", () => {
    const wrapper = mount(YdStatistic, { props: { value: 1, subTotal: 10, status: "up" } });
    expect(wrapper.find(".yd-statistic__trend--up").exists()).toBe(true);
    expect(wrapper.find(".yd-statistic__sub-total").text()).toContain("10");
  });

  test("renders a down trend arrow when status is down", () => {
    const wrapper = mount(YdStatistic, { props: { value: 1, subTotal: 10, status: "down" } });
    expect(wrapper.find(".yd-statistic__trend--down").exists()).toBe(true);
  });

  test("omits the trend when there is no status", () => {
    const wrapper = mount(YdStatistic, { props: { value: 1, subTotal: 10 } });
    expect(wrapper.find(".yd-statistic__trend").exists()).toBe(false);
  });

  test("applies the row layout style", () => {
    const wrapper = mount(YdStatistic, { props: { value: 1, layout: "row" } });
    expect(wrapper.find(".yd-statistic").attributes("style")).toContain("display: flex");
  });

  test("applies the align modifier class", () => {
    const wrapper = mount(YdStatistic, { props: { value: 1, align: "center" } });
    expect(wrapper.find(".yd-statistic--align-center").exists()).toBe(true);
  });

  test("uses a safe bgDecor URL", () => {
    const wrapper = mount(YdStatistic, {
      props: { value: 1, bgDecor: "https://example.com/bg.png", bgDecorColor: "#f00" },
    });
    const style = wrapper.find(".yd-statistic__bg-decor").attributes("style");
    expect(style).toContain("https://example.com/bg.png");
    expect(style).toContain("#f00");
  });

  test("rejects unsafe bgDecor URLs", () => {
    const wrapper = mount(YdStatistic, {
      props: { value: 1, bgDecor: "javascript:alert(1)" },
    });
    expect(wrapper.find(".yd-statistic__bg-decor").attributes("style")).toBeUndefined();
  });

  test("animates toward the target value", () => {
    let rafCb: (() => void) | null = null;
    vi.stubGlobal("requestAnimationFrame", (cb: () => void) => {
      rafCb = cb;
      return 1;
    });
    const wrapper = mount(YdStatistic, { props: { value: 100, animationDuration: 1000 } });
    rafCb!(performance.now() + 1000);
    expect(wrapper.find(".yd-statistic__value").text()).toBe("100");
  });

  test("cancels a pending animation frame on unmount", () => {
    vi.stubGlobal("requestAnimationFrame", () => 1);
    const cancelSpy = vi.fn();
    vi.stubGlobal("cancelAnimationFrame", cancelSpy);
    const wrapper = mount(YdStatistic, { props: { value: 50 } });
    wrapper.unmount();
    expect(cancelSpy).toHaveBeenCalled();
  });

  test("cancels the previous frame when the value changes mid-animation", async () => {
    vi.stubGlobal("requestAnimationFrame", () => 1);
    const cancelSpy = vi.fn();
    vi.stubGlobal("cancelAnimationFrame", cancelSpy);
    const wrapper = mount(YdStatistic, { props: { value: 50 } });
    await wrapper.setProps({ value: 80 });
    expect(cancelSpy).toHaveBeenCalled();
  });
});
