/**
 * useStream 表征测试 — 验证 SSE / NDJSON 解析为 AiChatStreamChunk。
 */
import { expect, test, describe, vi } from "vite-plus/test";
import { useStream } from "../src/composables/use-stream";
import type { AiChatStreamChunk } from "../src/composables/use-chat";

function makeStream(text: string): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      controller.enqueue(enc.encode(text));
      controller.close();
    },
  });
}

async function collect(
  resp: ReadableStream<Uint8Array>,
  opts?: { format?: "sse" | "ndjson" },
): Promise<AiChatStreamChunk[]> {
  const { stream } = useStream();
  const out: AiChatStreamChunk[] = [];
  for await (const chunk of stream(resp, opts)) out.push(chunk);
  return out;
}

describe("useStream SSE", () => {
  test("parses OpenAI-style SSE delta content", async () => {
    const sse = [
      'data: {"choices":[{"delta":{"content":"Hi"}}]}',
      "",
      'data: {"choices":[{"delta":{"content":" there"}}]}',
      "",
    ].join("\n");
    const chunks = await collect(makeStream(sse), { format: "sse" });
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toEqual({ type: "text", content: "Hi" });
    expect(chunks[1]).toEqual({ type: "text", content: " there" });
  });

  test("stops at [DONE]", async () => {
    const sse = ['data: {"choices":[{"delta":{"content":"x"}}]}', "", "data: [DONE]", ""].join(
      "\n",
    );
    const chunks = await collect(makeStream(sse), { format: "sse" });
    expect(chunks).toHaveLength(1);
  });
});

describe("useStream NDJSON", () => {
  test("parses newline-delimited JSON", async () => {
    const ndjson = ['{"content":"a"}', '{"content":"b"}', ""].join("\n");
    const chunks = await collect(makeStream(ndjson), { format: "ndjson" });
    expect(chunks).toHaveLength(2);
    expect(chunks[1]).toEqual({ type: "text", content: "b" });
  });
});

describe("useStream abort", () => {
  test("parses single event and abort flips isAborted", async () => {
    const enc = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(enc.encode('data: {"content":"a"}\n\n'));
        controller.close();
      },
    });
    const { stream: parse, abort, isAborted } = useStream();
    const gen = parse(stream, { format: "sse" });
    const it = gen[Symbol.asyncIterator]();
    const first = await it.next();
    expect(first.value).toEqual({ type: "text", content: "a" });
    abort("user");
    expect(isAborted.value).toBe(true);
    const after = await it.next();
    expect(after.done).toBe(true);
  });
});

describe("useStream mapChunk", () => {
  test("custom mapper overrides default", async () => {
    const mapChunk = vi.fn((raw: unknown) => {
      const o = raw as { content?: string };
      return o.content ? { type: "text", content: `[${o.content}]` } : null;
    });
    const ndjson = ['{"content":"hi"}', ""].join("\n");
    const { stream } = useStream();
    const out: AiChatStreamChunk[] = [];
    for await (const chunk of stream(makeStream(ndjson), { format: "ndjson", mapChunk })) {
      out.push(chunk);
    }
    expect(out[0]).toEqual({ type: "text", content: "[hi]" });
  });
});

function chunkedStream(text: string, size: number): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream({
    start(c) {
      for (let i = 0; i < bytes.length; i += size) c.enqueue(bytes.slice(i, i + size));
      c.close();
    },
  });
}

describe("useStream abort（R2 回归）", () => {
  test("R2.1 abort 唤醒挂起的 read 并自然结束迭代", async () => {
    const enc = new TextEncoder();
    let cancelCalls = 0;
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(enc.encode('data: {"content":"a"}\n\n'));
        // 不 close：后续 read 永久挂起，只有 cancel 能结束
      },
      cancel() {
        cancelCalls++;
      },
    });
    const { stream: parse, abort } = useStream();
    const it = parse(stream, { format: "sse" })[Symbol.asyncIterator]();
    expect((await it.next()).value).toEqual({ type: "text", content: "a" });
    const pending = it.next();
    abort("user");
    const next = await pending;
    expect(next.done).toBe(true);
    expect(cancelCalls).toBe(1);
  });

  test("R2.2 跨分片 SSE 事件不被逐轮尾部 flush 撕裂", async () => {
    const sse = 'data: {"content":"a"}\n\ndata: {"content":"b"}\n\n';
    // 5 字节切碎：旧实现每轮都 flush 半截 buffer，产出撕裂 chunk 并丢失数据
    const chunks = await collect(chunkedStream(sse, 5), { format: "sse" });
    expect(chunks).toEqual([
      { type: "text", content: "a" },
      { type: "text", content: "b" },
    ]);
  });

  test("R2.2 自然结束时无结尾空行的尾事件仍 flush 一次", async () => {
    const sse = 'data: {"content":"a"}\n\ndata: {"content":"tail"}';
    const chunks = await collect(chunkedStream(sse, 7), { format: "sse" });
    expect(chunks).toEqual([
      { type: "text", content: "a" },
      { type: "text", content: "tail" },
    ]);
  });
});
