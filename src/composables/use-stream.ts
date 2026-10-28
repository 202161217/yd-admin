import { getCurrentInstance, onUnmounted, ref } from "vue";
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
 */
export interface UseStreamOptions {
  /** 流格式，默认 sse */
  format?: "sse" | "ndjson";
  /** 自定义单条原始对象 → AiChatStreamChunk 映射（覆盖默认映射） */
  mapChunk?: (raw: unknown) => AiChatStreamChunk | null;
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
  /** 是否已中止 */
  isAborted: ReturnType<typeof ref<boolean>>;
  /**
   * 带断线续流的流式消费（W5-1）：读取中途的网络错误会按指数退避调用
   * reconnect 供给续传响应，继续产出剩余 chunk；用户 abort 不重试。
   */
  streamWithResume: (
    resp: Response | ReadableStream<Uint8Array>,
    options: ResumeStreamOptions,
  ) => AsyncIterable<AiChatStreamChunk>;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function defaultMap(raw: unknown): AiChatStreamChunk | null {
  if (raw == null) return null;
  const obj = raw as Record<string, any>;

  if (Array.isArray(obj.choices)) {
    const delta = obj.choices[0]?.delta ?? {};
    if (typeof delta.content === "string" && delta.content) {
      return { type: "text", content: delta.content };
    }
    if (typeof delta.reasoning === "string" && delta.reasoning) {
      return { type: "reasoning", content: delta.reasoning };
    }
    if (delta.tool_calls) {
      const tc = Array.isArray(delta.tool_calls) ? delta.tool_calls[0] : delta.tool_calls;
      return {
        type: "tool_call",
        id: tc?.id,
        name: String(tc?.name ?? ""),
        arguments: tc?.arguments,
        status: "running",
      };
    }
    if (obj.usage) return { type: "token", usage: obj.usage };
    return null;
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
    const map = options?.mapChunk ?? defaultMap;
    const body = getBody(resp);
    isAborted.value = false;
    const r = body.getReader();
    reader = r;
    const decoder = new TextDecoder();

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
              if (line) {
                const chunk = map(safeJson(line));
                if (chunk) yield chunk;
              }
            }
          } else {
            let sep: number;
            while ((sep = buffer.indexOf("\n\n")) >= 0) {
              const raw = buffer.slice(0, sep);
              buffer = buffer.slice(sep + 2);
              for (const payload of ssePayloads(raw)) {
                const chunk = map(payload);
                if (chunk) yield chunk;
              }
            }
          }
        }
        // 流自然结束才 flush 一次尾部残留（无结束空行/末行无换行）；
        // 中止时丢弃半截 buffer，避免把撕裂的事件当完整 payload 解析
        if (!isAborted.value && buffer.trim()) {
          if (format === "ndjson") {
            const chunk = map(safeJson(buffer.trim()));
            if (chunk) yield chunk;
          } else {
            for (const payload of ssePayloads(buffer)) {
              const chunk = map(payload);
              if (chunk) yield chunk;
            }
          }
        }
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
            await sleep(retryDelay * 2 ** (attempt - 1));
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
