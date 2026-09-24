/**
 * useVoice 表征测试 — 验证在不支持 Web Speech API 环境下安全降级、API 表面稳定。
 */
import { expect, test, describe } from "vite-plus/test";
import { useVoice } from "../src/composables/use-voice";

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
