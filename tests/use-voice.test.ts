/**
 * useVoice 测试（R17 扩充）
 *
 * 原有 2 例只做「不支持环境下 API 表面稳定」的表征。R17 改了本模块的三处核心行为
 * （`resultIndex` 增量遍历、`abort()` 与 `stop()` 分流、新增 `onError`），
 * 这里补上直接覆盖 —— 链路层（`use-voice-chat.test.ts`）虽然也间接覆盖了，
 * 但那是「链路不出错」，测不出「本模块自己错了」。
 */
import { expect, test, describe, vi, afterEach } from "vite-plus/test";
import { useVoice } from "../src/composables/use-voice";
import { installMockSpeechRecognition, resetMediaMocks } from "./helpers/media-mocks.js";

afterEach(() => resetMediaMocks());

describe("useVoice fallback", () => {
  test("exposes stable API and does not throw when unsupported", () => {
    const voice = useVoice();
    expect(typeof voice.supported.value).toBe("boolean");
    expect(voice.listening.value).toBe(false);
    expect(voice.transcript.value).toBe("");
    expect(typeof voice.start).toBe("function");
    expect(typeof voice.stop).toBe("function");
    expect(() => {
      voice.start();
      voice.stop();
      voice.reset();
    }).not.toThrow();
    voice.reset();
    expect(voice.transcript.value).toBe("");
  });

  test("reset clears transcript", () => {
    const voice = useVoice();
    voice.transcript.value = "hello";
    voice.reset();
    expect(voice.transcript.value).toBe("");
  });
});

describe("useVoice — 结果累积", () => {
  test("多轮 final 结果按增量累积，不重复（从 resultIndex 起遍历）", () => {
    const speech = installMockSpeechRecognition();
    const voice = useVoice();
    voice.start();
    const engine = speech.instances[0];

    engine.emitResult("第一句");
    engine.emitResult("第二句");

    // 从 0 遍历会得到「第一句第一句第二句」
    expect(voice.transcript.value).toBe("第一句第二句");
  });

  test("interim 与 final 分流；final 到达后清空 interim", () => {
    const speech = installMockSpeechRecognition();
    const voice = useVoice();
    voice.start();
    const engine = speech.instances[0];

    engine.emitResult("你好", { final: false });
    expect(voice.interim.value).toBe("你好");
    expect(voice.transcript.value).toBe("");

    engine.emitResult("你好世界", { final: true });
    expect(voice.transcript.value).toBe("你好世界");
    // 同一句话不该同时以「已确认」和「识别中」两种形态出现
    expect(voice.interim.value).toBe("");
  });
});

describe("useVoice — stop / abort / onEnd", () => {
  test("stop() 立即置 listening=false，但引擎收尾时才触发 onEnd", () => {
    const speech = installMockSpeechRecognition();
    const onEnd = vi.fn();
    const voice = useVoice({ onEnd });
    voice.start();

    voice.stop();
    expect(voice.listening.value).toBe(false); // 界面立刻反馈
    expect(onEnd).not.toHaveBeenCalled(); // 引擎还没收尾

    speech.instances[0].emitEnd();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(voice.interim.value).toBe("");
  });

  test("abort() 丢弃在途结果，并触发 onEnd", () => {
    const speech = installMockSpeechRecognition();
    const onEnd = vi.fn();
    const voice = useVoice({ onEnd });
    voice.start();

    voice.abort();
    expect(speech.instances[0].aborted).toBe(true);
    expect(voice.listening.value).toBe(false);
    expect(voice.interim.value).toBe("");
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});

describe("useVoice — 错误", () => {
  test("onError 收到错误码，error 可被 reset 清掉", () => {
    const speech = installMockSpeechRecognition();
    const onError = vi.fn();
    const voice = useVoice({ onError });
    voice.start();

    speech.instances[0].emitError("not-allowed");
    expect(onError).toHaveBeenCalledWith("not-allowed");
    expect(voice.error.value).toBe("not-allowed");

    voice.reset();
    expect(voice.error.value).toBeNull();
    expect(voice.transcript.value).toBe("");
  });

  test("start() 清掉上一轮的错误", () => {
    const speech = installMockSpeechRecognition();
    const voice = useVoice();
    voice.start();
    speech.instances[0].emitError("no-speech");
    expect(voice.error.value).toBe("no-speech");

    voice.start();
    expect(voice.error.value).toBeNull();
  });
});
