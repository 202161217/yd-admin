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
});
