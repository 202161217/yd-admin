/**
 * 麦克风录音组合式（R17）
 *
 * 从 `YdVoiceInput` 里把 MediaRecorder 那段逻辑抽出来，原因有三：
 *
 * 1. `useVoiceChat`（录音 → 识别 → 文本）也要用它 —— 逻辑留在组件里就只能复制一份；
 * 2. 波形振幅从「按 `i` 算的假高度」换成 `AnalyserNode` **真实振幅**后，采样循环需要
 *    自己的生命周期（`setInterval` + `AudioContext`），塞在组件里会让组件同时管渲染和
 *    Web Audio 资源，泄漏点很多；
 * 3. 这些 Web API 在 happy-dom 里**全都不存在**，集中到一处才好把降级路径写清楚、测全。
 *
 * ## 降级矩阵（每一条都有单测）
 *
 * | 环境 | 行为 |
 * | --- | --- |
 * | 无 `navigator.mediaDevices.getUserMedia` | `supported=false`，`start()` 返回 `false` 并置 `error` |
 * | 无 `MediaRecorder` | 同上（只有 getUserMedia 不够，录音还要 MediaRecorder） |
 * | 无 `AudioContext` | 录音照常，`levels` 退化为**确定性待机波形**，`usingAnalyser=false` |
 * | `MediaRecorder.isTypeSupported` 全不支持 | 不传 `mimeType`，交给浏览器自己挑（`mimeType=""`） |
 * | 带协商出的 `mimeType` 构造仍抛错 | 退化为不带选项再构造一次 |
 */

import { getCurrentScope, onScopeDispose, ref, type Ref } from "vue";

/* ────────────────────────────────────────────────────────────────────────────
 * 常量与纯函数（导出以便单测，且不依赖任何浏览器 API）
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * 候选 MIME 类型，按优先级排列。
 *
 * 原实现把 `audio/webm` 硬编码进两处（构造 MediaRecorder 与兜底 Blob），
 * 在 Safari 上会直接抛 `NotSupportedError` —— Safari 只认 `audio/mp4`。
 * 改为协商：逐个问 `MediaRecorder.isTypeSupported`，全不支持就不传、让浏览器自己挑。
 */
export const AUDIO_MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
] as const;

/** 录音链路的错误码（**机器值**，不是 UI 文案；消费方自行决定怎么展示） */
export const AUDIO_RECORDER_ERRORS = {
  /** 环境缺少 getUserMedia / MediaRecorder */
  unsupported: "Recording not supported",
  /** 用户拒绝授权或设备不可用 */
  denied: "Microphone access denied",
  /** getUserMedia 成功但 MediaRecorder 构造失败 */
  initFailed: "Recorder unavailable",
} as const;

export type AudioRecorderError = (typeof AUDIO_RECORDER_ERRORS)[keyof typeof AUDIO_RECORDER_ERRORS];

/** 波形条数 */
export const AUDIO_RECORDER_BAR_COUNT = 12;

/** 振幅采样间隔（毫秒） */
export const AUDIO_RECORDER_LEVEL_INTERVAL = 100;

/** `AnalyserNode` 的 FFT 大小（取时域样本数）；256 点让每段有足够样本算 RMS */
const ANALYSER_FFT_SIZE = 256;

/**
 * 协商一个可用的 MIME 类型。
 *
 * @param isTypeSupported `MediaRecorder.isTypeSupported`；不可用时返回 `""`（表示「不指定」）
 * @returns 可用的 MIME 类型，或 `""` 表示交给浏览器决定
 */
export function pickAudioMimeType(
  isTypeSupported?: ((type: string) => boolean) | null,
  candidates: readonly string[] = AUDIO_MIME_CANDIDATES,
): string {
  if (typeof isTypeSupported !== "function") return "";
  for (const type of candidates) {
    try {
      if (isTypeSupported(type)) return type;
    } catch {
      // 某些实现对畸形串会抛错；协商本来就是「挨个试」，跳过继续即可
    }
  }
  return "";
}

/**
 * 把时域采样转成每段一个的振幅值（0~1）。
 *
 * 用**时域**数据算 RMS 而不是频域：需求是「真实振幅」，时域 RMS 正是振幅的量度；
 * 频域能量分布会把高频噪声也放大，视觉上跳动与说话音量不成比例。
 *
 * ⚠️ 返回值是**诚实的 RMS**（不做显示增益）——增益属于呈现层，放在组件里。
 * 单测因此能断言精确数值。
 *
 * @param data 时域采样（0~255，静音为 128）
 * @param barCount 分段数
 */
export function computeAudioLevels(data: ArrayLike<number>, barCount: number): number[] {
  // `barCount` 是公开导出函数的入参，`<= 0` 挡不住 `Infinity` / `NaN`：
  //  - `Infinity`：循环会一直跑到内存耗尽（实测 5.3s 后才在 Array.from 处抛
  //    `Invalid array length`），期间主线程完全被占住；
  //  - `NaN`：`NaN <= 0` 为 false，循环条件恒 false，返回空数组（静默）。
  // 取整并落到 [0, 256]：可视化条数超过音轨长度的分段已经没有意义。
  const count = Number.isFinite(barCount) ? Math.min(256, Math.max(0, Math.floor(barCount))) : 0;
  if (count === 0) return [];
  const total = data.length;
  if (total === 0) return Array.from({ length: count }, () => 0);

  const levels: number[] = [];
  for (let bar = 0; bar < count; bar++) {
    // 用「起止下标」而不是步长累加，保证最后一段一定覆盖到末尾样本
    const start = Math.floor((bar * total) / count);
    const end = Math.max(start + 1, Math.floor(((bar + 1) * total) / count));
    let sumSquares = 0;
    let sampleCount = 0;
    for (let i = start; i < end && i < total; i++) {
      const centered = ((data[i] ?? 128) - 128) / 128;
      sumSquares += centered * centered;
      sampleCount += 1;
    }
    const rms = sampleCount > 0 ? Math.sqrt(sumSquares / sampleCount) : 0;
    levels.push(Math.min(1, rms));
  }
  return levels;
}

/**
 * 待机波形（没有 `AudioContext` 时的降级）。
 *
 * 刻意保留原来那套**确定性**图案（`8 + (i * 7) % 18`，值域 8~25），而不是输出全 0：
 * 全 0 会让波形塌成一条直线，在只做 SSR / 无 Web Audio 的环境里看起来像坏了。
 *
 * ⚠️ 但**不能**把它归一化到 0~1：呈现层对真实振幅有一层显示增益（正常说话的
 * RMS 只有 0.05~0.3，不放大根本看不出起伏），待机值若顶到 1，经同一层增益后
 * 会被 clamp 成一排**等高柱子**，看起来像正在爆音而不是静音待机。
 * 所以这里把图案压到与真实语音同一量级（0.06~0.3），让两条路径在同一映射下
 * 呈现一致的高低起伏。
 */
export function createIdleLevels(barCount: number = AUDIO_RECORDER_BAR_COUNT): number[] {
  // 与 `computeAudioLevels` 同一套取整 / 上限口径（两者都是公开导出函数，入参未受类型系统保护），
  // 但**非法值回落默认条数**而不是空数组：这是待机波形，空数组意味着波形区一根柱子
  // 都没有，看起来像组件坏了。`0` 例外 —— 那是显式的「不要波形」，保持空数组。
  // `Infinity` 尤其危险：旧实现会在 `for` 循环里一直 push 到 OOM（实测
  // `--max-old-space-size=256` 直接进程崩溃，而不是抛可捕获的 `Invalid array length`，
  // 因为这里不是 `Array.from({length})`）。
  const count =
    typeof barCount === "number" && Number.isFinite(barCount) && barCount >= 0
      ? Math.min(256, Math.floor(barCount))
      : AUDIO_RECORDER_BAR_COUNT;
  const levels: number[] = [];
  for (let i = 0; i < count; i++) {
    const pattern = 8 + ((i * 7) % 18);
    levels.push(0.06 + ((pattern - 8) / 17) * 0.24);
  }
  return levels;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 组合式
 * ──────────────────────────────────────────────────────────────────────────── */

export interface AudioRecorderResult {
  blob: Blob;
  /** 实际录制时长（秒，浮点） */
  duration: number;
  /** 实际使用的 MIME 类型（浏览器未报告时为空串） */
  mimeType: string;
}

export interface UseAudioRecorderOptions {
  /** 波形条数，默认 12 */
  barCount?: number;
  /** 振幅采样间隔（毫秒），默认 100 */
  levelInterval?: number;
  /** 候选 MIME 类型，默认 `AUDIO_MIME_CANDIDATES` */
  mimeTypes?: readonly string[];
  /** 正常结束录音（`stop()`）时回调；`cancel()` 不触发 */
  onStop?: (result: AudioRecorderResult) => void;
  /** 出错时回调（同时会写入 `error` ref） */
  onError?: (message: AudioRecorderError) => void;
  /** 录音状态变化回调（`start` 成功 / `stop` / `cancel` 各一次） */
  onRecordingChange?: (recording: boolean) => void;
}

export interface UseAudioRecorderReturn {
  /** 环境是否具备录音能力（`getUserMedia` **且** `MediaRecorder`） */
  supported: Ref<boolean>;
  recording: Ref<boolean>;
  /** 已录时长（秒，整数，每秒刷新一次） */
  duration: Ref<number>;
  /**
   * 实时振幅，长度恒为 `barCount`，值域 0~1。
   * 无 `AudioContext` 时为确定性待机波形（见 `createIdleLevels`，量级刻意与真实语音对齐）。
   */
  levels: Ref<number[]>;
  /** `levels` 是否由真实 `AnalyserNode` 驱动（false = 待机波形） */
  usingAnalyser: Ref<boolean>;
  error: Ref<AudioRecorderError | null>;
  /** 开始录音；返回是否真的开始（不支持 / 拒绝授权时为 false） */
  start: () => Promise<boolean>;
  /** 正常结束并产出音频 */
  stop: () => void;
  /** 取消：不产出音频、不触发 `onStop` */
  cancel: () => void;
}

function getRecorderCtor(): typeof MediaRecorder | null {
  if (typeof MediaRecorder === "undefined") return null;
  return MediaRecorder;
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

export function useAudioRecorder(options: UseAudioRecorderOptions = {}): UseAudioRecorderReturn {
  /**
   * ⚠️ 两个数值选项都必须归一（第九十轮）。它们由消费者传入，`?? 默认值` 只挡 `undefined`：
   *
   * - `barCount` 在**构造期**就进 `createIdleLevels()`，`Infinity` 会让组件挂载即 OOM，
   *   `NaN` / 负数则得到空波形（`levels.length === 0`，UI 上一根柱子都没有）；
   * - `levelInterval` 驱动 `setInterval`，`NaN` / 负数被浏览器钳到 ≈4ms ⇒ 每个 tick 都
   *   跑一次 `getByteTimeDomainData` + RMS 计算并写 `levels` ref，等于用满主线程做可视化；
   *   `Infinity` 则让波形**永不刷新**（计时器合法的最大延时是 2^31-1）。
   *
   * `0` 对 `barCount` 是合法值（不要波形），对 `levelInterval` 则按 `setInterval` 的
   * 语义视为非法 —— 归一到默认值，因为 0ms 采样是忙循环而非有意义的配置。
   */
  const rawBarCount = options.barCount;
  /** `0` 是合法值（显式的「不要波形」），与 `createIdleLevels` 的口径一致 */
  const barCount =
    typeof rawBarCount === "number" && Number.isFinite(rawBarCount) && rawBarCount >= 0
      ? Math.min(256, Math.floor(rawBarCount))
      : AUDIO_RECORDER_BAR_COUNT;
  const rawLevelInterval = options.levelInterval;
  const levelInterval =
    typeof rawLevelInterval === "number" &&
    Number.isFinite(rawLevelInterval) &&
    rawLevelInterval > 0
      ? rawLevelInterval
      : AUDIO_RECORDER_LEVEL_INTERVAL;

  const canRecord =
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function" &&
    getRecorderCtor() !== null;

  const supported = ref(canRecord);
  const recording = ref(false);
  const duration = ref(0);
  const levels = ref<number[]>(createIdleLevels(barCount));
  const usingAnalyser = ref(false);
  const error = ref<AudioRecorderError | null>(null);

  let mediaRecorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let chunks: Blob[] = [];
  let startedAt = 0;
  let durationTimer: ReturnType<typeof setInterval> | null = null;
  let levelTimer: ReturnType<typeof setInterval> | null = null;
  let audioContext: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  /**
   * ⚠️ 必须显式写成 `Uint8Array<ArrayBuffer>`：TS 5.7 起 `Uint8Array` 带缓冲区泛型，
   * 裸写 `Uint8Array` 会被推成 `Uint8Array<ArrayBufferLike>`，
   * 而 `getByteTimeDomainData` 要求 `Uint8Array<ArrayBuffer>`（拒绝 `SharedArrayBuffer`）。
   */
  let analyserBuffer: Uint8Array<ArrayBuffer> | null = null;
  /** 用户主动取消时置位：`onstop` 里据此决定是否产出音频 */
  let cancelled = false;
  /**
   * 启动代次 —— 每次 `start()` / `cancel()` 都自增。
   *
   * ⚠️ `recording` 守卫挡不住并发：它在 `await getUserMedia` **之后**才置 true，
   * 而这期间 `recording` 一直是 false。实测两处后果（都不是报错，而是硬件泄漏）：
   * ① `start()` 在飞时用户点「取消」⇒ `cancel()` 找不到 `mediaRecorder` 只能空跑，
   *    随后 `getUserMedia` 返回，`start()` 照常把它接上并置 `recording = true` ——
   *    **取消之后麦克风自己开始录音**，且 `cancel()` 已经跑完，没有任何人再释放它；
   * ② 连点两次 `start()` ⇒ 两路 `getUserMedia` 都发出，第二个把 `stream` 覆盖掉，
   *    第一个 MediaRecorder 仍在 `recording` 状态且**永远不会被 stop**。
   * 浏览器地址栏的录音指示因此一直亮着，直到页面卸载。
   */
  let startSeq = 0;

  /**
   * 已经拿到、但还没交给 `stream` 的流。
   *
   * 代次作废时必须在这里显式停轨：一旦被 `stream` 覆盖或丢弃，`releaseMedia()`
   * 就再也看不到它。
   */
  function stopStream(target: MediaStream | null | undefined): void {
    target?.getTracks().forEach((track) => track.stop());
  }

  function fail(message: AudioRecorderError): void {
    error.value = message;
    options.onError?.(message);
  }

  function clearDurationTimer(): void {
    if (durationTimer) {
      clearInterval(durationTimer);
      durationTimer = null;
    }
  }

  function clearLevelTimer(): void {
    if (levelTimer) {
      clearInterval(levelTimer);
      levelTimer = null;
    }
  }

  /** 释放麦克风与 Web Audio 资源。幂等。 */
  function releaseMedia(): void {
    clearLevelTimer();
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    analyser = null;
    analyserBuffer = null;
    if (audioContext) {
      // close() 是异步的，且可能因为已经关闭而 reject —— 不能让它变成未处理拒绝
      void audioContext.close?.().catch(() => {});
      audioContext = null;
    }
    usingAnalyser.value = false;
    levels.value = createIdleLevels(barCount);
  }

  /**
   * 接上 AnalyserNode 采样真实振幅。
   *
   * 拿不到 `AudioContext`（happy-dom / 老浏览器）就直接返回，`levels` 保持待机波形
   * ——**录音本身不该因为可视化不可用而失败**。
   */
  function setupAnalyser(source: MediaStream): void {
    const Ctx = getAudioContextCtor();
    if (!Ctx) return;
    try {
      const context = new Ctx();
      const node = context.createAnalyser();
      node.fftSize = ANALYSER_FFT_SIZE;
      node.smoothingTimeConstant = 0.7;
      context.createMediaStreamSource(source).connect(node);
      audioContext = context;
      analyser = node;
      analyserBuffer = new Uint8Array(node.fftSize);
      usingAnalyser.value = true;
      levelTimer = setInterval(() => {
        if (!analyser || !analyserBuffer) return;
        analyser.getByteTimeDomainData(analyserBuffer);
        levels.value = computeAudioLevels(analyserBuffer, barCount);
      }, levelInterval);
    } catch {
      // Web Audio 初始化失败不影响录音
      usingAnalyser.value = false;
    }
  }

  async function start(): Promise<boolean> {
    if (recording.value) return false;
    error.value = null;

    if (!canRecord) {
      supported.value = false;
      fail(AUDIO_RECORDER_ERRORS.unsupported);
      return false;
    }

    // 代次在**发请求之前**取：`getUserMedia` 期间任何 `cancel()` / 更晚的 `start()`
    // 都会让它作废（见 `startSeq` 的注释）。
    const seq = ++startSeq;

    let acquired: MediaStream;
    try {
      acquired = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      if (seq !== startSeq) return false;
      fail(AUDIO_RECORDER_ERRORS.denied);
      return false;
    }

    // 期间被 cancel / 被更晚的 start 取代 ⇒ 立刻关掉刚拿到的麦克风，不写任何状态
    if (seq !== startSeq) {
      stopStream(acquired);
      return false;
    }

    const Recorder = getRecorderCtor();
    if (!Recorder) {
      stopStream(acquired);
      supported.value = false;
      fail(AUDIO_RECORDER_ERRORS.unsupported);
      return false;
    }

    // 协商 MIME；`isTypeSupported` 缺失时返回 ""，此时**不能**把 mimeType 传给构造函数
    // （空串在部分实现里会抛 NotSupportedError），而是整个省略 options。
    const isTypeSupported =
      typeof Recorder.isTypeSupported === "function"
        ? (type: string) => Recorder.isTypeSupported(type)
        : null;
    const mimeType = pickAudioMimeType(isTypeSupported, options.mimeTypes);

    let recorder: MediaRecorder;
    try {
      recorder = mimeType ? new Recorder(acquired, { mimeType }) : new Recorder(acquired);
    } catch {
      // 协商说支持、构造仍然抛错（实现不一致）→ 退化为不带选项再试一次
      try {
        recorder = new Recorder(acquired);
      } catch {
        stopStream(acquired);
        fail(AUDIO_RECORDER_ERRORS.initFailed);
        return false;
      }
    }

    stream = acquired;
    mediaRecorder = recorder;
    chunks = [];
    cancelled = false;

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) chunks.push(event.data);
    };
    recorder.onstop = () => {
      const elapsed = startedAt > 0 ? (Date.now() - startedAt) / 1000 : 0;
      const wasCancelled = cancelled;
      const blobType = recorder.mimeType || mimeType;
      const blob = new Blob(chunks, blobType ? { type: blobType } : undefined);

      clearDurationTimer();
      startedAt = 0;
      chunks = [];
      mediaRecorder = null;
      recording.value = false;
      releaseMedia();
      options.onRecordingChange?.(false);

      if (!wasCancelled) options.onStop?.({ blob, duration: elapsed, mimeType: blobType });
    };

    try {
      recorder.start();
    } catch {
      stream = null;
      mediaRecorder = null;
      stopStream(acquired);
      fail(AUDIO_RECORDER_ERRORS.initFailed);
      return false;
    }

    startedAt = Date.now();
    duration.value = 0;
    setupAnalyser(acquired);
    durationTimer = setInterval(() => {
      duration.value = Math.floor((Date.now() - startedAt) / 1000);
    }, 1000);
    recording.value = true;
    options.onRecordingChange?.(true);
    return true;
  }

  function stop(): void {
    if (!mediaRecorder || mediaRecorder.state === "inactive") return;
    // 正常结束：`onstop` 会产出音频（并负责清理）
    mediaRecorder.stop();
  }

  function cancel(): void {
    // 代次自增：在飞的 `getUserMedia` 结果一律作废 —— 否则「取消」之后麦克风
    // 仍会被接上并开始录音（见 `startSeq` 的注释）
    startSeq++;
    cancelled = true;
    clearDurationTimer();
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      // 先摘掉 onstop 再停：否则会走到产出音频那条分支（`cancelled` 是第二道保险）
      mediaRecorder.onstop = null;
      try {
        mediaRecorder.stop();
      } catch {
        /* 已经停了 */
      }
    }
    mediaRecorder = null;
    chunks = [];
    startedAt = 0;
    duration.value = 0;
    recording.value = false;
    releaseMedia();
    options.onRecordingChange?.(false);
  }

  if (getCurrentScope()) {
    // 组件卸载 / effectScope 停止时释放麦克风 —— 忘了释放会让浏览器一直显示「正在录音」
    onScopeDispose(() => cancel());
  }

  return {
    supported,
    recording,
    duration,
    levels,
    usingAnalyser,
    error,
    start,
    stop,
    cancel,
  };
}
