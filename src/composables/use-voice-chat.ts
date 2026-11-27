/**
 * 语音对话组合式（R17）
 *
 * 把 `useAudioRecorder`（录音）与 `useVoice`（Web Speech 识别）**合成一条链**：
 *
 * ```
 * start() ─┬─ MediaRecorder 开始录音  ──┐
 *          └─ SpeechRecognition 开始识别 ┘  ← 并行
 * stop()  ─┬─ recorder.stop()  → onstop 产出 Blob  ──┐
 *          └─ voice.stop()     → onend 产出最终文本  ┘  ← 两路 join
 *                    ↓
 *              onResult({ text, blob, ... })
 * ```
 *
 * ## 为什么需要这一层
 *
 * 两路是**各自异步收尾**的，谁先到不一定：
 * - 识别引擎可能早就因为静音自己 `onend` 了；
 * - 录音 `onstop` 在部分实现里比识别收尾更快。
 *
 * 直接在组件里写「先 stop 录音再等识别」会在任一路先行时丢数据。这里用
 * `audioSettled` + `waitingForSpeech` 两个标志做 join，两条回调都走 `maybeFinish()`，
 * 只有**两路都到齐**才产出结果。
 *
 * ## 降级矩阵
 *
 * | 环境 | 行为 |
 * | --- | --- |
 * | 无 `getUserMedia` / `MediaRecorder` | `supported=false`，`start()` 返回 `false` |
 * | 无 `SpeechRecognition` | 录音照常，`start()` 直接走**纯附件**路径（`fallbackToAttachment=true`，`text=""`） |
 * | 识别中途报错（`not-allowed` 等） | 录音不受影响，产出结果里 `text` 为已有片段，`error` 记录原因 |
 * | `transcribe: false` | 主动关闭识别，等价于「只录语音条」 |
 *
 * ⚠️ 识别是**加分项**：它任何一步失败都不应该让录音白录。只有录音失败才让 `start()` 返回 `false`。
 */

import {
  computed,
  getCurrentScope,
  onScopeDispose,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Ref,
} from "vue";
import {
  useAudioRecorder,
  type AudioRecorderError,
  type AudioRecorderResult,
  type UseAudioRecorderOptions,
} from "./use-audio-recorder.js";
import { useVoice } from "./use-voice.js";

/* ────────────────────────────────────────────────────────────────────────────
 * 常量与类型
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * 链路阶段。
 *
 * `finalizing` 是**必须存在**的第三个状态：按下停止后录音与识别都还在收尾，
 * 界面需要在这段时间显示「识别中…」，而不是立刻回到待机（否则用户会以为没录上）。
 */
export const VOICE_CHAT_PHASES = {
  idle: "idle",
  recording: "recording",
  finalizing: "finalizing",
} as const;

export type VoiceChatPhase = (typeof VOICE_CHAT_PHASES)[keyof typeof VOICE_CHAT_PHASES];

export interface VoiceChatResult {
  /**
   * 识别文本。
   * ⚠️ 降级（无 Web Speech / `transcribe: false`）时为空串 —— 消费方据此决定
   * 「填进输入框」还是「只当附件发出去」。
   */
  text: string;
  /** 录音数据；降级为纯附件时这是**唯一**产出 */
  blob: Blob;
  /** 实际录制时长（秒，浮点） */
  duration: number;
  /** 实际使用的 MIME 类型（浏览器未报告时为空串） */
  mimeType: string;
  /**
   * 录音期的真实振幅包络（0~1 归一化，按时间顺序）。
   *
   * I7/C3 新增：此前录音只暴露**实时** `levels`（供录音中动画），录完即丢，
   * 回放侧 `YdAudioMessage` 只能画占位波形。这里把整段录音的采样快照带出，
   * 直接喂给 `<YdAudioMessage :waveform="result.waveform" />` 即得真实波形。
   *
   * 无 `AnalyserNode`（降级环境）时为空数组——调用方据此回落到占位波形。
   */
  waveform: number[];
  /**
   * 是否走了降级路径。
   * `true` = 没有可用文本，调用方应把 `blob` 当附件上传而不是当输入内容。
   */
  fallbackToAttachment: boolean;
}

export interface UseVoiceChatOptions {
  /** 识别语言，默认 `zh-CN`（透传给 `useVoice`） */
  lang?: string;
  /**
   * 是否启用识别；默认 `true`。置 `false` 等价于「只录语音条」。
   *
   * 接受 `MaybeRefOrGetter` —— 组件里往往直接传 `() => props.transcribe`，
   * 这样开关能实时生效，而不需要把值在 setup 时拍平。
   */
  transcribe?: MaybeRefOrGetter<boolean>;
  /** 波形条数（透传） */
  barCount?: UseAudioRecorderOptions["barCount"];
  /** 振幅采样间隔（透传） */
  levelInterval?: UseAudioRecorderOptions["levelInterval"];
  /** 候选 MIME 类型（透传） */
  mimeTypes?: UseAudioRecorderOptions["mimeTypes"];
  /**
   * 文本后处理钩子（在产出结果前调用）。
   *
   * 典型用途：去掉末尾句号、替换口语词、拼接标点。**放在这里而不是消费方**，
   * 是因为消费方拿到 `onResult` 时往往已经直接把文本填进输入框了。
   */
  transformTranscript?: (text: string) => string;
  /** 链路收尾且产出结果时回调（取消不触发） */
  onResult?: (result: VoiceChatResult) => void;
  /** 出错时回调（录音错误 + 识别错误都走这里） */
  onError?: (message: string) => void;
  /** 阶段变化回调 */
  onPhaseChange?: (phase: VoiceChatPhase) => void;
}

export interface UseVoiceChatReturn {
  /** 环境是否具备录音能力（`getUserMedia` **且** `MediaRecorder`）—— 这是链路的**硬前提** */
  supported: Ref<boolean>;
  /** 环境是否具备语音识别能力（`SpeechRecognition`）—— 缺失则自动降级为纯附件 */
  speechSupported: Ref<boolean>;
  /** 当前阶段 */
  phase: Ref<VoiceChatPhase>;
  /** 是否正在录音（= `phase === "recording"`，供界面直接用） */
  recording: Ref<boolean>;
  /** 已录时长（秒，整数） */
  duration: Ref<number>;
  /** 实时振幅，值域 0~1，长度恒为 `barCount` */
  levels: Ref<number[]>;
  /** `levels` 是否由真实 `AnalyserNode` 驱动 */
  usingAnalyser: Ref<boolean>;
  /** 已确认的识别文本（累积） */
  transcript: Ref<string>;
  /** 临时识别结果（未确认） */
  interim: Ref<string>;
  /** 错误信息（录音错误码优先，其次是识别错误码） */
  error: Ref<string | null>;
  /** 开始录音 + 识别；返回录音是否真的开始（不支持 / 拒绝授权时为 `false`） */
  start: () => Promise<boolean>;
  /** 正常结束：两路收尾后产出 `VoiceChatResult` */
  stop: () => void;
  /** 取消：丢弃录音与在途识别结果，**不产出**任何东西 */
  cancel: () => void;
  /** 环境是否具备语音合成能力（`speechSynthesis`）—— STT 之外的输出侧 */
  ttsSupported: boolean;
  /** 是否正在朗读 */
  speaking: Ref<boolean>;
  /**
   * 朗读文本（W5-3 TTS，SpeechSynthesis）。再次调用会先停掉当前朗读；
   * 环境不支持时静默 no-op（与识别降级同风格，调用方无需判型）。
   */
  speak: (text: string, opts?: SpeakOptions) => void;
  /** 停止朗读 */
  stopSpeaking: () => void;
}

/** 朗读参数（全部可选，缺省走系统/浏览器默认） */
export interface SpeakOptions {
  /** 语言，如 `zh-CN`（缺省沿用浏览器默认） */
  lang?: string;
  /** 语速 0.1~10，默认 1 */
  rate?: number;
  /** 音高 0~2，默认 1 */
  pitch?: number;
  /** 系统语音名（`getVoices()[].name`，缺省用默认音色） */
  voiceName?: string;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 组合式
 * ──────────────────────────────────────────────────────────────────────────── */

export function useVoiceChat(options: UseVoiceChatOptions = {}): UseVoiceChatReturn {
  const phase = ref<VoiceChatPhase>(VOICE_CHAT_PHASES.idle);
  /** 录音侧是否已收尾（`onStop` 已触发，或压根没在录） */
  let audioSettled = false;
  /** 是否还在等识别引擎的 `onend` */
  let waitingForSpeech = false;
  /** 识别引擎是否已报错（报错后不该再等 `onend`） */
  let speechFailed = false;
  /** 录音侧产出，暂存到两路都到齐再消费 */
  let pendingAudio: AudioRecorderResult | null = null;
  /** 用户主动取消时置位：晚到的回调据此直接丢弃 */
  let cancelled = false;
  /**
   * 启动代次 —— `start()` / `cancel()` 都自增。
   *
   * ⚠️ `phase` 守卫挡不住「启动中」：`phase` 要等 `await recorder.start()` 返回才置
   * `recording`，这期间一直是 `idle`。于是 `cancel()` 里 `if (phase === idle) return`
   * 直接空跑，随后 `start()` 照常把 phase 推进到 `recording` —— **用户点了取消，界面
   * 回到待机，麦克风却在之后开始录音**（实测 `recorders[0].state === "recording"`、
   * `track.stop` 调用次数 0）。
   */
  let startSeq = 0;

  function setPhase(next: VoiceChatPhase): void {
    if (phase.value === next) return;
    phase.value = next;
    options.onPhaseChange?.(next);
  }

  const recorder = useAudioRecorder({
    barCount: options.barCount,
    levelInterval: options.levelInterval,
    mimeTypes: options.mimeTypes,
    onStop: (result) => {
      audioSettled = true;
      if (cancelled) return;
      pendingAudio = result;
      maybeFinish();
    },
    onError: (message: AudioRecorderError) => {
      options.onError?.(message);
    },
  });

  const voice = useVoice({
    lang: options.lang,
    onEnd: () => {
      // 引擎自己因静音结束时也会走到这里（此时还在 recording 阶段），
      // `maybeFinish` 会因 phase 不是 finalizing 而直接返回 —— 不会误产出结果
      waitingForSpeech = false;
      maybeFinish();
    },
    onError: (message) => {
      // ⚠️ 识别报错后不该继续空等 `onend`：规范上它通常会补一个，但实现并不一致，
      // 赌错就会让链路永远停在 finalizing（界面卡在「识别中…」）。
      // 已识别到的片段仍留在 `transcript` 里，不会被丢掉。
      speechFailed = true;
      waitingForSpeech = false;
      options.onError?.(message);
      maybeFinish();
    },
  });

  const speechSupported = computed(
    () => toValue(options.transcribe ?? true) && voice.supported.value,
  );

  const error = computed<string | null>(() => recorder.error.value ?? voice.error.value ?? null);

  /**
   * join 点：两路都到齐才产出结果。
   *
   * 每次调用都会重新检查全部条件（而不是「谁后到谁负责收尾」），
   * 这样任意顺序、任意次数触发都能收敛到同一次产出。
   */
  function maybeFinish(): void {
    if (phase.value !== VOICE_CHAT_PHASES.finalizing) return;
    if (!audioSettled) return;
    if (waitingForSpeech) return;

    const audio = pendingAudio;
    pendingAudio = null;
    audioSettled = false;

    if (cancelled) {
      setPhase(VOICE_CHAT_PHASES.idle);
      return;
    }

    setPhase(VOICE_CHAT_PHASES.idle);

    if (!audio) {
      // 录音没有产出（异常路径）：不编造空结果
      return;
    }

    const raw = voice.transcript.value;
    const text = options.transformTranscript ? options.transformTranscript(raw) : raw;
    options.onResult?.({
      text,
      blob: audio.blob,
      duration: audio.duration,
      mimeType: audio.mimeType,
      waveform: collectWaveform(),
      fallbackToAttachment: !speechSupported.value || !text,
    });
  }

  /**
   * 录音期波形累积（I7/C3）。
   *
   * recorder.levels 是**实时**柱状快照（每 levelInterval 更新一次，barCount 根），
   * 录完即被下一次录音覆盖。这里在 recording 阶段逐帧收集，去重相邻重复帧
   * （静音段会连续给出同一组值），收尾时统一成 0~1 包络交给 VoiceChatResult。
   * 上限 600 帧（≈1 分钟 @100ms）——足够描述包络，又不会让结果对象无限膨胀。
   */
  const WAVEFORM_MAX_FRAMES = 600;
  let waveformFrames: number[][] = [];
  let lastWaveformKey = "";

  watch(
    () => recorder.levels.value,
    (levels) => {
      if (phase.value !== VOICE_CHAT_PHASES.recording) return;
      if (waveformFrames.length >= WAVEFORM_MAX_FRAMES) return;
      const key = levels.join(",");
      if (key === lastWaveformKey) return; // 静音段重复帧不入栈
      lastWaveformKey = key;
      waveformFrames.push([...levels]);
    },
    { deep: true },
  );

  /** 把累积的帧压平成一条包络（逐帧取均值，保留时间顺序） */
  function collectWaveform(): number[] {
    const out = waveformFrames.map((frame) => {
      if (frame.length === 0) return 0;
      let sum = 0;
      for (const v of frame) sum += v;
      return Math.min(1, Math.max(0, sum / frame.length));
    });
    waveformFrames = [];
    lastWaveformKey = "";
    return out;
  }

  async function start(): Promise<boolean> {
    if (phase.value !== VOICE_CHAT_PHASES.idle) return false;
    // 代次在发请求之前取：`cancel()` / 更晚的 `start()` 都会让它作废
    const seq = ++startSeq;
    cancelled = false;
    audioSettled = false;
    waitingForSpeech = false;
    speechFailed = false;
    pendingAudio = null;
    waveformFrames = [];
    lastWaveformKey = "";
    voice.reset();

    const started = await recorder.start();
    // 期间被 cancel / 被更晚的 start 取代 ⇒ 不写任何状态（下层 recorder 已自行释放麦克风）
    if (seq !== startSeq) return false;
    if (!started) {
      setPhase(VOICE_CHAT_PHASES.idle);
      return false;
    }

    setPhase(VOICE_CHAT_PHASES.recording);
    // 识别是加分项：即便 start 抛错（引擎已在跑等）也不能影响录音
    if (speechSupported.value) voice.start();
    return true;
  }

  function stop(): void {
    if (phase.value !== VOICE_CHAT_PHASES.recording) return;
    setPhase(VOICE_CHAT_PHASES.finalizing);

    // ⚠️ 顺序要紧：先把 `waitingForSpeech` 定下来，再触发录音收尾。
    // 录音的 onstop 在部分 mock / 实现里是**同步**派发的，晚设标志会让 join 提前通过。
    //
    // `speechFailed` 也要看：引擎报错后 `listening` 可能还停在 true（它不会因为报错
    // 就置 false），这时等 `onend` 就是空等。
    if (voice.listening.value) {
      waitingForSpeech = !speechFailed;
      voice.stop();
    } else {
      waitingForSpeech = false;
    }

    if (recorder.recording.value) {
      recorder.stop();
    } else {
      // 录音其实已经结束（异常路径）→ 不必再等
      audioSettled = true;
    }

    maybeFinish();
  }

  function cancel(): void {
    // 代次自增必须在 idle 早退**之前**：启动中的 cancel 正是 phase 仍是 idle 的那次
    startSeq++;
    if (phase.value === VOICE_CHAT_PHASES.idle) {
      // 相位没变，但下层可能正在飞 —— 交给 `recorder.cancel()` 作废它
      recorder.cancel();
      return;
    }
    cancelled = true;
    audioSettled = false;
    waitingForSpeech = false;
    pendingAudio = null;
    // `recorder.cancel()` 摘掉 onstop，不会回吐音频
    recorder.cancel();
    voice.abort();
    voice.reset();
    setPhase(VOICE_CHAT_PHASES.idle);
  }

  if (getCurrentScope()) {
    // `useAudioRecorder` 自己也有 dispose；这里再兜一层是为了同时中止识别
    onScopeDispose(() => {
      cancel();
      stopSpeaking();
    });
  }

  // —— TTS（W5-3）：SpeechSynthesis 输出侧 ————————————————————————————
  // 与识别侧同风格：能力缺失时静默降级，调用方无需判型。
  const ttsSupported =
    typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined";
  const speaking = ref(false);

  function stopSpeaking(): void {
    if (!ttsSupported) return;
    window.speechSynthesis.cancel();
    speaking.value = false;
  }

  function speak(text: string, opts: SpeakOptions = {}): void {
    if (!ttsSupported || !text) return;
    // 再次朗读先停掉当前的（ utterance 队列清空）
    stopSpeaking();
    const utterance = new SpeechSynthesisUtterance(text);
    if (opts.lang) utterance.lang = opts.lang;
    if (opts.rate !== undefined) utterance.rate = opts.rate;
    if (opts.pitch !== undefined) utterance.pitch = opts.pitch;
    if (opts.voiceName) {
      const voice = window.speechSynthesis.getVoices().find((v) => v.name === opts.voiceName);
      if (voice) utterance.voice = voice;
    }
    utterance.onstart = () => {
      speaking.value = true;
    };
    utterance.onend = () => {
      speaking.value = false;
    };
    utterance.onerror = () => {
      speaking.value = false;
    };
    window.speechSynthesis.speak(utterance);
  }

  return {
    supported: recorder.supported,
    speechSupported,
    phase,
    recording: computed(() => phase.value === VOICE_CHAT_PHASES.recording),
    duration: recorder.duration,
    levels: recorder.levels,
    usingAnalyser: recorder.usingAnalyser,
    transcript: voice.transcript,
    interim: voice.interim,
    error,
    start,
    stop,
    cancel,
    ttsSupported,
    speaking,
    speak,
    stopSpeaking,
  };
}
