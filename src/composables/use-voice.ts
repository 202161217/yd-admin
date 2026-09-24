import { getCurrentInstance, onUnmounted, ref, type Ref } from "vue";

/**
 * 语音识别组合式（封装浏览器原生 Web Speech API）。
 * 零依赖；不支持的环境下 `supported=false`，调用方可回退为文本输入。
 *
 * ⚠️ 返回类型用显式 `Ref<T>` 而不是 `ReturnType<typeof ref<T>>`：
 * `ref` 是重载函数，`ReturnType` 只会取到**最后一个**重载
 * （`ref<T = any>(): Ref<T | undefined>`），于是每个字段都凭空多出 `undefined`，
 * 组合方拿到的 `transcript` 会变成 `string | undefined`。
 */
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionEventLike {
  /**
   * 本次事件中**第一个发生变化**的结果下标。
   *
   * ⚠️ `results` 是**累积**的（已 final 的结果会一直留在列表里），所以必须从这个下标开始遍历。
   * 从 0 开始会把每一轮都重新追加一遍所有历史 final 结果 —— 表现为识别文本成倍重复。
   * 该字段在老实现里缺失时按 0 处理（等于「全都当新的」，与老行为一致，不会更糟）。
   */
  resultIndex?: number;
  results: ArrayLike<{ isFinal: boolean; [index: number]: { transcript: string } }>;
}

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export interface UseVoiceOptions {
  /** 识别语言，默认 zh-CN */
  lang?: string;
  /** 连续识别，默认 true */
  continuous?: boolean;
  /**
   * 识别会话**真正收尾**时回调（原生 `onend`）。
   *
   * ⚠️ 不要用 `listening` 代替它：`stop()` 会**同步**把 `listening` 置 false 以便界面立刻
   * 反馈，而引擎此时可能还在把最后一段结果送过来。要等「最后结果」的场景必须用这个回调。
   */
  onEnd?: () => void;
  /**
   * 识别引擎报错时回调（值为 Web Speech 的 error code，如 `no-speech` / `not-allowed`）。
   *
   * ⚠️ 需要它的场景是「报错后要立刻放弃等待」：规范上 `onerror` 之后引擎**通常**会
   * 再触发 `onend`，但实现并不一致。把「不再可能产出有效结果」的判断交给这个回调，
   * 组合方就不必赌引擎会不会补一个 `onend`。
   */
  onError?: (error: string) => void;
}

export interface UseVoiceReturn {
  /** 浏览器是否支持语音识别 */
  supported: Ref<boolean>;
  /** 是否正在聆听 */
  listening: Ref<boolean>;
  /** 已确认文本（累积） */
  transcript: Ref<string>;
  /** 临时结果（未确认） */
  interim: Ref<string>;
  /** 错误码/信息 */
  error: Ref<string | null>;
  start: () => void;
  /** 停止聆听：已识别的结果仍会送达（`onresult` / `onend` 照常触发） */
  stop: () => void;
  /** 中止聆听：**丢弃**尚未送达的结果（取消场景用它，不要用 `stop`） */
  abort: () => void;
  /** 清空文本与错误 */
  reset: () => void;
}

export function useVoice(options: UseVoiceOptions = {}): UseVoiceReturn {
  const supported = ref(typeof window !== "undefined" && getRecognitionCtor() !== null);
  const listening = ref(false);
  const transcript = ref("");
  const interim = ref("");
  const error = ref<string | null>(null);
  let recognition: SpeechRecognitionLike | null = null;

  function ensure(): SpeechRecognitionLike | null {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      supported.value = false;
      return null;
    }
    const r = new Ctor();
    r.lang = options.lang ?? "zh-CN";
    r.continuous = options.continuous ?? true;
    r.interimResults = true;
    r.onresult = (e) => {
      let finalText = "";
      let interimText = "";
      const results = e.results;
      // 从 `resultIndex` 开始：`results` 是累积的，从 0 遍历会重复追加历史 final 结果
      const from = Math.max(0, Math.min(e.resultIndex ?? 0, results.length));
      for (let i = from; i < results.length; i++) {
        const res = results[i];
        if (!res) continue;
        const alt = res[0];
        if (!alt) continue;
        if (res.isFinal) finalText += alt.transcript;
        else interimText += alt.transcript;
      }
      if (finalText) transcript.value += finalText;
      // 本轮出现 final 结果时清空 interim —— 那段文字已经并进 transcript，
      // 不清会让界面上同一句话同时以「已确认」和「识别中」两种形态出现
      interim.value = interimText;
    };
    r.onerror = (e) => {
      const message = e?.error ?? "voice_error";
      error.value = message;
      options.onError?.(message);
    };
    r.onend = () => {
      listening.value = false;
      interim.value = "";
      options.onEnd?.();
    };
    return r;
  }

  function start() {
    error.value = null;
    if (!recognition) recognition = ensure();
    if (!recognition) return;
    try {
      recognition.start();
      listening.value = true;
    } catch {
      /* 已在聆听中，忽略 */
    }
  }

  function stop() {
    recognition?.stop();
    listening.value = false;
  }

  function abort() {
    // `abort()` 丢弃在途结果；`onend` 仍会触发（规范如此），所以这里也要落 listening
    recognition?.abort();
    listening.value = false;
    interim.value = "";
  }

  function reset() {
    transcript.value = "";
    interim.value = "";
    error.value = null;
  }

  if (getCurrentInstance()) {
    onUnmounted(() => recognition?.abort());
  }

  return { supported, listening, transcript, interim, error, start, stop, abort, reset };
}
