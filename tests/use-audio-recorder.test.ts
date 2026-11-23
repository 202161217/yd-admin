/**
 * useAudioRecorder 测试（R17）
 *
 * 分两段：
 * 1. 三个导出纯函数（`pickAudioMimeType` / `computeAudioLevels` / `createIdleLevels`）—— 精确值断言；
 * 2. 组合式的**降级矩阵** —— happy-dom 里 `MediaRecorder` / `getUserMedia` / `AudioContext`
 *    全都不存在，正好用来逐条覆盖「缺什么会怎样」。
 *
 * ⚠️ 环境注记：`supported` 是在 `useAudioRecorder()` **调用那一刻**求值的
 * （读 `navigator.mediaDevices.getUserMedia` 与 `MediaRecorder`），所以 stub 必须在调用之前装好。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { effectScope } from "vue";
import {
  pickAudioMimeType,
  computeAudioLevels,
  createIdleLevels,
  useAudioRecorder,
  AUDIO_MIME_CANDIDATES,
  AUDIO_RECORDER_BAR_COUNT,
  AUDIO_RECORDER_LEVEL_INTERVAL,
  AUDIO_RECORDER_ERRORS,
  type UseAudioRecorderReturn,
} from "../src/composables/use-audio-recorder.js";
import {
  installMockMediaRecorder,
  mockStream,
  resetMediaMocks,
  stubMediaDevices,
} from "./helpers/media-mocks.js";

/* ── 环境 stub ──────────────────────────────────────────────────────────── */

afterEach(() => resetMediaMocks());

/* ── 纯函数 ─────────────────────────────────────────────────────────────── */

describe("pickAudioMimeType", () => {
  test("没有 isTypeSupported 时返回空串（语义是「不指定」）", () => {
    expect(pickAudioMimeType(null)).toBe("");
    expect(pickAudioMimeType(undefined)).toBe("");
  });

  test("返回**第一个**被支持的类型（按候选优先级，不是最后一个）", () => {
    const supported = new Set(["audio/ogg;codecs=opus", "audio/mp4"]);
    expect(pickAudioMimeType((t) => supported.has(t))).toBe("audio/ogg;codecs=opus");
  });

  test("全不支持时返回空串", () => {
    expect(pickAudioMimeType(() => false)).toBe("");
  });

  test("某个候选抛错时跳过并继续试下一个", () => {
    const probe = vi.fn((type: string) => {
      if (type === AUDIO_MIME_CANDIDATES[0]) throw new Error("boom");
      return type === AUDIO_MIME_CANDIDATES[1];
    });
    expect(pickAudioMimeType(probe)).toBe(AUDIO_MIME_CANDIDATES[1]);
    expect(probe).toHaveBeenCalledTimes(2);
  });

  test("候选列表可覆盖", () => {
    expect(pickAudioMimeType((t) => t === "audio/x-custom", ["audio/a", "audio/x-custom"])).toBe(
      "audio/x-custom",
    );
  });
});

describe("computeAudioLevels", () => {
  test("静音（全 128）→ 全 0", () => {
    const data = Array.from({ length: 64 }, () => 128);
    expect(computeAudioLevels(data, 8)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });

  test("全 0 → 全 1；全 255 → ≈0.992（8 位 PCM 中位是 128，两侧幅度不对称）", () => {
    const low = Array.from({ length: 32 }, () => 0);
    expect(computeAudioLevels(low, 4)).toEqual([1, 1, 1, 1]);
    // 255 距中位只有 127 步（0 距中位 128 步），所以满量程上限也不是 1 —— 这是数据格式的固有性质
    const high = Array.from({ length: 32 }, () => 255);
    const levels = computeAudioLevels(high, 4);
    expect(levels.every((v) => Math.abs(v - 127 / 128) < 1e-9)).toBe(true);
  });

  test("前静音后满幅 → 前半 0、后半 1（分段覆盖到末尾样本）", () => {
    const data = [...Array.from({ length: 16 }, () => 128), ...Array.from({ length: 16 }, () => 0)];
    expect(computeAudioLevels(data, 2)).toEqual([0, 1]);
  });

  test("样本数少于段数时每段仍有值且不越界", () => {
    // 3 个样本切 8 段：靠 Math.max(start + 1, ...) 保证每段至少 1 个样本
    const levels = computeAudioLevels([128, 0, 128], 8);
    expect(levels).toHaveLength(8);
    expect(levels.every((v) => Number.isFinite(v))).toBe(true);
    expect(levels).toEqual([0, 0, 0, 1, 1, 1, 0, 0]);
  });

  test("空数据 → 长度仍为 barCount 的全 0", () => {
    expect(computeAudioLevels([], 5)).toEqual([0, 0, 0, 0, 0]);
  });

  test("barCount <= 0 → 空数组", () => {
    expect(computeAudioLevels([1, 2, 3], 0)).toEqual([]);
  });

  test("结果始终 clamp 在 0~1", () => {
    const data = Array.from({ length: 64 }, (_, i) => (i % 2 ? 0 : 255));
    const levels = computeAudioLevels(data, 8);
    expect(levels.every((v) => v >= 0 && v <= 1)).toBe(true);
  });
});

describe("createIdleLevels", () => {
  test("默认 12 条，值域 (0, 1]", () => {
    const levels = createIdleLevels();
    expect(levels).toHaveLength(AUDIO_RECORDER_BAR_COUNT);
    expect(levels.every((v) => v > 0 && v <= 1)).toBe(true);
  });

  test("量级与真实语音对齐（0.06~0.3），不会顶到 1", () => {
    // 顶到 1 的话，呈现层加增益后会被 clamp 成一排等高柱子（待机看起来像爆音）
    const levels = createIdleLevels();
    expect(Math.min(...levels)).toBeCloseTo(0.06, 6);
    expect(Math.max(...levels)).toBeLessThan(0.35);
  });

  test("确定性：两次调用完全一致（不是随机图案）", () => {
    expect(createIdleLevels(6)).toEqual(createIdleLevels(6));
  });

  test("保留原图案 (8 + (i * 7) % 18)，线性压到 0.06~0.3", () => {
    const expected = [0, 1, 2, 3, 4].map((i) => 0.06 + ((8 + ((i * 7) % 18) - 8) / 17) * 0.24);
    expect(createIdleLevels(5)).toEqual(expected);
  });

  test("各条互不相同（呈现为起伏而不是等高柱）", () => {
    const levels = createIdleLevels();
    expect(new Set(levels).size).toBe(levels.length);
  });

  test("条数可自定义", () => {
    expect(createIdleLevels(3)).toHaveLength(3);
  });

  /**
   * 非有限 / 负数入参归一（第九十轮）。
   *
   * 与 `computeAudioLevels` 是同一族缺陷，但危害更早：`createIdleLevels` 在
   * **组合式构造期**就被调用（`levels` 的初值），所以 `barCount: Infinity`
   * 会让组件挂载即 OOM —— 实测 `--max-old-space-size=256` 直接进程崩溃，
   * 而不是抛一个可捕获的 `Invalid array length`（`for` 循环 push 不像
   * `Array.from({length})` 会提前校验）。`NaN` / 负数则静默返回空数组：
   * 波形区一根柱子都没有，看起来像组件坏了。
   *
   * 断言里刻意不写 `createIdleLevels(Infinity)` 的**耗时**上限 —— 修好之后它是
   * O(1) 的早退，旧实现下这个断言根本走不到（进程先崩）。
   */
  test("barCount 非有限值 / 负数一律不炸，落回默认条数", () => {
    expect(createIdleLevels(Number.POSITIVE_INFINITY)).toHaveLength(AUDIO_RECORDER_BAR_COUNT);
    expect(createIdleLevels(Number.NaN)).toHaveLength(AUDIO_RECORDER_BAR_COUNT);
    expect(createIdleLevels(-3)).toHaveLength(AUDIO_RECORDER_BAR_COUNT);
    // `computeAudioLevels` 对同一入参返回空数组 —— 两者口径必须一致，否则
    // 「待机 12 根 / 录音中 0 根」会在开始录音的瞬间跳变
    expect(createIdleLevels(Number.NaN)).toEqual(createIdleLevels());
  });

  test("barCount 小数向下取整，与 computeAudioLevels 取整口径一致", () => {
    expect(createIdleLevels(2.7)).toHaveLength(2);
    expect(createIdleLevels(2.7)).toEqual(createIdleLevels(2));
  });

  test("barCount 上限 256（与 computeAudioLevels 同一上限）", () => {
    expect(createIdleLevels(1000)).toHaveLength(256);
  });
});

/* ── 组合式：不可用环境 ─────────────────────────────────────────────────── */

describe("useAudioRecorder — 不可用环境", () => {
  test("无 getUserMedia → supported=false，start() 返回 false 并置 unsupported", async () => {
    stubMediaDevices(undefined);
    vi.stubGlobal("MediaRecorder", undefined);

    const recorder = useAudioRecorder();
    expect(recorder.supported.value).toBe(false);
    await expect(recorder.start()).resolves.toBe(false);
    expect(recorder.error.value).toBe(AUDIO_RECORDER_ERRORS.unsupported);
    expect(recorder.recording.value).toBe(false);
  });

  test("只有 getUserMedia、没有 MediaRecorder → 同样不可用（录音需要两者）", async () => {
    stubMediaDevices({ getUserMedia: vi.fn() });
    vi.stubGlobal("MediaRecorder", undefined);

    const recorder = useAudioRecorder();
    expect(recorder.supported.value).toBe(false);
    await expect(recorder.start()).resolves.toBe(false);
    expect(recorder.error.value).toBe(AUDIO_RECORDER_ERRORS.unsupported);
  });

  test("用户拒绝授权 → denied", async () => {
    stubMediaDevices({ getUserMedia: vi.fn().mockRejectedValue(new Error("NotAllowedError")) });
    installMockMediaRecorder();

    const recorder = useAudioRecorder();
    await expect(recorder.start()).resolves.toBe(false);
    expect(recorder.error.value).toBe(AUDIO_RECORDER_ERRORS.denied);
    expect(recorder.recording.value).toBe(false);
  });

  test("onError 回调同步收到错误码", async () => {
    stubMediaDevices(undefined);
    vi.stubGlobal("MediaRecorder", undefined);

    const onError = vi.fn();
    const recorder = useAudioRecorder({ onError });
    await recorder.start();
    expect(onError).toHaveBeenCalledWith(AUDIO_RECORDER_ERRORS.unsupported);
  });

  test("无 AudioContext 时 levels 退化为待机波形且 usingAnalyser=false", async () => {
    const { stream } = mockStream();
    installMockMediaRecorder();
    stubMediaDevices({ getUserMedia: vi.fn().mockResolvedValue(stream) });

    const recorder = useAudioRecorder();
    await recorder.start();

    expect(recorder.recording.value).toBe(true);
    expect(recorder.usingAnalyser.value).toBe(false);
    expect(recorder.levels.value).toEqual(createIdleLevels());
    recorder.cancel();
  });
});

/* ── 组合式：数值选项归一（第九十轮） ──────────────────────────────────── */

/**
 * `barCount` / `levelInterval` 是消费者可传的选项，`?? 默认值` 只挡 `undefined`。
 *
 * 判据取自**真实副作用**而不是内部变量（后者在闭包里观测不到）：
 * - `levels` 的初值长度就是 `barCount` 落点；
 * - `setInterval` 的第二个实参就是 `levelInterval` 落点。
 *
 * 这两条在旧实现下必然失败：`barCount: Infinity` 会让用例本身把进程打爆
 * （所以断言写成「长度为默认值」而不去 catch）；`levelInterval: NaN` 则
 * 让 `setInterval` 的实参是 `NaN` 而不是默认的 100。
 */
describe("useAudioRecorder — 数值选项归一", () => {
  function installAnalyserOnly() {
    class AudioContextStub {
      createAnalyser() {
        return {
          fftSize: 256,
          smoothingTimeConstant: 0.7,
          getByteTimeDomainData() {},
        };
      }
      createMediaStreamSource() {
        return { connect: () => {} };
      }
      close() {
        return Promise.resolve();
      }
    }
    vi.stubGlobal("AudioContext", AudioContextStub);
  }

  test("barCount 非有限值 / 负数落回默认，不会构造期 OOM", () => {
    // 旧实现：Infinity 在 createIdleLevels 的 for 循环里一直 push 到 OOM，
    // 这行根本执行不完 —— 修复后是 O(1) 早退
    const a = useAudioRecorder({ barCount: Number.POSITIVE_INFINITY });
    expect(a.levels.value).toHaveLength(AUDIO_RECORDER_BAR_COUNT);

    const b = useAudioRecorder({ barCount: Number.NaN });
    expect(b.levels.value).toHaveLength(AUDIO_RECORDER_BAR_COUNT);

    const c = useAudioRecorder({ barCount: -5 });
    expect(c.levels.value).toHaveLength(AUDIO_RECORDER_BAR_COUNT);
  });

  test("barCount 上限 256，避免消费者传入超大值拖垮渲染", () => {
    const recorder = useAudioRecorder({ barCount: 100000 });
    expect(recorder.levels.value).toHaveLength(256);
  });

  test("barCount: 0 是合法值（不要波形）", () => {
    const recorder = useAudioRecorder({ barCount: 0 });
    expect(recorder.levels.value).toHaveLength(0);
  });

  test("levelInterval 非有限值 / 0 / 负数落回默认 100ms", async () => {
    installAnalyserOnly();
    const { stream } = mockStream();
    installMockMediaRecorder();
    stubMediaDevices({ getUserMedia: vi.fn().mockResolvedValue(stream) });

    const spy = vi.spyOn(globalThis, "setInterval");
    try {
      for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, -100, 0]) {
        spy.mockClear();
        const recorder = useAudioRecorder({ barCount: 4, levelInterval: bad });
        await recorder.start();
        const periods = spy.mock.calls.map((c) => c[1]);
        // 一个是 durationTimer(1000)，一个是 levelTimer(levelInterval)
        expect(periods).toContain(AUDIO_RECORDER_LEVEL_INTERVAL);
        expect(periods).not.toContain(bad);
        recorder.cancel();
      }
    } finally {
      spy.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  test("正向对照：合法 levelInterval 原样生效", async () => {
    installAnalyserOnly();
    const { stream } = mockStream();
    installMockMediaRecorder();
    stubMediaDevices({ getUserMedia: vi.fn().mockResolvedValue(stream) });

    const spy = vi.spyOn(globalThis, "setInterval");
    try {
      const recorder = useAudioRecorder({ barCount: 4, levelInterval: 250 });
      await recorder.start();
      expect(spy.mock.calls.map((c) => c[1])).toContain(250);
      recorder.cancel();
    } finally {
      spy.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});

/* ── 组合式：录音成功路径 ───────────────────────────────────────────────── */
describe("useAudioRecorder — 录音", () => {
  test("stop() 产出 blob / mimeType 并触发 onStop", async () => {
    const { stream } = mockStream();
    const { instances } = installMockMediaRecorder({ supportedTypes: ["audio/webm;codecs=opus"] });
    stubMediaDevices({ getUserMedia: vi.fn().mockResolvedValue(stream) });

    const onStop = vi.fn();
    const recorder = useAudioRecorder({ onStop });

    await expect(recorder.start()).resolves.toBe(true);
    expect(recorder.recording.value).toBe(true);

    recorder.stop();
    expect(onStop).not.toHaveBeenCalled(); // onstop 是异步派发的

    instances[0].emitStop();
    expect(onStop).toHaveBeenCalledTimes(1);
    const result = onStop.mock.calls[0][0];
    expect(result.mimeType).toBe("audio/webm;codecs=opus");
    expect(result.blob.size).toBeGreaterThan(0);
    expect(typeof result.duration).toBe("number");
    expect(recorder.recording.value).toBe(false);
  });

  test("stop() 会释放麦克风轨道", async () => {
    const { stream, track } = mockStream();
    const { instances } = installMockMediaRecorder();
    stubMediaDevices({ getUserMedia: vi.fn().mockResolvedValue(stream) });

    const recorder = useAudioRecorder();
    await recorder.start();
    recorder.stop();
    instances[0].emitStop();

    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  test("cancel() 不触发 onStop，也不产出音频", async () => {
    const { stream } = mockStream();
    const { instances } = installMockMediaRecorder();
    stubMediaDevices({ getUserMedia: vi.fn().mockResolvedValue(stream) });

    const onStop = vi.fn();
    const onRecordingChange = vi.fn();
    const recorder = useAudioRecorder({ onStop, onRecordingChange });

    await recorder.start();
    recorder.cancel();

    expect(onStop).not.toHaveBeenCalled();
    expect(recorder.recording.value).toBe(false);
    expect(recorder.duration.value).toBe(0);
    // cancel 只报告一次「结束」；若没摘掉 onstop，晚到的派发会再报一次
    expect(onRecordingChange.mock.calls).toEqual([[true], [false]]);

    // cancel 已经摘掉 onstop，晚到的派发不应复活链路
    instances[0].emitStop();
    expect(onStop).not.toHaveBeenCalled();
    expect(onRecordingChange.mock.calls).toEqual([[true], [false]]);
  });

  test("协商全部不支持时不传 options（交给浏览器自己挑）", async () => {
    const { stream } = mockStream();
    const { instances } = installMockMediaRecorder({ supportedTypes: [] });
    stubMediaDevices({ getUserMedia: vi.fn().mockResolvedValue(stream) });

    const recorder = useAudioRecorder();
    await recorder.start();

    expect(instances[0].options).toBeUndefined();
    recorder.cancel();
  });

  test("协商说支持但构造抛错 → 退化为不带选项再构造一次", async () => {
    const { stream } = mockStream();
    const { instances, attempts } = installMockMediaRecorder({
      supportedTypes: ["audio/webm"],
      throwOnOptions: true,
    });
    stubMediaDevices({ getUserMedia: vi.fn().mockResolvedValue(stream) });

    const recorder = useAudioRecorder();
    await expect(recorder.start()).resolves.toBe(true);

    // 两次尝试：先带协商结果（抛错），再不带选项（成功）
    expect(attempts).toEqual([{ mimeType: "audio/webm" }, undefined]);
    expect(instances).toHaveLength(1);
    expect(instances[0].options).toBeUndefined();
    recorder.cancel();
  });

  test("onRecordingChange 报告开始与结束", async () => {
    const { stream } = mockStream();
    const { instances } = installMockMediaRecorder();
    stubMediaDevices({ getUserMedia: vi.fn().mockResolvedValue(stream) });

    const onRecordingChange = vi.fn();
    const recorder = useAudioRecorder({ onRecordingChange });

    await recorder.start();
    expect(onRecordingChange).toHaveBeenLastCalledWith(true);

    recorder.stop();
    instances[0].emitStop();
    expect(onRecordingChange).toHaveBeenLastCalledWith(false);
  });

  test("effectScope 停止时自动释放麦克风", async () => {
    const { stream, track } = mockStream();
    installMockMediaRecorder();
    stubMediaDevices({ getUserMedia: vi.fn().mockResolvedValue(stream) });

    const scope = effectScope();
    const recorder = scope.run(() => useAudioRecorder()) as UseAudioRecorderReturn;

    await recorder.start();
    expect(recorder.recording.value).toBe(true);

    scope.stop();
    expect(recorder.recording.value).toBe(false);
    expect(track.stop).toHaveBeenCalledTimes(1);
  });
});
