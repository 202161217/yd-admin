/**
 * YdStreamingText 测试 — 标签渲染、光标显隐、done 事件。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdStreamingText from "../src/components/base/streaming-text/streaming-text.vue";

describe("YdStreamingText — rendering", () => {
  test("renders slot content with default span tag", () => {
    const wrapper = mount(YdStreamingText, { slots: { default: "hello world" } });
    expect(wrapper.element.tagName).toBe("SPAN");
    expect(wrapper.text()).toContain("hello world");
  });

  test("renders custom tag", () => {
    const wrapper = mount(YdStreamingText, { props: { tag: "h3" }, slots: { default: "hi" } });
    expect(wrapper.element.tagName).toBe("H3");
  });

  test("shows default cursor", () => {
    const wrapper = mount(YdStreamingText, { slots: { default: "hi" } });
    expect(wrapper.find(".yd-streaming-text__cursor").exists()).toBe(true);
    expect(wrapper.find(".yd-streaming-text__cursor").text()).toBe("|");
  });

  test("hides cursor when showCursor is false", () => {
    const wrapper = mount(YdStreamingText, {
      props: { showCursor: false },
      slots: { default: "hi" },
    });
    expect(wrapper.find(".yd-streaming-text__cursor").exists()).toBe(false);
  });

  test("uses custom cursor character", () => {
    const wrapper = mount(YdStreamingText, {
      props: { cursor: "▌" },
      slots: { default: "hi" },
    });
    expect(wrapper.find(".yd-streaming-text__cursor").text()).toBe("▌");
  });

  test("adds streaming class when streaming", () => {
    const wrapper = mount(YdStreamingText, {
      props: { streaming: true },
      slots: { default: "hi" },
    });
    expect(wrapper.classes()).toContain("yd-streaming-text--streaming");
  });
});

describe("YdStreamingText — events", () => {
  test("emits done when streaming goes true to false", async () => {
    const wrapper = mount(YdStreamingText, {
      props: { streaming: true },
      slots: { default: "hi" },
    });
    await wrapper.setProps({ streaming: false });
    expect(wrapper.emitted("done")).toBeTruthy();
  });

  test("does not emit done on mount or when turning on", async () => {
    const wrapper = mount(YdStreamingText, {
      props: { streaming: false },
      slots: { default: "hi" },
    });
    await wrapper.setProps({ streaming: true });
    expect(wrapper.emitted("done")).toBeFalsy();
  });
});
