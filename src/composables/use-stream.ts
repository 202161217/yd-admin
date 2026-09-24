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

  if (instance) {
    onUnmounted(() => abort("unmounted"));
  }

  return { stream, abort, isAborted };
}
