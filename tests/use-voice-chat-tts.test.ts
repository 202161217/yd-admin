/**
 * use-voice-chat TTS（SpeechSynthesis 输出侧）测试（I3 / W5-3）。
 *
 * happy-dom 不提供 speechSynthesis / SpeechSynthesisUtterance，
 * 用可编程桩驱动生命周期（onstart / onend / onerror）。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { useVoiceChat } from "../src/composables/use-voice-chat";

class UtteranceStub {
  text: string;
  lang = "";
  rate = 1;
  pitch = 1;
  voice: { name: string } | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

interface SynthStub {
  speak: ReturnType<typeof vi.fn>;
  cancel: ReturnType<typeof vi.fn>;
  getVoices: () => Array<{ name: string }>;
}

function installSynth(voices: Array<{ name: string }> = []) {
  const synth: SynthStub = {
    speak: vi.fn(),
    cancel: vi.fn(),
    getVoices: () => voices,
  };
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal("SpeechSynthesisUtterance", UtteranceStub);
  return synth;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useVoiceChat TTS", () => {
  test("环境不支持时 ttsSupported=false，speak/stopSpeaking 静默 no-op", () => {
    const { ttsSupported, speaking, speak, stopSpeaking } = useVoiceChat();
    expect(ttsSupported).toBe(false);
    expect(() => speak("你好")).not.toThrow();
    expect(() => stopSpeaking()).not.toThrow();
    expect(speaking.value).toBe(false);
  });

  test("speak 创建 utterance 并透传 lang/rate/pitch/voice，onstart/onend 驱动 speaking", () => {
    const synth = installSynth([{ name: "Tingting" }]);
    const { ttsSupported, speaking, speak } = useVoiceChat();
    expect(ttsSupported).toBe(true);

    speak("你好，世界", { lang: "zh-CN", rate: 1.2, pitch: 0.9, voiceName: "Tingting" });
    expect(synth.speak).toHaveBeenCalledTimes(1);
    const u = synth.speak.mock.calls[0]![0] as UtteranceStub;
    expect(u.text).toBe("你好，世界");
    expect(u.lang).toBe("zh-CN");
    expect(u.rate).toBe(1.2);
    expect(u.pitch).toBe(0.9);
    expect(u.voice?.name).toBe("Tingting");

    u.onstart?.();
    expect(speaking.value).toBe(true);
    u.onend?.();
    expect(speaking.value).toBe(false);
  });

  test("未知 voiceName 不抛错、回落默认音色", () => {
    const synth = installSynth([]);
    const { speak } = useVoiceChat();
    expect(() => speak("hi", { voiceName: "nope" })).not.toThrow();
    const u = synth.speak.mock.calls[0]![0] as UtteranceStub;
    expect(u.voice).toBeNull();
  });

  test("再次 speak 先 cancel 当前朗读；stopSpeaking 复位 speaking", () => {
    const synth = installSynth();
    const { speaking, speak, stopSpeaking } = useVoiceChat();
    speak("第一段");
    const u1 = synth.speak.mock.calls[0]![0] as UtteranceStub;
    u1.onstart?.();
    expect(speaking.value).toBe(true);

    speak("第二段");
    expect(synth.cancel).toHaveBeenCalled();
    expect(speaking.value).toBe(false); // stopSpeaking 已复位

    const u2 = synth.speak.mock.calls[1]![0] as UtteranceStub;
    u2.onstart?.();
    stopSpeaking();
    // speak 每次都会先 cancel 清队列（含空闲态的预防性清理）：speak×2 + 显式 stopSpeaking
    expect(synth.cancel).toHaveBeenCalledTimes(3);
    expect(speaking.value).toBe(false);
  });

  test("onerror 同样复位 speaking（不悬挂）", () => {
    const synth = installSynth();
    const { speaking, speak } = useVoiceChat();
    speak("hi");
    const u = synth.speak.mock.calls[0]![0] as UtteranceStub;
    u.onstart?.();
    u.onerror?.();
    expect(speaking.value).toBe(false);
  });
});
