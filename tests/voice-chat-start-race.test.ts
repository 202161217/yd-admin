/**
 * useVoiceChat — 启动中的 cancel / 并发 start
 *
 * `phase` 要等 `await recorder.start()` 返回才置 `recording`，这期间一直是 `idle`。
 * 因此 `cancel()` 的 `if (phase === idle) return` 会在最需要它的那一刻空跑 ——
 * 用户点了取消，界面回到待机，麦克风却在之后开始录音。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { effectScope } from "vue";
import { useVoiceChat } from "../src/composables/use-voice-chat.js";
import {
  installMockMediaRecorder,
  mockStream,
  resetMediaMocks,
  stubMediaDevices,
} from "./helpers/media-mocks.js";

afterEach(() => resetMediaMocks());

function installPendingGetUserMedia() {
  const pending: Array<{
    resolve: (s: unknown) => void;
    stream: ReturnType<typeof mockStream>;
  }> = [];
  stubMediaDevices({
    getUserMedia: vi.fn(
      () =>
        new Promise((resolve) => {
          const stream = mockStream();
          pending.push({ resolve, stream });
        }),
    ),
  });
  return pending;
}

describe("useVoiceChat — 启动中的 cancel 必须真的生效", () => {
  test("await 期间 cancel() ⇒ 不得进入 recording，麦克风必须被释放", async () => {
    const pending = installPendingGetUserMedia();
    const recorders = installMockMediaRecorder({ supportedTypes: ["audio/webm"] });
    const scope = effectScope();
    const vc = scope.run(() => useVoiceChat({ transcribe: false }))!;

    const p = vc.start();
    expect(vc.phase.value).toBe("idle");

    vc.cancel();
    // 取消之后相位仍是 idle（这正是缺陷的入口）
    expect(vc.phase.value).toBe("idle");

    pending[0].resolve(pending[0].stream.stream);
    expect(await p).toBe(false);
    expect(vc.phase.value).toBe("idle");
    // 关键：不得留下正在录音的实例，且麦克风必须被停
    expect(pending[0].stream.track.stop).toHaveBeenCalledTimes(1);
    expect(recorders.instances.length).toBe(0);

    scope.stop();
  });

  test("cancel() 后立刻再 start()：新的一次生效，旧的那次丢弃", async () => {
    const pending = installPendingGetUserMedia();
    const recorders = installMockMediaRecorder({ supportedTypes: ["audio/webm"] });
    const scope = effectScope();
    const vc = scope.run(() => useVoiceChat({ transcribe: false }))!;

    const first = vc.start();
    vc.cancel();
    const second = vc.start();
    expect(pending.length).toBe(2);

    pending[0].resolve(pending[0].stream.stream);
    expect(await first).toBe(false);
    expect(vc.phase.value).toBe("idle");
    expect(pending[0].stream.track.stop).toHaveBeenCalledTimes(1);

    pending[1].resolve(pending[1].stream.stream);
    expect(await second).toBe(true);
    expect(vc.phase.value).toBe("recording");
    expect(recorders.instances.length).toBe(1);

    vc.cancel();
    scope.stop();
  });

  test("正对照：不取消时 start() 正常进入 recording", async () => {
    const pending = installPendingGetUserMedia();
    const recorders = installMockMediaRecorder({ supportedTypes: ["audio/webm"] });
    const scope = effectScope();
    const vc = scope.run(() => useVoiceChat({ transcribe: false }))!;

    const p = vc.start();
    pending[0].resolve(pending[0].stream.stream);
    expect(await p).toBe(true);
    expect(vc.phase.value).toBe("recording");
    expect(pending[0].stream.track.stop).not.toHaveBeenCalled();
    expect(recorders.instances.length).toBe(1);

    vc.cancel();
    scope.stop();
  });

  test("正对照：idle 下的 cancel() 不产生 phaseChange 事件", async () => {
    installPendingGetUserMedia();
    installMockMediaRecorder({ supportedTypes: ["audio/webm"] });
    const scope = effectScope();
    const onPhaseChange = vi.fn();
    const vc = scope.run(() => useVoiceChat({ transcribe: false, onPhaseChange }))!;

    vc.cancel();
    expect(onPhaseChange).not.toHaveBeenCalled();
    expect(vc.phase.value).toBe("idle");

    scope.stop();
  });
});
