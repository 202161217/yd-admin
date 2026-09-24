/**
 * YdTokenCounter 测试 — token 数量格式化、标签与费用估算。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdTokenCounter from "../src/components/base/token-counter/token-counter.vue";

describe("YdTokenCounter", () => {
  test("formats plain counts below 1000", () => {
    const wrapper = mount(YdTokenCounter, { props: { count: 500 } });
    expect(wrapper.text()).toContain("500");
  });

  test("formats thousands as k", () => {
    const wrapper = mount(YdTokenCounter, { props: { count: 1234 } });
    expect(wrapper.text()).toContain("1.2k");
  });

  test("formats millions as M", () => {
    const wrapper = mount(YdTokenCounter, { props: { count: 1500000 } });
    expect(wrapper.text()).toContain("1.5M");
  });

  test("renders the label", () => {
    const wrapper = mount(YdTokenCounter, { props: { count: 100, label: "本次回答" } });
    expect(wrapper.text()).toContain("本次回答");
  });

  test("shows estimated cost when enabled with a price", () => {
    const wrapper = mount(YdTokenCounter, {
      props: { count: 2000, showEstimate: true, pricePer1kTokens: 0.01 },
    });
    expect(wrapper.text()).toContain("$0.02");
  });

  test("omits cost estimate when showEstimate is false", () => {
    const wrapper = mount(YdTokenCounter, {
      props: { count: 2000, showEstimate: false, pricePer1kTokens: 0.01 },
    });
    expect(wrapper.text()).not.toContain("$");
  });

  test("omits cost estimate when price is zero", () => {
    const wrapper = mount(YdTokenCounter, { props: { count: 2000, showEstimate: true } });
    expect(wrapper.text()).not.toContain("$");
  });

  test("applies size modifier class", () => {
    const wrapper = mount(YdTokenCounter, { props: { count: 10, size: "small" } });
    expect(wrapper.classes()).toContain("yd-token-counter--small");
  });

  test("formats exact thousands without a trailing .0", () => {
    const wrapper = mount(YdTokenCounter, { props: { count: 2000 } });
    expect(wrapper.text()).toContain("2k");
    expect(wrapper.text()).not.toContain("2.0k");
  });
});

describe("YdTokenCounter 上下文占用（R18）", () => {
  test("无 contextLength 时不渲染占用条", () => {
    const wrapper = mount(YdTokenCounter, { props: { count: 10_000 } });
    expect(wrapper.find(".yd-token-counter__usage").exists()).toBe(false);
  });

  test("contextLength 为非法值时不渲染占用条（窗口未知 ≠ 0%）", () => {
    for (const contextLength of [0, -1, Number.NaN]) {
      const wrapper = mount(YdTokenCounter, { props: { count: 10_000, contextLength } });
      expect(wrapper.find(".yd-token-counter__usage").exists()).toBe(false);
    }
  });

  test("contextLength 走千 token 单位：64k / 128k ⇒ 50%", () => {
    const wrapper = mount(YdTokenCounter, { props: { count: 64_000, contextLength: 128 } });
    const bar = wrapper.find(".yd-token-counter__usage");
    expect(bar.exists()).toBe(true);
    expect(bar.find(".yd-token-counter__usage-fill").attributes("style")).toContain("width: 50%");
  });

  test("占用条是带完整 aria 的 progressbar", () => {
    const wrapper = mount(YdTokenCounter, {
      props: { count: 64_000, contextLength: 128, label: "上下文" },
    });
    const bar = wrapper.find(".yd-token-counter__usage");
    expect(bar.attributes("role")).toBe("progressbar");
    expect(bar.attributes("aria-valuemin")).toBe("0");
    expect(bar.attributes("aria-valuemax")).toBe("100");
    expect(bar.attributes("aria-valuenow")).toBe("50");
    // 纯数字对用户无意义，valuetext 给人类可读串
    const valueText = bar.attributes("aria-valuetext") ?? "";
    expect(valueText).toContain("64k");
    expect(valueText).toContain("128k");
    expect(valueText).toContain("50");
    expect(bar.attributes("aria-label")).toBe("上下文");
  });

  test("未传 label 时 progressbar 退回 i18n 名称", () => {
    const wrapper = mount(YdTokenCounter, { props: { count: 1_000, contextLength: 128 } });
    const label = wrapper.find(".yd-token-counter__usage").attributes("aria-label") ?? "";
    expect(label.length).toBeGreaterThan(0);
    expect(label).not.toBe("tokenCounter.contextUsage");
  });

  // 首参是占用百分比（用 100k 窗口把百分比直接映射成 count）
  test.each([
    [0, "normal"],
    [74, "normal"],
    [75, "warning"],
    [89, "warning"],
    [90, "danger"],
    [100, "danger"],
  ] as const)("占用率 %s ⇒ 档位 %s", (percent, level) => {
    const wrapper = mount(YdTokenCounter, {
      props: { count: percent * 1000, contextLength: 100 },
    });
    expect(wrapper.find(".yd-token-counter__usage").classes()).toContain(
      `yd-token-counter__usage--${level}`,
    );
  });
});
