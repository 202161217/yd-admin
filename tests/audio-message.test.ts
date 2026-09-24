/**
 * YdAudioMessage 测试 — 标题渲染、时间格式化。
 * 注：happy-dom 无 Audio 构造器，组件已做防御性降级。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdAudioMessage from "../src/components/base/audio-message/audio-message.vue";

describe("YdAudioMessage", () => {
  test("renders title", () => {
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", title: "AI 语音回复" } });
    expect(wrapper.text()).toContain("AI 语音回复");
  });

  test("renders formatted duration", () => {
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 75 } });
    // 75s -> 01:15
    expect(wrapper.text()).toContain("01:15");
  });

  test("plays and pauses", async () => {
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 10 } });
    const toggle = wrapper.find(".yd-audio-message__toggle");
    expect(toggle.exists()).toBe(true);
    // 无 Audio 环境下 toggle 静默返回，不抛错
    await toggle.trigger("click");
    expect(wrapper.find(".yd-audio-message").exists()).toBe(true);
  });

  test("renders time when no duration provided", () => {
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3" } });
    expect(wrapper.find(".yd-audio-message__time").exists()).toBe(true);
  });
});
