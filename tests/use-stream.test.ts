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

describe("useStream OpenAI 工具调用分片累积（L0）", () => {
  test("同一 index 的多片 delta 合并为一条 tool_call，参数完整", async () => {
    const sse = [
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_1","function":{"name":"search","arguments":""}}]}}]}',
      "",
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"{\\"q\\":"}}]}}]}',
      "",
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"\\"vue\\"}"}}]}}]}',
      "",
      'data: {"choices":[{"delta":{},"finish_reason":"tool_calls"}]}',
      "",
    ].join("\n");

    const chunks = await collect(chunkedStream(sse, 11), { format: "sse" });

    // 三片 delta → 恰好一条 tool_call（此前会产出 3 条，第 2/3 条无 name、无参数）
    const toolChunks = chunks.filter((c) => typeof c !== "string" && c.type === "tool_call");
    expect(toolChunks).toHaveLength(1);
    expect(toolChunks[0]).toMatchObject({
      type: "tool_call",
      id: "call_1",
      name: "search",
      arguments: { q: "vue" },
      status: "running",
    });
  });

  test("并行工具调用按 index 分别累积，顺序稳定", async () => {
    const sse = [
      'data: {"choices":[{"delta":{"tool_calls":[{"index":1,"id":"b","function":{"name":"read","arguments":"{}"}}]}}]}',
      "",
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"a","function":{"name":"write","arguments":"{}"}}]}}]}',
      "",
      'data: {"choices":[{"delta":{},"finish_reason":"tool_calls"}]}',
      "",
    ].join("\n");

    const chunks = await collect(makeStream(sse), { format: "sse" });
    const names = chunks
      .filter((c) => typeof c !== "string" && c.type === "tool_call")
      .map((c) => (c as { name: string }).name);

    // index 0 在前：不能随 Map 插入序（先 index 1）漂移
    expect(names).toEqual(["write", "read"]);
  });

  test("文本出现在工具参数之后时，先 flush 工具再吐文本（交错顺序不丢）", async () => {
    const sse = [
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"t","function":{"name":"f","arguments":"{}"}}]}}]}',
      "",
      'data: {"choices":[{"delta":{"content":"done"}}]}',
      "",
    ].join("\n");

    const chunks = await collect(makeStream(sse), { format: "sse" });
    expect(chunks.map((c) => (typeof c === "string" ? "text" : c.type))).toEqual([
      "tool_call",
      "text",
    ]);
  });

  test("服务端不发 finish_reason 直接断流：尾部 flush 仍落地工具调用", async () => {
    const sse = [
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"t","function":{"name":"f","arguments":"{\\"a\\":1}"}}]}}]}',
      "",
    ].join("\n");

    const chunks = await collect(makeStream(sse), { format: "sse" });
    const toolChunks = chunks.filter((c) => typeof c !== "string" && c.type === "tool_call");
    expect(toolChunks).toHaveLength(1);
    expect(toolChunks[0]).toMatchObject({ id: "t", name: "f", arguments: { a: 1 } });
  });

  test("参数不是合法 JSON 时原样保留文本，不静默丢成 undefined", async () => {
    const sse = [
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"t","function":{"name":"f","arguments":"{broken"}}]}}]}',
      "",
      'data: {"choices":[{"delta":{},"finish_reason":"tool_calls"}]}',
      "",
    ].join("\n");

    const chunks = await collect(makeStream(sse), { format: "sse" });
    const tool = chunks.find((c) => typeof c !== "string" && c.type === "tool_call") as {
      arguments: unknown;
    };
    expect(tool.arguments).toBe("{broken");
  });

  test("每次 stream() 使用独立状态：上一轮累积不串到下一轮", async () => {
    const { stream } = useStream();
    const first = [
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"a","function":{"name":"f","arguments":"{}"}}]}}]}',
      "",
    ].join("\n");
    // 第一轮不 flush（无 finish_reason、无后续文本），靠尾部 flush 落地
    const out1: AiChatStreamChunk[] = [];
    for await (const c of stream(makeStream(first), { format: "sse" })) out1.push(c);
    expect(out1.filter((c) => typeof c !== "string" && c.type === "tool_call")).toHaveLength(1);

    // 第二轮只吐文本，不应带出上一轮的工具调用
    const out2: AiChatStreamChunk[] = [];
    for await (const c of stream(makeStream('data: {"choices":[{"delta":{"content":"x"}}]}\n\n'), {
      format: "sse",
    }))
      out2.push(c);
    expect(out2).toEqual([{ type: "text", content: "x" }]);
  });
});

describe("useStream protocol: ai-sdk（L1）", () => {
  function sseOf(events: unknown[]): string {
    return events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("");
  }

  test("text-delta / reasoning-delta 映射为增量文本", async () => {
    const sse = sseOf([
      { type: "start", messageId: "m1" },
      { type: "reasoning-delta", id: "r1", delta: "想一下" },
      { type: "text-start", id: "t1" },
      { type: "text-delta", id: "t1", delta: "答案" },
      { type: "text-delta", id: "t1", delta: "续" },
      { type: "text-end", id: "t1" },
      { type: "finish" },
    ]);

    const chunks = await collect(makeStream(sse), { format: "sse", protocol: "ai-sdk" });
    expect(chunks).toEqual([
      { type: "reasoning", content: "想一下" },
      { type: "text", content: "答案" },
      { type: "text", content: "续" },
    ]);
  });

  test("tool-input-available → tool_call；tool-output-available → tool_result", async () => {
    const sse = sseOf([
      { type: "tool-input-available", toolCallId: "c1", toolName: "search", input: { q: "x" } },
      { type: "tool-output-available", toolCallId: "c1", output: { hits: 2 } },
    ]);

    const chunks = await collect(makeStream(sse), { format: "sse", protocol: "ai-sdk" });
    expect(chunks).toEqual([
      { type: "tool_call", id: "c1", name: "search", arguments: { q: "x" }, status: "running" },
      { type: "tool_result", id: "c1", output: { hits: 2 } },
    ]);
  });

  test("tool-output-error → tool_result 带 error", async () => {
    const sse = sseOf([{ type: "tool-output-error", toolCallId: "c1", errorText: "boom" }]);
    const chunks = await collect(makeStream(sse), { format: "sse", protocol: "ai-sdk" });
    expect(chunks).toEqual([{ type: "tool_result", id: "c1", error: "boom" }]);
  });

  test("source-url 映射为 sources，并按 url 去重", async () => {
    const sse = sseOf([
      { type: "source-url", sourceId: "s1", url: "https://a", title: "A" },
      { type: "source-document", sourceId: "s2", mediaType: "text/plain", title: "本地文档" },
    ]);

    const chunks = await collect(makeStream(sse), { format: "sse", protocol: "ai-sdk" });
    expect(chunks).toEqual([
      { type: "sources", items: [{ title: "A", url: "https://a" }] },
      { type: "sources", items: [{ title: "本地文档", url: undefined }] },
    ]);
  });

  test("start-step 递增出 step 序号，finish-step 不产生 chunk", async () => {
    const sse = sseOf([
      { type: "start-step" },
      { type: "text-delta", id: "t", delta: "a" },
      { type: "finish-step" },
      { type: "start-step" },
      { type: "text-delta", id: "t", delta: "b" },
    ]);

    const chunks = await collect(makeStream(sse), { format: "sse", protocol: "ai-sdk" });
    expect(chunks).toEqual([
      { type: "step", index: 0 },
      { type: "text", content: "a" },
      { type: "step", index: 1 },
      { type: "text", content: "b" },
    ]);
  });

  test("error 事件映射为 error chunk", async () => {
    const sse = sseOf([{ type: "error", errorText: "模型超时" }]);
    const chunks = await collect(makeStream(sse), { format: "sse", protocol: "ai-sdk" });
    expect(chunks).toEqual([{ type: "error", message: "模型超时" }]);
  });

  test("未知 / 无对应语义的事件被跳过，不产出空 chunk", async () => {
    const sse = sseOf([
      { type: "start", messageId: "m" },
      { type: "text-start", id: "t" },
      { type: "text-end", id: "t" },
      { type: "data-weather", data: { t: 1 } },
      { type: "file", url: "https://f", mediaType: "image/png" },
      { type: "finish" },
    ]);

    const chunks = await collect(makeStream(sse), { format: "sse", protocol: "ai-sdk" });
    expect(chunks).toEqual([]);
  });

  test("protocol 与 format 正交：ai-sdk 也能走 NDJSON 帧", async () => {
    const ndjson = [
      JSON.stringify({ type: "text-delta", id: "t", delta: "x" }),
      JSON.stringify({ type: "text-delta", id: "t", delta: "y" }),
      "",
    ].join("\n");

    const chunks = await collect(makeStream(ndjson), { format: "ndjson", protocol: "ai-sdk" });
    expect(chunks).toEqual([
      { type: "text", content: "x" },
      { type: "text", content: "y" },
    ]);
  });

  test("ai-sdk 的 start-step 计数每次 stream() 重置", async () => {
    const { stream } = useStream();
    const sse = sseOf([{ type: "start-step" }, { type: "text-delta", id: "t", delta: "a" }]);

    const out1: AiChatStreamChunk[] = [];
    for await (const c of stream(makeStream(sse), { format: "sse", protocol: "ai-sdk" })) {
      out1.push(c);
    }
    const out2: AiChatStreamChunk[] = [];
    for await (const c of stream(makeStream(sse), { format: "sse", protocol: "ai-sdk" })) {
      out2.push(c);
    }

    expect(out1[0]).toEqual({ type: "step", index: 0 });
    // 第二轮若复用状态会变成 index 1
    expect(out2[0]).toEqual({ type: "step", index: 0 });
  });
});
