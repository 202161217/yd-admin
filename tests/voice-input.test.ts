/**
 * YdVoiceInput 测试（R17）
 *
 * 组件在 R17 后统一走 `useVoiceChat`（默认 `transcribe=false` = 只录音），
 * 所以这里同时覆盖：
 * - 默认的「只录音」路径（与 R17 之前行为一致）；
 * - `transcribe=true` 的「录音 + 识别」路径；
 * - 环境不支持识别时的自动降级。
 *
 * ⚠️ MediaRecorder 替身的 `stop()` **不派发 onstop**（真实实现是异步派发的），
 * 用例必须自己调 `emitStop()` 决定录音何时收尾。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import YdVoiceInput from "../src/components/base/voice-input/voice-input.vue";
import {
  AUDIO_RECORDER_BAR_COUNT,
  AUDIO_RECORDER_ERRORS,
  type AudioRecorderError,
} from "../src/composables/use-audio-recorder.js";
import type { VoiceChatResult } from "../src/composables/use-voice-chat.js";
import {
  installMockMediaRecorder,
  installMockSpeechRecognition,
  mockStream,
  resetMediaMocks,
  stubMediaDevices,
  type MockRecorderHandle,
} from "./helpers/media-mocks.js";

afterEach(() => resetMediaMocks());

/** 装好「能录音」的环境并返回替身句柄 */
function setupRecorderEnv(supportedTypes: string[] = ["audio/webm"]): MockRecorderHandle {
  const handle = installMockMediaRecorder({ supportedTypes });
  const { stream } = mockStream();
  stubMediaDevices({ getUserMedia: vi.fn().mockResolvedValue(stream) });
  return handle;
}

async function clickRecordButton(wrapper: ReturnType<typeof mount>): Promise<void> {
  await wrapper.find("button").trigger("click");
  await flushPromises();
  await nextTick();
}

function stopPayload(wrapper: ReturnType<typeof mount>): VoiceChatResult {
  const events = wrapper.emitted("stop");
  expect(events).toBeTruthy();
  return events?.[0]?.[0] as VoiceChatResult;
}

describe("YdVoiceInput — 基础渲染", () => {
  test("renders start button initially", () => {
    const wrapper = mount(YdVoiceInput);
    expect(wrapper.find("button").exists()).toBe(true);
    expect(wrapper.find(".yd-voice-input__btn--recording").exists()).toBe(false);
  });

  test("is disabled when disabled prop set", () => {
    const wrapper = mount(YdVoiceInput, { props: { disabled: true } });
    expect(wrapper.find("button").attributes("disabled")).toBeDefined();
  });

  test("录音中才渲染计时器 / 波形 / 取消按钮", async () => {
    setupRecorderEnv();
    const wrapper = mount(YdVoiceInput);

    expect(wrapper.find(".yd-voice-input__wave").exists()).toBe(false);
    expect(wrapper.find(".yd-voice-input__cancel").exists()).toBe(false);

    await clickRecordButton(wrapper);

    expect(wrapper.find(".yd-voice-input__wave").exists()).toBe(true);
    expect(wrapper.find(".yd-voice-input__timer").text()).toBe("00:00");
    expect(wrapper.find(".yd-voice-input__cancel").exists()).toBe(true);
  });
});

describe("YdVoiceInput — 不可用环境", () => {
  test("无 getUserMedia 时 emit error（机器码，不是文案）", async () => {
    stubMediaDevices(undefined);
    vi.stubGlobal("MediaRecorder", undefined);

    const wrapper = mount(YdVoiceInput);
    await clickRecordButton(wrapper);

    const emitted = wrapper.emitted("error")?.[0]?.[0] as AudioRecorderError;
    expect(emitted).toBe(AUDIO_RECORDER_ERRORS.unsupported);
    // 没有真的开始，就不该报「已开始」
    expect(wrapper.emitted("start")).toBeFalsy();
    expect(wrapper.find(".yd-voice-input__btn--recording").exists()).toBe(false);
  });

  test("disabled 时点击不发起录音", async () => {
    setupRecorderEnv();
    const wrapper = mount(YdVoiceInput, { props: { disabled: true } });

    await clickRecordButton(wrapper);
    expect(wrapper.emitted("start")).toBeFalsy();
  });
});

describe("YdVoiceInput — 只录音（默认）", () => {
  test("点击开始录音并同步 v-model:recording", async () => {
    const handle = setupRecorderEnv();
    const wrapper = mount(YdVoiceInput);

    await clickRecordButton(wrapper);

    expect(wrapper.emitted("start")).toBeTruthy();
    expect(wrapper.emitted("update:recording")).toEqual([[true]]);
    expect(wrapper.find(".yd-voice-input__btn--recording").exists()).toBe(true);
    expect(handle.instances[0].state).toBe("recording");
  });

  test("再次点击结束录音，stop 事件带 blob 与 mimeType", async () => {
    const handle = setupRecorderEnv(["audio/webm;codecs=opus"]);
    const wrapper = mount(YdVoiceInput);

    await clickRecordButton(wrapper);
    await clickRecordButton(wrapper);
    // 录音的 onstop 是异步的，由测试决定何时收尾
    handle.instances[0].emitStop();
    await nextTick();

    const payload = stopPayload(wrapper);
    expect(payload.blob.size).toBeGreaterThan(0);
    expect(payload.mimeType).toBe("audio/webm;codecs=opus");
    expect(typeof payload.duration).toBe("number");
    // 未开启识别 → 没有文本，消费方应把它当附件
    expect(payload.text).toBe("");
    expect(payload.fallbackToAttachment).toBe(true);

    const updates = wrapper.emitted("update:recording");
    expect(updates?.[updates.length - 1]).toEqual([false]);
    expect(wrapper.find(".yd-voice-input__btn--recording").exists()).toBe(false);
  });

  test("默认不创建识别实例（transcribe 默认 false）", async () => {
    setupRecorderEnv();
    const speech = installMockSpeechRecognition();
    const wrapper = mount(YdVoiceInput);

    await clickRecordButton(wrapper);
    expect(speech.instances).toHaveLength(0);

    await clickRecordButton(wrapper);
  });

  test("取消录音：emit cancel 且不产出 stop", async () => {
    const handle = setupRecorderEnv();
    const wrapper = mount(YdVoiceInput);

    await clickRecordButton(wrapper);
    await wrapper.find(".yd-voice-input__cancel").trigger("click");
    await nextTick();

    expect(wrapper.emitted("cancel")).toBeTruthy();
    expect(wrapper.emitted("stop")).toBeFalsy();
    expect(wrapper.find(".yd-voice-input__btn--recording").exists()).toBe(false);

    // 取消已摘掉 onstop，晚到的派发不应产出音频
    handle.instances[0].emitStop();
    await nextTick();
    expect(wrapper.emitted("stop")).toBeFalsy();
  });
});

describe("YdVoiceInput — 录音 + 识别（transcribe=true）", () => {
  test("stop 事件携带识别文本", async () => {
    const handle = setupRecorderEnv();
    const speech = installMockSpeechRecognition();
    const wrapper = mount(YdVoiceInput, { props: { transcribe: true } });

    await clickRecordButton(wrapper);
    expect(speech.instances[0].started).toBe(true);

    speech.instances[0].emitResult("你好世界");
    await nextTick();

    await clickRecordButton(wrapper);
    speech.instances[0].emitEnd();
    handle.instances[0].emitStop();
    await nextTick();

    const payload = stopPayload(wrapper);
    expect(payload.text).toBe("你好世界");
    expect(payload.fallbackToAttachment).toBe(false);
  });

  test("环境不支持识别时自动降级为纯音频，不报错", async () => {
    const handle = setupRecorderEnv();
    // 不安装 SpeechRecognition
    const wrapper = mount(YdVoiceInput, { props: { transcribe: true } });

    await clickRecordButton(wrapper);
    await clickRecordButton(wrapper);
    handle.instances[0].emitStop();
    await nextTick();

    const payload = stopPayload(wrapper);
    expect(payload.text).toBe("");
    expect(payload.fallbackToAttachment).toBe(true);
    expect(wrapper.emitted("error")).toBeFalsy();
  });

  test("识别报错时 emit error，但录音仍产出", async () => {
    const handle = setupRecorderEnv();
    const speech = installMockSpeechRecognition();
    const wrapper = mount(YdVoiceInput, { props: { transcribe: true } });

    await clickRecordButton(wrapper);
    speech.instances[0].emitError("not-allowed");
    await nextTick();

    expect(wrapper.emitted("error")?.[0]?.[0]).toBe("not-allowed");

    await clickRecordButton(wrapper);
    handle.instances[0].emitStop();
    await nextTick();

    expect(wrapper.emitted("stop")).toBeTruthy();
  });
});

describe("YdVoiceInput — 波形", () => {
  test("波形条数与振幅一一对应，高度由振幅驱动（各条不同）", async () => {
    setupRecorderEnv();
    const wrapper = mount(YdVoiceInput);

    await clickRecordButton(wrapper);

    const bars = wrapper.findAll(".yd-voice-input__bar");
    expect(bars).toHaveLength(AUDIO_RECORDER_BAR_COUNT);

    // 无 AudioContext → 待机波形（确定性图案），高度应当有起伏而不是一排等高柱
    const heights = bars.map((bar) => (bar.element as HTMLElement).style.height);
    expect(heights.every((h) => h.endsWith("px"))).toBe(true);
    expect(new Set(heights).size).toBeGreaterThan(1);
  });
});

describe("YdVoiceInput — 外部受控", () => {
  test("recording 置 true 时开始录音，置 false 时结束", async () => {
    const handle = setupRecorderEnv();
    const wrapper = mount(YdVoiceInput, { props: { recording: false } });

    await wrapper.setProps({ recording: true });
    await flushPromises();
    await nextTick();
    expect(wrapper.emitted("start")).toBeTruthy();

    await wrapper.setProps({ recording: false });
    await nextTick();
    handle.instances[0].emitStop();
    await nextTick();

    expect(wrapper.emitted("stop")).toBeTruthy();
  });
});
