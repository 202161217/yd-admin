import { getCurrentInstance, onUnmounted, ref } from "vue";

/**
 * 语音识别组合式（封装浏览器原生 Web Speech API）。
 * 零依赖；不支持的环境下 `supported=false`，调用方可回退为文本输入。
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
}

export interface UseVoiceReturn {
  /** 浏览器是否支持语音识别 */
  supported: ReturnType<typeof ref<boolean>>;
  /** 是否正在聆听 */
  listening: ReturnType<typeof ref<boolean>>;
  /** 已确认文本（累积） */
  transcript: ReturnType<typeof ref<string>>;
  /** 临时结果（未确认） */
  interim: ReturnType<typeof ref<string>>;
  /** 错误码/信息 */
  error: ReturnType<typeof ref<string | null>>;
  start: () => void;
  stop: () => void;
  /** 清空文本 */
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
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        if (!res) continue;
        const alt = res[0];
        if (!alt) continue;
        if (res.isFinal) finalText += alt.transcript;
        else interimText += alt.transcript;
      }
      if (finalText) transcript.value += finalText;
      interim.value = interimText;
    };
    r.onerror = (e) => {
      error.value = e?.error ?? "voice_error";
    };
    r.onend = () => {
      listening.value = false;
      interim.value = "";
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

  function reset() {
    transcript.value = "";
    interim.value = "";
  }

  if (getCurrentInstance()) {
    onUnmounted(() => recognition?.abort());
  }

  return { supported, listening, transcript, interim, error, start, stop, reset };
}
