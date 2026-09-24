/**
 * useVoiceChat 测试（R17）
 *
 * 重点在**两路 join**：录音（MediaRecorder.onstop）与识别（SpeechRecognition.onend）
 * 各自异步收尾，谁先到都有可能。所有用例都围绕「任意顺序下只产出一次」展开 ——
 * 这正是把逻辑收进 composable 的理由，也是它最容易写错的地方。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { useVoiceChat, VOICE_CHAT_PHASES } from "../src/composables/use-voice-chat.js";
import {
  AUDIO_RECORDER_BAR_COUNT,
  AUDIO_RECORDER_ERRORS,
} from "../src/composables/use-audio-recorder.js";
import {
  installMockMediaRecorder,
  installMockSpeechRecognition,
  mockStream,
  resetMediaMocks,
  stubMediaDevices,
  type MockRecorderHandle,
  type MockSpeechHandle,
  type MockSpeechInstance,
} from "./helpers/media-mocks.js";

afterEach(() => resetMediaMocks());

interface Env {
  recorder: MockRecorderHandle;
  speech: MockSpeechHandle;
}

/**
 * 装好一套可用的录音 + 识别环境。
 *
 * `speech: false` 表示**不安装** `SpeechRecognition`（走降级路径），
 * 此时返回的 handle 是空的（保持类型一致，省掉测试里的 `!`）。
 */
function setupEnv(options: { speech?: boolean; supportedTypes?: string[] } = {}): Env {
  const recorder = installMockMediaRecorder({
    supportedTypes: options.supportedTypes ?? ["audio/webm"],
  });
  const { stream } = mockStream();
  stubMediaDevices({ getUserMedia: vi.fn().mockResolvedValue(stream) });
  const speech =
    options.speech === false
      ? { instances: [] as MockSpeechInstance[] }
      : installMockSpeechRecognition();
  return { recorder, speech };
}

function lastRecorder(env: Env) {
  const instance = env.recorder.instances[env.recorder.instances.length - 1];
  if (!instance) throw new Error("没有创建 MediaRecorder 实例");
  return instance;
}

function lastSpeech(env: Env): MockSpeechInstance {
  const instance = env.speech.instances[env.speech.instances.length - 1];
  if (!instance) throw new Error("没有创建 SpeechRecognition 实例");
  return instance;
}

/* ── 启动与降级 ─────────────────────────────────────────────────────────── */

describe("useVoiceChat — 启动", () => {
  test("录音不可用时 start() 返回 false，不进入任何阶段，也不启动识别", async () => {
    installMockMediaRecorder();
    stubMediaDevices(undefined);
    installMockSpeechRecognition();

    const chat = useVoiceChat();
    await expect(chat.start()).resolves.toBe(false);
    expect(chat.phase.value).toBe(VOICE_CHAT_PHASES.idle);
    expect(chat.error.value).toBe(AUDIO_RECORDER_ERRORS.unsupported);
  });

  test("start() 成功后进入 recording，录音与识别同时开跑", async () => {
    const env = setupEnv();
    const chat = useVoiceChat();

    await expect(chat.start()).resolves.toBe(true);
    expect(chat.phase.value).toBe(VOICE_CHAT_PHASES.recording);
    expect(chat.recording.value).toBe(true);
    expect(lastRecorder(env).state).toBe("recording");
    expect(lastSpeech(env).started).toBe(true);

    chat.cancel();
  });

  test("已在录音时重复 start() 返回 false（不叠加第二路）", async () => {
    const env = setupEnv();
    const chat = useVoiceChat();

    await chat.start();
    await expect(chat.start()).resolves.toBe(false);
    expect(env.recorder.instances).toHaveLength(1);

    chat.cancel();
  });

  test("转发录音时长与振幅（无 AudioContext 时为待机波形）", async () => {
    setupEnv();
    const chat = useVoiceChat();

    await chat.start();
    expect(chat.levels.value).toHaveLength(AUDIO_RECORDER_BAR_COUNT);
    expect(chat.usingAnalyser.value).toBe(false);

    chat.cancel();
  });

  test("transcribe=false → 完全不创建识别实例", async () => {
    const env = setupEnv();
    const chat = useVoiceChat({ transcribe: false });

    expect(chat.speechSupported.value).toBe(false);
    await chat.start();
    expect(env.speech.instances).toHaveLength(0);

    chat.cancel();
  });
});

/* ── 降级为纯附件 ───────────────────────────────────────────────────────── */

describe("useVoiceChat — 无 Web Speech 时降级", () => {
  test("不装 SpeechRecognition → 只录音，产出 text 为空、fallbackToAttachment=true", async () => {
    const env = setupEnv({ speech: false });
    const onResult = vi.fn();
    const chat = useVoiceChat({ onResult });

    expect(chat.speechSupported.value).toBe(false);
    await expect(chat.start()).resolves.toBe(true);
    expect(chat.phase.value).toBe(VOICE_CHAT_PHASES.recording);

    chat.stop();
    expect(chat.phase.value).toBe(VOICE_CHAT_PHASES.finalizing);

    lastRecorder(env).emitStop();
    expect(onResult).toHaveBeenCalledTimes(1);
    const result = onResult.mock.calls[0][0];
    expect(result.text).toBe("");
    expect(result.fallbackToAttachment).toBe(true);
    expect(result.blob.size).toBeGreaterThan(0);
    expect(chat.phase.value).toBe(VOICE_CHAT_PHASES.idle);
  });
});

/* ── 两路 join ─────────────────────────────────────────────────────────── */

describe("useVoiceChat — 两路 join", () => {
  test("录音先收尾、识别后收尾：两路到齐才产出一次", async () => {
    const env = setupEnv();
    const onResult = vi.fn();
    const chat = useVoiceChat({ onResult });

    await chat.start();
    chat.stop();
    expect(chat.phase.value).toBe(VOICE_CHAT_PHASES.finalizing);

    // 录音先回：识别还没消息，不能产出
    lastRecorder(env).emitStop();
    expect(onResult).not.toHaveBeenCalled();
    expect(chat.phase.value).toBe(VOICE_CHAT_PHASES.finalizing);

    // 识别只送结果还不够，要等 onend 才算收尾
    lastSpeech(env).emitResult("你好世界");
    expect(onResult).not.toHaveBeenCalled();

    lastSpeech(env).emitEnd();
    expect(onResult).toHaveBeenCalledTimes(1);
    const result = onResult.mock.calls[0][0];
    expect(result.text).toBe("你好世界");
    expect(result.fallbackToAttachment).toBe(false);
    expect(chat.phase.value).toBe(VOICE_CHAT_PHASES.idle);
  });

  test("识别先收尾、录音后收尾：同样只产出一次", async () => {
    const env = setupEnv();
    const onResult = vi.fn();
    const chat = useVoiceChat({ onResult });

    await chat.start();
    chat.stop();

    // 识别先回
    lastSpeech(env).emitResult("早上好");
    lastSpeech(env).emitEnd();
    expect(onResult).not.toHaveBeenCalled();

    // 录音后回
    lastRecorder(env).emitStop();
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult.mock.calls[0][0].text).toBe("早上好");
  });

  test("识别在录音期间因静音自行结束：stop() 不再空等", async () => {
    const env = setupEnv();
    const onResult = vi.fn();
    const chat = useVoiceChat({ onResult });

    await chat.start();
    const speech = lastSpeech(env);
    speech.emitResult("先说了一句");
    speech.emitEnd();

    // 引擎自己结束了，但录音还在继续 —— 阶段不该被它带走
    expect(chat.phase.value).toBe(VOICE_CHAT_PHASES.recording);

    chat.stop();
    lastRecorder(env).emitStop();
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult.mock.calls[0][0].text).toBe("先说了一句");
  });

  test("多轮识别结果累积且不重复（resultIndex 从增量处遍历）", async () => {
    const env = setupEnv();
    const onResult = vi.fn();
    const chat = useVoiceChat({ onResult });

    await chat.start();
    const speech = lastSpeech(env);
    speech.emitResult("第一句");
    speech.emitResult("第二句");
    // 从 0 遍历会把「第一句」再追加一遍 → 变成「第一句第一句第二句」
    expect(chat.transcript.value).toBe("第一句第二句");

    chat.stop();
    speech.emitEnd();
    lastRecorder(env).emitStop();
    expect(onResult.mock.calls[0][0].text).toBe("第一句第二句");
  });

  test("onPhaseChange 依次报告 recording → finalizing → idle", async () => {
    const env = setupEnv();
    const phases: string[] = [];
    const chat = useVoiceChat({ onPhaseChange: (phase) => phases.push(phase) });

    await chat.start();
    chat.stop();
    lastRecorder(env).emitStop();
    lastSpeech(env).emitEnd();

    expect(phases).toEqual(["recording", "finalizing", "idle"]);
  });
});

/* ── 后处理与错误 ───────────────────────────────────────────────────────── */

describe("useVoiceChat — 后处理与错误", () => {
  test("transformTranscript 在产出前改写文本", async () => {
    const env = setupEnv();
    const onResult = vi.fn();
    const chat = useVoiceChat({
      transformTranscript: (text) => text.replace(/。$/, ""),
      onResult,
    });

    await chat.start();
    chat.stop();
    lastSpeech(env).emitResult("你好。");
    lastSpeech(env).emitEnd();
    lastRecorder(env).emitStop();

    expect(onResult.mock.calls[0][0].text).toBe("你好");
  });

  test("识别报错不影响录音产出（错误记录在 error 上）", async () => {
    const env = setupEnv();
    const onResult = vi.fn();
    const chat = useVoiceChat({ onResult });

    await chat.start();
    lastSpeech(env).emitError("not-allowed");
    expect(chat.error.value).toBe("not-allowed");

    chat.stop();
    lastRecorder(env).emitStop();
    expect(onResult).toHaveBeenCalledTimes(1);
  });

  test("onError 同时收到录音与识别错误码", async () => {
    const env = setupEnv();
    const onError = vi.fn();
    const chat = useVoiceChat({ onError });

    await chat.start();
    lastSpeech(env).emitError("no-speech");
    expect(onError).toHaveBeenCalledWith("no-speech");

    chat.cancel();
  });
});

/* ── 取消 ───────────────────────────────────────────────────────────────── */

describe("useVoiceChat — 取消", () => {
  test("cancel() 中止识别、丢弃录音，且晚到的两路回调不复活链路", async () => {
    const env = setupEnv();
    const onResult = vi.fn();
    const chat = useVoiceChat({ onResult });

    await chat.start();
    const speech = lastSpeech(env);
    const recorder = lastRecorder(env);

    chat.cancel();
    expect(chat.phase.value).toBe(VOICE_CHAT_PHASES.idle);
    expect(chat.recording.value).toBe(false);
    expect(speech.aborted).toBe(true);

    recorder.emitStop();
    speech.emitEnd();
    expect(onResult).not.toHaveBeenCalled();
  });

  test("idle 时 cancel() 是空操作", () => {
    const chat = useVoiceChat();
    expect(() => chat.cancel()).not.toThrow();
    expect(chat.phase.value).toBe(VOICE_CHAT_PHASES.idle);
  });

  test("停止后可以再次开始（状态已复位）", async () => {
    const env = setupEnv();
    const onResult = vi.fn();
    const chat = useVoiceChat({ onResult });

    await chat.start();
    chat.stop();
    lastSpeech(env).emitResult("第一次");
    lastSpeech(env).emitEnd();
    lastRecorder(env).emitStop();
    expect(chat.phase.value).toBe(VOICE_CHAT_PHASES.idle);

    await expect(chat.start()).resolves.toBe(true);
    expect(chat.phase.value).toBe(VOICE_CHAT_PHASES.recording);
    // reset 过：上一轮的文本不会带进这一轮
    expect(chat.transcript.value).toBe("");

    chat.cancel();
  });
});
