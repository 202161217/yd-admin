/**
 * useAudioRecorder — `start()` 的代次守卫
 *
 * `recording` 守卫在 `await getUserMedia` **之后**才置 true，因此挡不住并发。
 * 两处后果都不是报错，而是**硬件泄漏**：取消之后麦克风自己开始录音；连点两次 start
 * 会留下一个永不 stop 的 MediaRecorder（浏览器录音指示一直亮着）。
 *
 * ⚠️ 探针必须用手动 resolve 的 pending 队列 —— `vi.fn(async () => stream)` 返回已
 * settle 的 promise，制造不出「await 期间发生了 cancel / 第二次 start」。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { effectScope } from "vue";
import { useAudioRecorder } from "../src/composables/use-audio-recorder.js";
import {
  installMockMediaRecorder,
  mockStream,
  resetMediaMocks,
  stubMediaDevices,
} from "./helpers/media-mocks.js";

afterEach(() => resetMediaMocks());

/** 一个可手动 resolve / reject 的 getUserMedia 队列 */
function installPendingGetUserMedia() {
  const pending: Array<{
    resolve: (s: unknown) => void;
    reject: (e: unknown) => void;
    stream: ReturnType<typeof mockStream>;
  }> = [];
  stubMediaDevices({
    getUserMedia: vi.fn(
      () =>
        new Promise((resolve, reject) => {
          const stream = mockStream();
          pending.push({ resolve, reject, stream });
        }),
    ),
  });
  return pending;
}

describe("useAudioRecorder — start() 代次：cancel 必须否决在飞的启动", () => {
  test("await 期间 cancel() ⇒ 启动不得继续，且麦克风必须被释放", async () => {
    const pending = installPendingGetUserMedia();
    const recorders = installMockMediaRecorder({ supportedTypes: ["audio/webm"] });
    const scope = effectScope();
    const rec = scope.run(() => useAudioRecorder())!;

    const p = rec.start();
    expect(pending.length).toBe(1);

    rec.cancel();
    pending[0].resolve(pending[0].stream.stream);

    expect(await p).toBe(false);
    expect(rec.recording.value).toBe(false);
    // 关键：刚拿到的麦克风必须在作废分支里被停掉
    expect(pending[0].stream.track.stop).toHaveBeenCalledTimes(1);
    // 不得创建 MediaRecorder —— 否则会留下一个没人 stop 的实例
    expect(recorders.instances.length).toBe(0);

    scope.stop();
  });

  test("cancel() 之后立刻再 start()：新的一次生效，旧的那次被丢弃", async () => {
    const pending = installPendingGetUserMedia();
    const recorders = installMockMediaRecorder({ supportedTypes: ["audio/webm"] });
    const scope = effectScope();
    const rec = scope.run(() => useAudioRecorder())!;

    const first = rec.start();
    rec.cancel();
    const second = rec.start();
    expect(pending.length).toBe(2);

    // 旧的先回来 —— 必须被丢弃
    pending[0].resolve(pending[0].stream.stream);
    expect(await first).toBe(false);
    expect(pending[0].stream.track.stop).toHaveBeenCalledTimes(1);
    expect(rec.recording.value).toBe(false);

    // 新的后回来 —— 正常生效
    pending[1].resolve(pending[1].stream.stream);
    expect(await second).toBe(true);
    expect(rec.recording.value).toBe(true);
    expect(recorders.instances.length).toBe(1);

    rec.cancel();
    scope.stop();
  });

  test("正对照：不取消时 start() 正常生效", async () => {
    const pending = installPendingGetUserMedia();
    const recorders = installMockMediaRecorder({ supportedTypes: ["audio/webm"] });
    const scope = effectScope();
    const rec = scope.run(() => useAudioRecorder())!;

    const p = rec.start();
    pending[0].resolve(pending[0].stream.stream);
    expect(await p).toBe(true);
    expect(rec.recording.value).toBe(true);
    expect(recorders.instances.length).toBe(1);
    expect(pending[0].stream.track.stop).not.toHaveBeenCalled();

    rec.cancel();
    scope.stop();
  });

  test("在飞的 getUserMedia 被拒且已作废时，不得写入 denied 错误", async () => {
    const pending = installPendingGetUserMedia();
    installMockMediaRecorder({ supportedTypes: ["audio/webm"] });
    const scope = effectScope();
    const onError = vi.fn();
    const rec = scope.run(() => useAudioRecorder({ onError }))!;

    const p = rec.start();
    rec.cancel();
    pending[0].reject(new Error("NotAllowedError"));

    expect(await p).toBe(false);
    expect(rec.error.value).toBeNull();
    expect(onError).not.toHaveBeenCalled();

    scope.stop();
  });
});

describe("useAudioRecorder — 并发两次 start() 不得留下孤儿录音器", () => {
  test("第二次 start() 使第一次作废，只创建一个 MediaRecorder", async () => {
    const pending = installPendingGetUserMedia();
    const recorders = installMockMediaRecorder({ supportedTypes: ["audio/webm"] });
    const scope = effectScope();
    const rec = scope.run(() => useAudioRecorder())!;

    const p1 = rec.start();
    const p2 = rec.start();
    // 两次都发出了 getUserMedia（`recording` 此刻仍是 false，这是缺陷的入口）
    expect(pending.length).toBe(2);

    pending[0].resolve(pending[0].stream.stream);
    pending[1].resolve(pending[1].stream.stream);

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toBe(false);
    expect(r2).toBe(true);
    // 第一路麦克风必须被停掉，且只有一个录音器实例
    expect(pending[0].stream.track.stop).toHaveBeenCalledTimes(1);
    expect(recorders.instances.length).toBe(1);
    expect(recorders.instances[0].state).toBe("recording");
    // 第二路仍在用，不得被误停
    expect(pending[1].stream.track.stop).not.toHaveBeenCalled();

    rec.cancel();
    scope.stop();
  });

  test("正对照：recording 为 true 时再 start() 直接返回 false，不发请求", async () => {
    const pending = installPendingGetUserMedia();
    installMockMediaRecorder({ supportedTypes: ["audio/webm"] });
    const scope = effectScope();
    const rec = scope.run(() => useAudioRecorder())!;

    const p = rec.start();
    pending[0].resolve(pending[0].stream.stream);
    expect(await p).toBe(true);

    expect(await rec.start()).toBe(false);
    expect(pending.length).toBe(1);

    rec.cancel();
    scope.stop();
  });

  test("换用 stream 作废分支：旧流被停、新流保留（顺序反转）", async () => {
    const pending = installPendingGetUserMedia();
    const recorders = installMockMediaRecorder({ supportedTypes: ["audio/webm"] });
    const scope = effectScope();
    const rec = scope.run(() => useAudioRecorder())!;

    const p1 = rec.start();
    const p2 = rec.start();

    // 新的先回来（S2 生效），旧的后回来（S1 作废）
    pending[1].resolve(pending[1].stream.stream);
    expect(await p2).toBe(true);

    pending[0].resolve(pending[0].stream.stream);
    expect(await p1).toBe(false);

    expect(pending[0].stream.track.stop).toHaveBeenCalledTimes(1);
    expect(pending[1].stream.track.stop).not.toHaveBeenCalled();
    expect(recorders.instances.length).toBe(1);
    expect(rec.recording.value).toBe(true);

    rec.cancel();
    scope.stop();
  });
});
