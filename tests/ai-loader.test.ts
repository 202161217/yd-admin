/**
 * YdAiLoader 测试 — 动画变体、文字与无障碍标签。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdAiLoader from "../src/components/base/ai-loader/ai-loader.vue";

describe("YdAiLoader — variants", () => {
  test("defaults to shimmer", () => {
    const wrapper = mount(YdAiLoader);
    expect(wrapper.classes()).toContain("yd-ai-loader--shimmer");
  });

  test("applies variant class for each variant", () => {
    const variants = ["spinner", "shimmer", "dots", "pulse", "typing"] as const;
    for (const variant of variants) {
      const wrapper = mount(YdAiLoader, { props: { variant } });
      expect(wrapper.classes()).toContain(`yd-ai-loader--${variant}`);
    }
  });

  test("renders text when provided", () => {
    const wrapper = mount(YdAiLoader, { props: { text: "正在生成..." } });
    expect(wrapper.find(".yd-ai-loader__text").exists()).toBe(true);
    expect(wrapper.text()).toContain("正在生成...");
  });

  test("omits text span without text", () => {
    const wrapper = mount(YdAiLoader);
    expect(wrapper.find(".yd-ai-loader__text").exists()).toBe(false);
  });
});

describe("YdAiLoader — accessibility", () => {
  test("uses ariaLabel as aria-label", () => {
    const wrapper = mount(YdAiLoader, { props: { ariaLabel: "生成中" } });
    expect(wrapper.attributes("aria-label")).toBe("生成中");
  });

  test("falls back to text for aria-label", () => {
    const wrapper = mount(YdAiLoader, { props: { text: "加载中" } });
    expect(wrapper.attributes("aria-label")).toBe("加载中");
  });

  test("sets role status", () => {
    const wrapper = mount(YdAiLoader);
    expect(wrapper.attributes("role")).toBe("status");
  });
});
