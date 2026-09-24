/**
 * 媒体 API 测试替身（R17）
 *
 * happy-dom 里 `MediaRecorder` / `SpeechRecognition` / `getUserMedia` / `AudioContext`
 * 全都不存在。`useAudioRecorder` / `useVoiceChat` / `YdVoiceInput` / `YdAudioMessage`
 * 的测试需要同一套可控替身，集中在这里，避免各抄一份、抄出行为差异。
 *
 * ## 两条关键约定
 *
 * 1. **`MediaRecorder.stop()` 只改 `state`、不派发 `onstop`。**
 *    真实实现的 `onstop` 是异步派发的；测试必须能自己决定「录音什么时候收尾」，
 *    才能构造出「录音先到 / 识别先到」两种竞态。用 `emitStop()` 手动派发。
 * 2. **`isTypeSupported` 只认显式传入的 `supportedTypes`。**
 *    默认空集合 = 全不支持，用来覆盖「协商失败、不传 options」这条路径。
 */
import { vi } from "vite-plus/test";

/* ── getUserMedia / navigator.mediaDevices ─────────────────────────────── */

const mediaDevicesDescriptor = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");

export function stubMediaDevices(value: unknown): void {
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value });
}

export function restoreMediaDevices(): void {
  if (mediaDevicesDescriptor) {
    Object.defineProperty(navigator, "mediaDevices", mediaDevicesDescriptor);
  } else {
    stubMediaDevices(undefined);
  }
}

/** 造一个假 MediaStream，返回 `track.stop` 供断言「麦克风是否被释放」 */
export function mockStream(): {
  stream: { getTracks: () => { stop: () => void }[] };
  track: { stop: () => void };
} {
  const track = { stop: vi.fn() };
  return { stream: { getTracks: () => [track] }, track };
}

/* ── MediaRecorder ────────────────────────────────────────────────────── */

export interface MockRecorderInstance {
  state: string;
  mimeType: string;
  stream: unknown;
  options: { mimeType?: string } | undefined;
  ondataavailable: ((e: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
  start: () => void;
  stop: () => void;
  /** 测试专用：模拟浏览器异步派发 onstop（可带一段数据） */
  emitStop: () => void;
}

export interface MockRecorderConfig {
  /** `isTypeSupported` 返回 true 的类型集合；默认空 = 全不支持 */
  supportedTypes?: string[];
  /** 带 `mimeType` 选项构造时抛错（模拟「协商说支持、构造仍失败」） */
  throwOnOptions?: boolean;
  /** `emitStop()` 是否附带一段数据；默认 true */
  emitData?: boolean;
}

export interface MockRecorderHandle {
  instances: MockRecorderInstance[];
  /** 每次**构造尝试**的 options（含抛错那几次）—— 断言「确实先试了带选项的」用 */
  attempts: ({ mimeType?: string } | undefined)[];
}

export function installMockMediaRecorder(config: MockRecorderConfig = {}): MockRecorderHandle {
  const instances: MockRecorderInstance[] = [];
  const attempts: ({ mimeType?: string } | undefined)[] = [];
  const supported = new Set(config.supportedTypes ?? []);

  class MockMediaRecorder {
    static isTypeSupported(type: string): boolean {
      return supported.has(type);
    }
    state = "inactive";
    mimeType = "";
    stream: unknown;
    options: { mimeType?: string } | undefined;
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;

    constructor(stream: unknown, options?: { mimeType?: string }) {
      // 抛错前先记录：真实实现抛错时也不会产生实例，`instances` 里看不到这一笔
      attempts.push(options);
      if (options && config.throwOnOptions) throw new Error("NotSupportedError");
      this.stream = stream;
      this.options = options;
      // 真实实现里 `mimeType` 要 start 之后才可读；这里给个稳定默认值
      this.mimeType = options?.mimeType ?? "audio/webm";
      instances.push(this);
    }
    start(): void {
      this.state = "recording";
    }
    stop(): void {
      if (this.state === "inactive") return;
      this.state = "inactive";
    }
    emitStop(): void {
      if (config.emitData !== false) this.ondataavailable?.({ data: new Blob(["chunk"]) });
      this.onstop?.();
    }
  }

  vi.stubGlobal("MediaRecorder", MockMediaRecorder);
  return { instances, attempts };
}

/* ── SpeechRecognition ────────────────────────────────────────────────── */

/** 模拟一条 `SpeechRecognitionResult`：`[0].transcript` 可读，同时带 `isFinal` */
interface MockSpeechResult {
  isFinal: boolean;
  0: { transcript: string };
  length: number;
}

export interface MockSpeechInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  started: boolean;
  aborted: boolean;
  onresult: ((e: { resultIndex?: number; results: MockSpeechResult[] }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  /**
   * 追加一条结果并派发。
   *
   * ⚠️ 内部 `results` 是**累积**的（与真实 Web Speech 一致），默认 `resultIndex`
   * 指向刚追加的那条 —— 这样才能测出「从 0 遍历会重复累积」那个缺陷。
   */
  emitResult: (transcript: string, opts?: { final?: boolean; resultIndex?: number }) => void;
  emitError: (error: string) => void;
  emitEnd: () => void;
}

export interface MockSpeechHandle {
  instances: MockSpeechInstance[];
}

function makeSpeechResult(transcript: string, isFinal: boolean): MockSpeechResult {
  // 用 Object.assign 造「数组 + isFinal」：直接写对象字面量会让 `[0]` 变成对象自己
  return Object.assign([{ transcript }], { isFinal }) as unknown as MockSpeechResult;
}

export function installMockSpeechRecognition(): MockSpeechHandle {
  const instances: MockSpeechInstance[] = [];

  class MockSpeechRecognition {
    lang = "";
    continuous = false;
    interimResults = false;
    started = false;
    aborted = false;
    onresult: MockSpeechInstance["onresult"] = null;
    onerror: MockSpeechInstance["onerror"] = null;
    onend: (() => void) | null = null;
    results: MockSpeechResult[] = [];

    constructor() {
      instances.push(this);
    }
    start(): void {
      this.started = true;
    }
    stop(): void {
      // 真实实现：stop() 之后引擎异步把最后一段结果送来，再触发 onend。
      // 测试需要显式控制这个时序，所以这里什么都不做。
    }
    abort(): void {
      this.aborted = true;
      this.started = false;
      this.onend?.();
    }
    emitResult(transcript: string, opts: { final?: boolean; resultIndex?: number } = {}): void {
      const item = makeSpeechResult(transcript, opts.final ?? true);
      this.results.push(item);
      this.onresult?.({
        resultIndex: opts.resultIndex ?? this.results.length - 1,
        results: this.results,
      });
    }
    emitError(error: string): void {
      this.onerror?.({ error });
    }
    emitEnd(): void {
      this.started = false;
      this.onend?.();
    }
  }

  Object.defineProperty(window, "SpeechRecognition", {
    configurable: true,
    value: MockSpeechRecognition,
  });
  Object.defineProperty(window, "webkitSpeechRecognition", {
    configurable: true,
    value: MockSpeechRecognition,
  });

  return { instances };
}

export function uninstallMockSpeechRecognition(): void {
  Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: undefined });
  Object.defineProperty(window, "webkitSpeechRecognition", {
    configurable: true,
    value: undefined,
  });
}

/* ── HTMLAudioElement（YdAudioMessage 用） ─────────────────────────────── */

export interface MockAudioInstance {
  src: string;
  loop: boolean;
  preload: string;
  currentTime: number;
  duration: number;
  paused: boolean;
  /** 当前挂着的监听器；断言「换源时旧实例被解绑」用 */
  listeners: Map<string, Set<() => void>>;
  play: () => Promise<void>;
  pause: () => void;
  addEventListener: (type: string, fn: () => void) => void;
  removeEventListener: (type: string, fn: () => void) => void;
  /** 测试专用：派发一个事件 */
  emit: (type: string) => void;
}

export function installMockAudio(): { instances: MockAudioInstance[] } {
  const instances: MockAudioInstance[] = [];

  class MockAudio {
    src: string;
    loop = false;
    preload = "";
    currentTime = 0;
    duration = 0;
    paused = true;
    listeners = new Map<string, Set<() => void>>();

    constructor(src: string) {
      this.src = src;
      instances.push(this as unknown as MockAudioInstance);
    }
    addEventListener(type: string, fn: () => void): void {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type)?.add(fn);
    }
    removeEventListener(type: string, fn: () => void): void {
      this.listeners.get(type)?.delete(fn);
    }
    emit(type: string): void {
      for (const fn of this.listeners.get(type) ?? []) fn();
    }
    play(): Promise<void> {
      this.paused = false;
      this.emit("play");
      return Promise.resolve();
    }
    pause(): void {
      if (this.paused) return;
      this.paused = true;
      this.emit("pause");
    }
  }

  vi.stubGlobal("Audio", MockAudio);
  return { instances };
}

/* ── 统一清理 ─────────────────────────────────────────────────────────── */

/** 放在 `afterEach` 里：还原所有被替换的全局对象 */
export function resetMediaMocks(): void {
  vi.unstubAllGlobals();
  restoreMediaDevices();
  uninstallMockSpeechRecognition();
}
