import { getCurrentInstance, onUnmounted, ref, type Ref } from "vue";
import type { AiChatStreamChunk } from "./use-chat";

/**
 * 通用流式解析组合式。
 *
 * 把 `fetch` / SSE / NDJSON 的 `ReadableStream` 解析为
 * `AsyncIterable<AiChatStreamChunk>`，可直接作为 `useChat` 的 `request`
 * 回调返回值（由 `useChat.consumeStream` 消费），实现零改造接入。
 *
 * - SSE：按 `data:` 事件分块（兼容 `data: [DONE]` 结束标记），并 flush 尾部残留事件。
 * - NDJSON：按行解析 JSON。
 * - 默认解析器兼容 OpenAI 风格 `choices[].delta` 与本项目 `AiChatStreamChunk` 形状。
 *
 * ## `protocol`：wire 协议方言
 *
 * 与 `format`（**帧格式**：SSE / NDJSON）正交：
 *
 * | `protocol` | 说明 |
 * | --- | --- |
 * | `openai`（默认） | `choices[0].delta`，工具调用分片按 `index` 累积 |
 * | `ai-sdk` | Vercel AI SDK 的 UI message stream（`text-delta` / `tool-input-available` / …） |
 * | `native` | 直接是 `AiChatStreamChunk` 形状（本项目自定义后端） |
 *
 * 接 AI SDK 后端只需 `{ format: "sse", protocol: "ai-sdk" }`，
 * **不需要安装 `@ai-sdk/*`**——那套 wire format 就是标准 SSE。
 */
export interface UseStreamOptions {
  /** 帧格式，默认 sse */
  format?: "sse" | "ndjson";
  /** wire 协议方言，默认 `openai` */
  protocol?: "openai" | "ai-sdk" | "native";
  /** 自定义单条原始对象 → AiChatStreamChunk 映射（覆盖 `protocol` 的全部行为） */
  mapChunk?: (raw: unknown) => AiChatStreamChunk | AiChatStreamChunk[] | null;
}

export interface ResumeStreamOptions extends UseStreamOptions {
  /** 断线重连供给：返回续传响应（服务端按会话/消息 id 续传剩余内容） */
  reconnect: () => Promise<Response | ReadableStream<Uint8Array>>;
  /** 最大重试次数，默认 3 */
  maxRetries?: number;
  /** 重试基础延迟 ms（指数退避 ×2），默认 500 */
  retryDelay?: number;
  /** 可重试判定（默认：错误即重试；用户 abort 由内部短路） */
  shouldRetry?: (err: unknown, attempt: number) => boolean;
}

export interface UseStreamReturn {
  /** 解析响应流为异步可迭代对象 */
  stream: (
    resp: Response | ReadableStream<Uint8Array>,
    options?: UseStreamOptions,
  ) => AsyncIterable<AiChatStreamChunk>;
  /** 中止当前流 */
  abort: (reason?: string) => void;
  /** 是否已中止（显式 `Ref<boolean>`，不用 `ReturnType<typeof ref>` —— 那会多出 `undefined`） */
  isAborted: Ref<boolean>;
  /**
   * 带断线续流的流式消费（W5-1）：读取中途的网络错误会按指数退避调用
   * reconnect 供给续传响应，继续产出剩余 chunk；用户 abort 不重试。
   */
  streamWithResume: (
    resp: Response | ReadableStream<Uint8Array>,
    options: ResumeStreamOptions,
  ) => AsyncIterable<AiChatStreamChunk>;
}

/** 一个映射器的产物：单条 / 多条 / 无。默认映射器会一次吐多条（先 flush 累积的工具调用） */
type MapperResult = AiChatStreamChunk | AiChatStreamChunk[] | null;

/**
 * 有状态的映射器。
 *
 * `flush` 只对**默认映射器**存在：OpenAI 的工具调用是分片累积的，参数收全之前
 * 不能落地，因此流结束时必须由 `stream()` 主动 flush 一次尾部。
 */
interface StreamMapper {
  map: (raw: unknown) => MapperResult;
  flush?: () => AiChatStreamChunk[];
}

/**
 * 解析工具参数文本。
 *
 * 分片累积出来的是**字符串**，而 `AiToolCall.arguments` 接受对象或字符串。
 * 能 parse 就 parse（渲染侧会格式化成 JSON），不能 parse 就原样返回——
 * 半截 JSON / 非 JSON 参数至少还看得见，比静默丢成 `undefined` 好。
 */
function parseToolArguments(text: string): Record<string, unknown> | string | undefined {
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : trimmed;
  } catch {
    return trimmed;
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * 默认映射器（有状态）。
 *
 * ## 为什么必须按 `index` 累积工具调用
 *
 * OpenAI 的工具调用是**分片**的：首片带 `id` + `function.name`，后续片只有
 * `function.arguments` 的字符串片段，**且只有 `index`、没有 `id`**。
 * 此前每个分片都独立吐一条 `tool_call`、`useChat` 又无条件 push，
 * 于是「一个工具调用」被渲染成 N 张卡，第 2 张起名字为空、参数全丢。
 *
 * 这里按 `index` 归并（并行工具调用时 index 为 0/1/2，天然唯一），
 * 参数收全后才吐**一条**完整 `tool_call`。
 *
 * flush 时机：文本/推理出现（工具参数块已结束）、`finish_reason` 到达、流结束。
 */
function createDefaultMapper(): StreamMapper {
  interface ToolAccumulator {
    id?: string;
    name: string;
    /** 分片累积的参数文本 */
    argsText: string;
    /** 非分片直给的对象参数（本项目自定义协议） */
    argsValue?: unknown;
    hasArgsValue: boolean;
  }

  const pending = new Map<number, ToolAccumulator>();

  function flushToolCalls(): AiChatStreamChunk[] {
    if (pending.size === 0) return [];
    const out: AiChatStreamChunk[] = [];
    // 按 index 排序：并行工具调用的展示顺序应当稳定，不能随 Map 插入序漂移
    for (const [, acc] of [...pending.entries()].sort((a, b) => a[0] - b[0])) {
      out.push({
        type: "tool_call",
        id: acc.id,
        name: acc.name,
        arguments: acc.hasArgsValue ? acc.argsValue : parseToolArguments(acc.argsText),
        status: "running",
      });
    }
    pending.clear();
    return out;
  }

  /** OpenAI streaming delta tool_call chunk — 只取本函数会读的字段，避免 any */
  type ToolCallChunk = {
    index?: number;
    id?: string;
    name?: string;
    arguments?: string | unknown;
    function?: { name?: string; arguments?: string | unknown };
  };

  function accumulateToolCall(tc: ToolCallChunk | null | undefined): void {
    if (!tc || typeof tc !== "object") return;
    const index = typeof tc.index === "number" ? tc.index : 0;
    let acc = pending.get(index);
    if (!acc) {
      acc = { name: "", argsText: "", hasArgsValue: false };
      pending.set(index, acc);
    }
    // 兼容两种写法：OpenAI 把名字放在 `function.name`，部分兼容实现放在 `name`
    const fn = tc.function ?? {};
    if (typeof tc.id === "string" && tc.id) acc.id = tc.id;
    if (typeof fn.name === "string" && fn.name) acc.name = fn.name;
    else if (typeof tc.name === "string" && tc.name) acc.name = tc.name;

    const args = fn.arguments ?? (fn.arguments === undefined ? tc.arguments : fn.arguments);
    if (typeof args === "string") acc.argsText += args;
    else if (args !== undefined) {
      acc.argsValue = args;
      acc.hasArgsValue = true;
    }
  }

  function map(raw: unknown): MapperResult {
    if (raw == null) return null;
    const obj = raw as Record<string, any>;

    if (Array.isArray(obj.choices)) {
      const choice = obj.choices[0] ?? {};
      const delta = choice.delta ?? {};
      const out: AiChatStreamChunk[] = [];

      // 文本 / 推理出现即意味着工具参数块已结束，先落地再吐正文
      if (typeof delta.content === "string" && delta.content) {
        out.push(...flushToolCalls(), { type: "text", content: delta.content });
      }
      if (typeof delta.reasoning === "string" && delta.reasoning) {
        out.push(...flushToolCalls(), { type: "reasoning", content: delta.reasoning });
      }
      if (delta.tool_calls) {
        const list = Array.isArray(delta.tool_calls) ? delta.tool_calls : [delta.tool_calls];
        // 一次 delta 里可以并列多个 index（并行工具调用），此前只取 [0] 会丢掉其余
        for (const tc of list) accumulateToolCall(tc);
      }
      if (choice.finish_reason) out.push(...flushToolCalls());
      if (obj.usage) out.push({ type: "token", usage: obj.usage });
      return out.length > 0 ? out : null;
    }

    if (typeof obj === "object" && "type" in obj) {
      const t = obj.type as string;
      if (t === "text") return { type: "text", content: String(obj.content ?? "") };
      if (t === "reasoning") return { type: "reasoning", content: String(obj.content ?? "") };
      if (t === "error") return { type: "error", message: String(obj.message ?? "stream_error") };
      if (t === "tool_call") {
        return {
          type: "tool_call",
          id: obj.id,
          name: String(obj.name ?? ""),
          arguments: obj.arguments,
          status: obj.status,
        };
      }
      if (t === "sources") return { type: "sources", items: obj.items ?? [] };
      if (t === "token") return { type: "token", usage: obj.usage ?? {} };
      return null;
    }

    if (typeof obj.content === "string") return { type: "text", content: obj.content };
    if (typeof obj.text === "string") return { type: "text", content: obj.text };
    return null;
  }
  /* eslint-enable @typescript-eslint/no-explicit-any */

  return { map, flush: flushToolCalls };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Vercel AI SDK「UI message stream」映射器（L1）。
 *
 * 对应 `ai@5+` 的 SSE 事件（`x-vercel-ai-ui-message-stream: v1`）：
 *
 * | 事件 | 映射 |
 * | --- | --- |
 * | `text-delta` / `reasoning-delta` | `{ type: "text" \| "reasoning", content: delta }` |
 * | `tool-input-available` | `{ type: "tool_call", id, name, arguments }` |
 * | `tool-output-available` / `tool-output-error` | `{ type: "tool_result", id, output \| error }` |
 * | `source-url` / `source-document` | `{ type: "sources", items: [item] }` |
 * | `start-step` / `finish-step` | `{ type: "step", index }` |
 * | `file` | `{ type: "file", … }`（作为 sources 之外的附件由 useChat 忽略） |
 * | `error` | `{ type: "error", message }` |
 * | `start` / `finish` / `*-start` / `*-end` | 无对应语义，跳过 |
 *
 * 工具调用的**入参已经完整**（`tool-input-available` 是收全后才发的），
 * 因此这里不需要像 OpenAI 分支那样按 index 累积——这是 AI SDK 协议比 OpenAI
 * 的裸 delta 更好的地方。
 */
function createAiSdkMapper(): StreamMapper {
  let stepIndex = -1;

  function map(raw: unknown): MapperResult {
    if (raw == null || typeof raw !== "object") return null;
    const obj = raw as Record<string, any>;
    const t = typeof obj.type === "string" ? obj.type : "";

    switch (t) {
      case "text-delta":
        return typeof obj.delta === "string" && obj.delta
          ? { type: "text", content: obj.delta }
          : null;
      case "reasoning-delta":
        return typeof obj.delta === "string" && obj.delta
          ? { type: "reasoning", content: obj.delta }
          : null;
      case "tool-input-available":
        return {
          type: "tool_call",
          id: typeof obj.toolCallId === "string" ? obj.toolCallId : undefined,
          name: String(obj.toolName ?? ""),
          arguments: obj.input,
          status: "running",
        };
      case "tool-output-available":
        if (typeof obj.toolCallId !== "string") return null;
        return { type: "tool_result", id: obj.toolCallId, output: obj.output };
      case "tool-output-error":
        if (typeof obj.toolCallId !== "string") return null;
        return {
          type: "tool_result",
          id: obj.toolCallId,
          error: String(obj.errorText ?? "tool_error"),
        };
      case "source-url":
        if (typeof obj.url !== "string") return null;
        return {
          type: "sources",
          items: [{ title: String(obj.title ?? obj.url), url: obj.url }],
        };
      case "source-document":
        // 文档来源没有 URL，用标题去重（与 mergeSources 的 `url ?? title` 一致）
        return {
          type: "sources",
          items: [{ title: String(obj.title ?? obj.filename ?? ""), url: undefined }],
        };
      case "start-step":
        stepIndex += 1;
        return { type: "step", index: stepIndex };
      case "error":
        return { type: "error", message: String(obj.errorText ?? "stream_error") };
      default:
        // `start` / `finish` / `finish-step` / `text-start` / `text-end` /
        // `reasoning-start` / `reasoning-end` / `data-*` / `file` 等无对应语义
        return null;
    }
  }

  return { map };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** 按 `protocol` 选映射器。`native` 复用默认映射器的「已是 AiChatStreamChunk」分支 */
function createMapperFor(protocol: NonNullable<UseStreamOptions["protocol"]>): StreamMapper {
  if (protocol === "ai-sdk") return createAiSdkMapper();
  // `native` 与 `openai` 共用同一个映射器：默认映射器的 `type` 分支已经能识别
  // 本项目自定义后端的 chunk 形状，多写一份只会漂移。
  return createDefaultMapper();
}

function getBody(resp: Response | ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  if (resp instanceof Response) {
    const body = resp.body;
    if (!body) throw new Error("Response body is empty");
    return body;
  }
  return resp;
}

function* ssePayloads(raw: string): Generator<unknown> {
  for (const line of raw.split("\n").filter((l) => l.startsWith("data:"))) {
    const payload = line.slice(5).trim();
    if (!payload || payload === "[DONE]") return;
    yield safeJson(payload);
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return { content: text };
  }
}

export function useStream(): UseStreamReturn {
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  const isAborted = ref(false);
  const instance = getCurrentInstance();

  function abort(reason?: string) {
    isAborted.value = true;
    const r = reader;
    reader = null;
    r?.cancel(reason).catch(() => {
      /* stream already closed */
    });
  }

  function stream(
    resp: Response | ReadableStream<Uint8Array>,
    options?: UseStreamOptions,
  ): AsyncIterable<AiChatStreamChunk> {
    const format = options?.format ?? "sse";
    const body = getBody(resp);
    isAborted.value = false;
    const r = body.getReader();
    reader = r;
    const decoder = new TextDecoder();

    // 映射器是**有状态**的（OpenAI 工具调用按 index 累积 / ai-sdk 的步骤计数），
    // 必须每次 stream() 新建，否则上一次请求的残留会串到下一次；
    // 自定义 mapChunk 由调用方负责状态，原样使用。
    const mapper: StreamMapper = options?.mapChunk
      ? { map: options.mapChunk }
      : createMapperFor(options?.protocol ?? "openai");

    /** 单条原始对象 → 0..N 个 chunk（默认映射器可能先 flush 累积的工具调用再吐正文） */
    function* emit(raw: unknown): Generator<AiChatStreamChunk> {
      const mapped = mapper.map(raw);
      if (!mapped) return;
      if (Array.isArray(mapped)) yield* mapped;
      else yield mapped;
    }

    async function* gen() {
      let buffer = "";
      try {
        while (true) {
          const { done, value } = await r.read();
          if (done) break;
          if (isAborted.value) return;
          buffer += decoder.decode(value, { stream: true });

          if (format === "ndjson") {
            let nl: number;
            while ((nl = buffer.indexOf("\n")) >= 0) {
              const line = buffer.slice(0, nl).trim();
              buffer = buffer.slice(nl + 1);
              if (line) yield* emit(safeJson(line));
            }
          } else {
            let sep: number;
            while ((sep = buffer.indexOf("\n\n")) >= 0) {
              const raw = buffer.slice(0, sep);
              buffer = buffer.slice(sep + 2);
              for (const payload of ssePayloads(raw)) yield* emit(payload);
            }
          }
        }
        // 流自然结束才 flush 一次尾部残留（无结束空行/末行无换行）；
        // 中止时丢弃半截 buffer，避免把撕裂的事件当完整 payload 解析
        if (!isAborted.value && buffer.trim()) {
          if (format === "ndjson") yield* emit(safeJson(buffer.trim()));
          else for (const payload of ssePayloads(buffer)) yield* emit(payload);
        }
        // 尾部 flush：服务端可能不发 finish_reason 就断流，此时累积的工具调用
        // 若不落地就永远丢失（表现为「工具卡凭空消失」）
        if (!isAborted.value && mapper.flush) yield* mapper.flush();
      } finally {
        if (reader === r) reader = null;
        try {
          r.releaseLock();
        } catch {
          /* noop */
        }
      }
    }

    return gen();
  }

  function sleep(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms));
  }

  function streamWithResume(
    resp: Response | ReadableStream<Uint8Array>,
    options: ResumeStreamOptions,
  ): AsyncIterable<AiChatStreamChunk> {
    const { reconnect, maxRetries = 3, retryDelay = 500, shouldRetry, ...streamOptions } = options;

    /**
     * ⚠️ 退避时长必须归一：`retryDelay * 2 ** (attempt - 1)` 是**乘法**，
     * `NaN` 会一路传播成 `sleep(NaN)` → `setTimeout(fn, 0)` ⇒ 三次重试在一瞬间打光，
     * 服务端还没恢复就到了 `maxRetries`，消费者看到的是「断流且没有任何等待」；
     * `Infinity` 更糟 —— 定时器永不触发，整个流静默挂死（既不恢复也不报错）。
     * `0` 保留为合法值（显式要求不等待）。
     */
    const rawDelay = retryDelay;
    const baseDelay =
      typeof rawDelay === "number" && Number.isFinite(rawDelay) && rawDelay >= 0 ? rawDelay : 500;

    /** 重试闸门：返回 true 表示已放弃（应抛出）；abort 一律静默结束 */
    function shouldGiveUp(err: unknown, attempt: number): boolean {
      if (isAborted.value) return true;
      if (shouldRetry && !shouldRetry(err, attempt)) return true;
      return attempt > maxRetries;
    }

    async function* gen(): AsyncGenerator<AiChatStreamChunk> {
      // ⚠️ 抛过错的 async generator 再 next() 会返回 done（生成器已完结），
      // 所以读错误后必须整体换新 source（置 null 待重连），绝不能复用旧迭代器。
      let source: AsyncIterator<AiChatStreamChunk> | null = stream(resp, streamOptions)[
        Symbol.asyncIterator
      ]();
      let attempt = 0;
      for (;;) {
        if (source === null) {
          // 重连获取失败与读取失败共用同一套 attempt 计数与退避
          try {
            await sleep(baseDelay * 2 ** (attempt - 1));
            source = stream(await reconnect(), streamOptions)[Symbol.asyncIterator]();
          } catch (err) {
            attempt += 1;
            if (shouldGiveUp(err, attempt)) {
              if (isAborted.value) return;
              throw err;
            }
          }
          continue;
        }
        const res: IteratorResult<AiChatStreamChunk> | { error: unknown } = await source
          .next()
          .then(
            (r) => r,
            (err: unknown) => ({ error: err }),
          );
        if ("error" in res) {
          attempt += 1;
          if (shouldGiveUp(res.error, attempt)) {
            if (isAborted.value) return;
            throw res.error;
          }
          source = null; // 进入重连态
          continue;
        }
        if (res.done) return;
        yield res.value;
      }
    }

    return gen();
  }

  if (instance) {
    onUnmounted(() => abort("unmounted"));
  }

  return { stream, abort, isAborted, streamWithResume };
}
