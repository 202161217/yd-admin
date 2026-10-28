/**
 * use-stream 断线续流测试（I3 / W5-1）。
 *
 * streamWithResume：读取中途的错误按指数退避调用 reconnect 续传，
 * 用户 abort 不重试。全部用可编程 ReadableStream 驱动，无真实网络。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { useStream } from "../src/composables/use-stream";
import type { AiChatStreamChunk } from "../src/composables/use-chat";

const enc = new TextEncoder();

function sse(events: unknown[]): ReadableStream<Uint8Array> {
  const body = events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("");
  return new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(enc.encode(body));
      c.close();
    },
  });
}

/** 第 n 次 pull 时失败的流（前 n-1 次 pull 正常产出 events） */
function flakyStream(events: unknown[], failAtPull: number): ReadableStream<Uint8Array> {
  let pulls = 0;
  return new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(enc.encode(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("")));
    },
    pull(c) {
      pulls += 1;
      if (pulls >= failAtPull) {
        c.error(new Error("network dropped"));
        return;
      }
      c.close();
    },
  });
}

async function collect(it: AsyncIterable<AiChatStreamChunk>): Promise<AiChatStreamChunk[]> {
  const out: AiChatStreamChunk[] = [];
  for await (const chunk of it) out.push(chunk);
  return out;
}

describe("useStream.streamWithResume", () => {
  test("流自然结束：行为与 stream 一致且不触发 reconnect", async () => {
    const { streamWithResume, isAborted } = useStream();
    const reconnect = vi.fn(() => Promise.resolve(sse([{ type: "text", content: "x" }])));
    const chunks = await collect(
      streamWithResume(sse([{ type: "text", content: "a" }]), { reconnect, retryDelay: 1 }),
    );
    expect(chunks).toEqual([{ type: "text", content: "a" }]);
    expect(reconnect).not.toHaveBeenCalled();
    expect(isAborted.value).toBe(false);
  });

  test("中途断线：按 reconnect 续传剩余内容（不重不漏）", async () => {
    const { streamWithResume } = useStream();
    const reconnect = vi.fn(() =>
      Promise.resolve(
        sse([
          { type: "text", content: "c" },
          { type: "text", content: "d" },
        ]),
      ),
    );
    const chunks = await collect(
      streamWithResume(flakyStream([{ type: "text", content: "a" }], 1), {
        reconnect,
        retryDelay: 1,
      }),
    );
    // 首段 a 落地 → 断线 → 续传 c/d；无重复无丢失
    expect(chunks.map((c) => (c as { content: string }).content)).toEqual(["a", "c", "d"]);
    expect(reconnect).toHaveBeenCalledTimes(1);
  }, 30000);

  test("超过 maxRetries 后抛出最后一次错误", async () => {
    const { streamWithResume } = useStream();
    const reconnect = vi.fn(() => Promise.reject(new Error("still down")));
    await expect(
      collect(streamWithResume(flakyStream([], 1), { reconnect, retryDelay: 1, maxRetries: 2 })),
    ).rejects.toThrow("still down");
    expect(reconnect).toHaveBeenCalledTimes(2);
  }, 30000);

  test("shouldRetry 返回 false 时立即透传错误", async () => {
    const { streamWithResume } = useStream();
    const reconnect = vi.fn(() => Promise.resolve(sse([])));
    await expect(
      collect(
        streamWithResume(flakyStream([], 1), {
          reconnect,
          retryDelay: 1,
          shouldRetry: () => false,
        }),
      ),
    ).rejects.toThrow("network dropped");
    expect(reconnect).not.toHaveBeenCalled();
  }, 30000);

  test("用户 abort 后不再重连、静默结束", async () => {
    const { streamWithResume, abort } = useStream();
    const reconnect = vi.fn(() => Promise.resolve(sse([{ type: "text", content: "z" }])));
    const it = streamWithResume(flakyStream([{ type: "text", content: "a" }], 1), {
      reconnect,
      retryDelay: 1,
      maxRetries: 5,
    })[Symbol.asyncIterator]();

    const first = await it.next();
    expect(first.value).toEqual({ type: "text", content: "a" });

    // 在断线错误与重连之间（退避期）中止
    const pending = it.next();
    abort("user");
    const done = await pending;
    expect(done.done).toBe(true);
    expect(reconnect).not.toHaveBeenCalled();
  }, 30000);
});
