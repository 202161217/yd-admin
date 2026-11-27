/**
 * 录音计时器不应是 live region（WCAG 2.2.2「暂停、停止、隐藏」）。
 *
 * 读屏用户按下录音后，计时文本每秒刷新一次；只要它位于 `aria-live` 区域内，
 * 读屏就会**每秒播报一次**「00:01」「00:02」……，把用户需要的其他播报全部挤掉，
 * 且无法暂停。同族的 `streaming-text` / `streaming-markdown` 都把播报策略交给
 * 使用者（`live="off"`），可见变化不默认进读屏。
 *
 * 判据：录音状态下 `.yd-voice-input__timer` 的**祖先链**上不得出现 `aria-live`。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import YdVoiceInput from "../src/components/base/voice-input/voice-input.vue";
import {
  installMockMediaRecorder,
  mockStream,
  resetMediaMocks,
  stubMediaDevices,
} from "./helpers/media-mocks.js";

afterEach(() => {
  resetMediaMocks();
  vi.useRealTimers();
});

function setupRecorderEnv() {
  const handle = installMockMediaRecorder({ supportedTypes: ["audio/webm"] });
  const { stream } = mockStream();
  stubMediaDevices({ getUserMedia: vi.fn().mockResolvedValue(stream) });
  return handle;
}

async function startRecording(wrapper: ReturnType<typeof mount>): Promise<void> {
  await wrapper.find("button").trigger("click");
  await flushPromises();
  await nextTick();
}

function liveRegionAncestor(el: Element | null): Element | null {
  let cur: Element | null = el;
  while (cur) {
    if (cur.hasAttribute("aria-live") || cur.getAttribute("role") === "status") return cur;
    cur = cur.parentElement;
  }
  return null;
}

describe("YdVoiceInput 计时器与 live region", () => {
  test("recording timer is not inside an aria-live region", async () => {
    setupRecorderEnv();
    const wrapper = mount(YdVoiceInput, { attachTo: document.body });
    await startRecording(wrapper);

    const timer = wrapper.find(".yd-voice-input__timer");
    expect(timer.exists(), "timer must render while recording").toBe(true);
    // 正对照：计时文本确实在变化（否则「不播报」是因为没内容，而不是修复生效）
    expect(timer.text()).toMatch(/^\d{2}:\d{2}$/);

    expect(liveRegionAncestor(timer.element)).toBeNull();
    wrapper.unmount();
    document.body.innerHTML = "";
  });

  test("the timer still updates every second (moving it out of live region changes nothing visually)", async () => {
    setupRecorderEnv();
    // ⚠️ 假定时器必须在录音启动**之前**安装：`duration` 的 setInterval 在 start() 里创建，
    // 后装假定时器捕获不到已存在的真实 interval（实测会一直停在 00:00）。
    vi.useFakeTimers();
    const wrapper = mount(YdVoiceInput, { attachTo: document.body });
    await startRecording(wrapper);
    const timer = wrapper.find(".yd-voice-input__timer");
    expect(timer.exists()).toBe(true);

    const before = timer.text();
    vi.advanceTimersByTime(3100);
    await nextTick();
    await nextTick();

    expect(wrapper.find(".yd-voice-input__timer").text()).not.toBe(before);
    wrapper.unmount();
    document.body.innerHTML = "";
  });
});
