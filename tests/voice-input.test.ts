/**
 * YdVoiceInput 测试 — 初始渲染、点击状态、录制权限缺失时的错误回调。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdVoiceInput from "../src/components/base/voice-input/voice-input.vue";

describe("YdVoiceInput", () => {
  test("renders start button initially", () => {
    const wrapper = mount(YdVoiceInput);
    expect(wrapper.find("button").exists()).toBe(true);
    expect(wrapper.find(".yd-voice-input__btn--recording").exists()).toBe(false);
  });

  test("is disabled when disabled prop set", () => {
    const wrapper = mount(YdVoiceInput, { props: { disabled: true } });
    expect(wrapper.find("button").attributes("disabled")).toBeDefined();
  });

  test("emits error when media devices unsupported", async () => {
    // 模拟无 mediaDevices
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: undefined,
    });
    const wrapper = mount(YdVoiceInput);
    await wrapper.find("button").trigger("click");
    await new Promise((r) => setTimeout(r, 0));
    expect(wrapper.emitted("error")).toBeTruthy();
  });

  test("emits start and update:recording via mocked media", async () => {
    const mockStream = { getTracks: () => [] };
    const mockRecorder = vi.fn(function (this: any, stream: unknown) {
      this.stream = stream;
      this.state = "inactive";
      this.mimeType = "audio/webm";
      this.ondataavailable = null;
      this.onstop = null;
    });
    mockRecorder.prototype.start = function () {
      this.state = "recording";
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: { getUserMedia: async () => mockStream },
      });
    };
    mockRecorder.prototype.stop = function () {
      this.state = "inactive";
      this.onstop?.();
    };

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: async () => mockStream },
    });
    (globalThis as any).MediaRecorder = mockRecorder;

    const wrapper = mount(YdVoiceInput);
    await wrapper.find("button").trigger("click");
    await new Promise((r) => setTimeout(r, 0));
    expect(wrapper.emitted("start")).toBeTruthy();
    expect(wrapper.emitted("update:recording")).toBeTruthy();
    expect(wrapper.find(".yd-voice-input__btn--recording").exists()).toBe(true);

    // 停止录音
    await wrapper.find("button").trigger("click");
    await new Promise((r) => setTimeout(r, 0));
    expect(wrapper.emitted("stop")).toBeTruthy();
    expect(wrapper.emitted("update:recording")?.[1]).toEqual([false]);
  });
});
