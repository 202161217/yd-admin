/**
 * useChat 表征测试 — 锁死消息列表/流式追加/中止/重新生成等 AI 对话状态逻辑。
 */
import { expect, test, describe } from "vite-plus/test";
import {
  useChat,
  toAiFileItem,
  toAiFileItems,
  type AiChatMessage,
  type AiChatStreamChunk,
} from "../src/composables/use-chat";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

async function* fromChunks(chunks: AiChatStreamChunk[]): AsyncGenerator<AiChatStreamChunk> {
  for (const chunk of chunks) {
    await wait(0);
    yield chunk;
  }
}

function requestWith(chunks: AiChatStreamChunk[], log?: string[]) {
  return (opts: { signal: AbortSignal }) => {
    log?.push("request");
    return (async function* () {
      for (const chunk of chunks) {
        if (opts.signal.aborted) throw new DOMException("Aborted", "AbortError");
        await wait(0);
        yield chunk;
      }
    })();
  };
}

describe("useChat send & streaming", () => {
  test("send appends user message then streams into assistant message", async () => {
    const { messages, send } = useChat({
      request: () => fromChunks(["Hello", " ", "World"]) as never,
    });

    await send("Hi");

    expect(messages.value).toHaveLength(2);
    expect(messages.value[0]).toMatchObject({ role: "user", content: "Hi" });
    expect(messages.value[1]).toMatchObject({ role: "assistant", content: "Hello World" });
  });

  test("structured chunks merge text and reasoning separately", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "reasoning", content: "Let me think" },
          { type: "text", content: "Answer" },
        ]) as never,
    });

    await send("q");

    const last = messages.value[messages.value.length - 1];
    expect(last.content).toBe("Answer");
    expect(last.reasoning).toBe("Let me think");
  });

  test("tool_call chunks accumulate into toolCalls", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "tool_call", id: "t1", name: "search", arguments: { q: "vue" } },
          {
            type: "tool_call",
            id: "t2",
            name: "read",
            arguments: { path: "a.ts" },
            status: "success",
          },
        ]) as never,
    });

    await send("q");

    const last = messages.value[messages.value.length - 1];
    expect(last.toolCalls).toHaveLength(2);
    expect(last.toolCalls?.[0]).toMatchObject({ name: "search", status: "running" });
    expect(last.toolCalls?.[1]).toMatchObject({ name: "read", status: "success" });
  });

  test("sources chunks accumulate incrementally", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "sources", items: [{ title: "A", url: "https://a" }] },
          { type: "sources", items: [{ title: "B" }] },
        ]) as never,
    });

    await send("q");

    const last = messages.value[messages.value.length - 1];
    expect(last.sources).toHaveLength(2);
    expect(last.sources?.[0].title).toBe("A");
    expect(last.sources?.[1].title).toBe("B");
  });

  test("token chunks set usage", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([{ type: "token", usage: { input: 10, output: 5, total: 15 } }]) as never,
    });

    await send("q");

    const last = messages.value[messages.value.length - 1];
    expect(last.usage).toEqual({ input: 10, output: 5, total: 15 });
  });

  test("send falls back to input ref content and clears it", async () => {
    const { messages, input, send } = useChat({ request: () => fromChunks(["ok"]) as never });

    input.value = "from input";
    await send();

    expect(messages.value[0].content).toBe("from input");
    expect(input.value).toBe("");
  });

  test("empty input never appends messages", async () => {
    let called = 0;
    const { messages, send } = useChat({
      request: () => {
        called++;
        return undefined;
      },
    });

    await send("   ");
    expect(messages.value).toHaveLength(0);
    expect(called).toBe(0);
  });

  test("isStreaming toggles true during stream and false after", async () => {
    const { isStreaming, send } = useChat({
      request: () => fromChunks(["a", "b"]) as never,
    });

    expect(isStreaming.value).toBe(false);
    const p = send("x");
    expect(isStreaming.value).toBe(true);
    await p;
    expect(isStreaming.value).toBe(false);
  });
});

describe("useChat error & stop", () => {
  test("error chunk sets global error and message.error", async () => {
    const { messages, error, send } = useChat({
      request: () => fromChunks([{ type: "error", message: "boom" }]) as never,
    });

    await send("q");
    expect(error.value).toBe("boom");
    expect(messages.value[1]).toMatchObject({ role: "assistant", error: "boom" });
  });

  test("request throw sets error", async () => {
    const { error, send } = useChat({
      request: () => {
        throw new Error("network down");
      },
    });

    await send("q");
    expect(error.value).toBe("network down");
  });

  test("stop aborts active stream without error", async () => {
    const { messages, isStreaming, error, send, stop } = useChat({
      request: requestWith(["a", "b", "c"], undefined),
    });

    const p = send("q");
    await wait(0);
    await wait(0); // R2.3 语义修正：等首个 chunk 落地后再 stop（此前 stop 早于任何写入，测试靠 stop 后仍写入才通过）
    stop();
    await p;

    expect(isStreaming.value).toBe(false);
    expect(error.value).toBeNull();
    expect(messages.value[1].content).toBe("a");
  });

  test("isStreaming blocks parallel send", async () => {
    const log: string[] = [];
    const { messages, send } = useChat({
      request: requestWith(["x"], log),
    });

    const p = send("a");
    await send("b");
    await p;

    expect(log).toHaveLength(1);
    expect(messages.value).toHaveLength(2);
  });
});

describe("useChat management APIs", () => {
  test("regenerate re-runs the last user message", async () => {
    const log: string[] = [];
    const { messages, send, regenerate } = useChat({ request: requestWith(["answer"], log) });

    await send("question");
    const userId = messages.value[0].id;
    expect(log).toHaveLength(1);
    expect(messages.value).toHaveLength(2);

    regenerate();
    await wait(0);
    // runAssistant 经异步生成器逐块推送，首个 chunk 在第二个 tick 落地
    await wait(0);

    expect(log).toHaveLength(2);
    expect(messages.value.filter((m) => m.role === "user")).toHaveLength(1);
    // 保留原 user 消息 id/timestamp，避免 UI 以 id 为 key 时整条闪烁
    expect(messages.value[0].id).toBe(userId);
    expect(messages.value[1].content).toBe("answer");
  });

  test("regenerate trims replies after the user message only", async () => {
    const { messages, send, regenerate } = useChat({
      request: requestWith(["r1"], undefined),
    });

    await send("first");
    await send("second");
    expect(messages.value).toHaveLength(4);

    const secondUserId = messages.value[2].id;
    regenerate(messages.value[2].id);
    await wait(0);

    expect(messages.value).toHaveLength(4);
    expect(messages.value[0].content).toBe("first");
    expect(messages.value[1].content).toBe("r1");
    expect(messages.value[2].id).toBe(secondUserId);
    expect(messages.value[3].role).toBe("assistant");
  });

  test("removeMessage deletes a single message", async () => {
    const { messages, pushMessage, removeMessage } = useChat({
      request: () => undefined,
    });

    pushMessage({ id: "m1", role: "user", content: "one" });
    pushMessage({ id: "m2", role: "user", content: "two" });
    removeMessage("m1");

    expect(messages.value.map((m) => m.id)).toEqual(["m2"]);
  });

  test("clearConversation empties and stops", async () => {
    const { messages, pushMessage, clearConversation, isStreaming } = useChat({
      request: () => undefined,
    });

    pushMessage({ id: "x", role: "user", content: "hi" });
    clearConversation();

    expect(messages.value).toHaveLength(0);
    expect(isStreaming.value).toBe(false);
  });

  test("setMessages replaces the whole list", async () => {
    const { messages, setMessages } = useChat({ request: () => undefined });
    const next: AiChatMessage[] = [{ id: "n1", role: "system", content: "sys" }];

    setMessages(next);

    expect(messages.value).toEqual(next);
  });
});

describe("useChat stop 写保护（R2.3 回归）", () => {
  test("stop() 后不协作的 iterable 继续吐 chunk 也不再写入消息", async () => {
    let pushNext: (() => void) | null = null;
    const iterable: AsyncIterable<AiChatStreamChunk> = {
      // 故意无视 signal：每次被要求推进才 yield，永不因 abort 结束
      async *[Symbol.asyncIterator]() {
        let i = 0;
        while (true) {
          await new Promise<void>((r) => (pushNext = r));
          yield { type: "text", content: `c${i++}` };
        }
      },
    };
    const { messages, isStreaming, send, stop } = useChat({ request: () => iterable });
    const done = send("q");
    await wait(0);
    pushNext!();
    await wait(0);
    expect(messages.value[messages.value.length - 1].content).toBe("c0");

    stop();
    pushNext!();
    await done;

    expect(isStreaming.value).toBe(false);
    const last = messages.value[messages.value.length - 1];
    expect(last.content).toBe("c0");
    expect(last.content).not.toContain("c1");
  });

  test("runAssistant 复位 stopped：stop 后新的 send 正常流式", async () => {
    const { messages, send, stop } = useChat({
      request: () => fromChunks(["A", "B"]) as never,
    });
    await send("q1");
    stop(); // 置位 stopped，下一次 runAssistant 须复位
    await send("q2");
    const last = messages.value[messages.value.length - 1];
    expect(last.role).toBe("assistant");
    expect(last.content).toBe("AB");
  });

  test("stop 后立即重发：旧流迟到 chunk 不写入新消息，新流正文完整", async () => {
    let pushOld: (() => void) | null = null;
    const oldStream: AsyncIterable<AiChatStreamChunk> = {
      // 旧流：无视 abort，手动推进才吐 chunk（模拟不协作的上游）
      async *[Symbol.asyncIterator]() {
        let i = 0;
        while (true) {
          await new Promise<void>((r) => (pushOld = r));
          yield { type: "text", content: `stale-${i++}` };
        }
      },
    };
    const newStream = fromChunks(["fresh-1", "fresh-2"]) as AsyncIterable<AiChatStreamChunk>;
    let call = 0;
    const { messages, isStreaming, send, stop } = useChat({
      request: () => (++call === 1 ? oldStream : newStream),
    });

    const first = send("q1");
    await wait(0);
    pushOld!(); // 旧流吐出 stale-0
    await wait(0);
    stop(); // 用户停止（消息落 aborted）
    const second = send("q2"); // 立即重发 → 新回合开始
    // 旧流此时仍在 await 推进；新回合已重置 stopped —— 修复前旧流会"复活"
    pushOld!();
    await first;
    await second;

    // 旧流残留 chunk（stale-1）不得出现在任何消息里
    const all = JSON.stringify(messages.value);
    expect(all).not.toContain("stale-1");
    // 新消息由新流完整写入
    const last = messages.value[messages.value.length - 1];
    expect(last.role).toBe("assistant");
    expect(last.content).toBe("fresh-1fresh-2");
    // 新流结束后 isStreaming 保持新回合的收尾值（不被旧流迟到 finally 清掉）
    expect(isStreaming.value).toBe(false);
  });
});

describe("toAiFileItem 适配（R4a File ↔ AiFileItem）", () => {
  test("File 映射为 name/size/type，url 留空由调用方补填", () => {
    const f = new File(["abc"], "a.txt", { type: "text/plain" });
    expect(toAiFileItem(f)).toEqual({ name: "a.txt", size: 3, type: "text/plain" });
  });

  test("toAiFileItems 批量映射且保留顺序", () => {
    const files = [new File(["x"], "one.png", { type: "image/png" }), new File(["yy"], "two.md")];
    const items = toAiFileItems(files);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ name: "one.png", type: "image/png" });
    expect(items[1]!.name).toBe("two.md");
  });

  test("空列表返回空数组", () => {
    expect(toAiFileItems([])).toEqual([]);
  });
});

describe("tool_call upsert 与 sources 去重（L0）", () => {
  test("同 id 的 tool_call 就地合并，不产生重复卡片", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "tool_call", id: "t1", name: "search", arguments: { q: "vue" } },
          // 同一 id 再来一次（续跑段 / 服务端补发）：必须合并而不是追加
          { type: "tool_call", id: "t1", name: "search", status: "success" },
        ]) as never,
    });

    await send("q");
    const last = messages.value[messages.value.length - 1]!;
    expect(last.toolCalls).toHaveLength(1);
    // 后到的 status 覆盖；先到的 name / arguments 不被空值抹掉
    expect(last.toolCalls?.[0]).toMatchObject({
      id: "t1",
      name: "search",
      arguments: { q: "vue" },
      status: "success",
    });
  });

  test("无 id 的 tool_call 仍然追加（旧协议行为不变）", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "tool_call", name: "a" },
          { type: "tool_call", name: "b" },
        ]) as never,
    });

    await send("q");
    expect(messages.value[messages.value.length - 1]?.toolCalls).toHaveLength(2);
  });

  test("sources 按 url 去重，重复来源不使列表膨胀", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "sources", items: [{ title: "A", url: "https://a" }] },
          // 重连续流重新拉整段：同一批来源会再发一次
          { type: "sources", items: [{ title: "A", url: "https://a" }] },
          { type: "sources", items: [{ title: "B", url: "https://b" }] },
        ]) as never,
    });

    await send("q");
    const last = messages.value[messages.value.length - 1]!;
    expect(last.sources).toHaveLength(2);
    expect(last.sources?.map((s) => s.title)).toEqual(["A", "B"]);
  });

  test("sources 无 url 时按 title 去重", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "sources", items: [{ title: "本地文档" }] },
          { type: "sources", items: [{ title: "本地文档" }] },
        ]) as never,
    });

    await send("q");
    expect(messages.value[messages.value.length - 1]?.sources).toHaveLength(1);
  });

  test("sources 重复项以**后到**的为准（服务端补全 snippet）", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "sources", items: [{ title: "A", url: "https://a" }] },
          { type: "sources", items: [{ title: "A", url: "https://a", snippet: "补全" }] },
        ]) as never,
    });

    await send("q");
    expect(messages.value[messages.value.length - 1]?.sources?.[0].snippet).toBe("补全");
  });
});

describe("tool_result / step 分块（L1）", () => {
  test("tool_result 按 id 回填到已有工具调用，状态转 success", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "tool_call", id: "t1", name: "search", arguments: { q: "vue" } },
          { type: "tool_result", id: "t1", output: { hits: 3 } },
        ]) as never,
    });

    await send("q");
    const tool = messages.value[messages.value.length - 1]?.toolCalls?.[0];
    expect(tool).toMatchObject({
      id: "t1",
      name: "search",
      arguments: { q: "vue" },
      output: { hits: 3 },
      status: "success",
    });
  });

  test("tool_result 带 error 时状态转 error 并写入错误信息", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "tool_call", id: "t1", name: "read" },
          { type: "tool_result", id: "t1", error: "ENOENT" },
        ]) as never,
    });

    await send("q");
    const tool = messages.value[messages.value.length - 1]?.toolCalls?.[0];
    expect(tool?.status).toBe("error");
    expect(tool?.error).toBe("ENOENT");
  });

  test("tool_result 未命中 id 时丢弃，不凭空造一张空白工具卡", async () => {
    const { messages, send } = useChat({
      request: () => fromChunks([{ type: "tool_result", id: "ghost", output: 1 }]) as never,
    });

    await send("q");
    expect(messages.value[messages.value.length - 1]?.toolCalls ?? []).toHaveLength(0);
  });

  test("step 分块写入消息的 step，服务端给什么就是什么", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "step", index: 0 },
          { type: "text", content: "a" },
          { type: "step", index: 1 },
          { type: "text", content: "b" },
        ]) as never,
    });

    await send("q");
    expect(messages.value[messages.value.length - 1]?.step).toBe(1);
  });

  test("多段工具调用：tool_call → tool_result → 下一个 tool_call 互不干扰", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "tool_call", id: "a", name: "first" },
          { type: "tool_result", id: "a", output: 1 },
          { type: "tool_call", id: "b", name: "second" },
          { type: "tool_result", id: "b", output: 2 },
        ]) as never,
    });

    await send("q");
    const calls = messages.value[messages.value.length - 1]?.toolCalls ?? [];
    expect(calls).toHaveLength(2);
    expect(calls[0]).toMatchObject({ id: "a", output: 1, status: "success" });
    expect(calls[1]).toMatchObject({ id: "b", output: 2, status: "success" });
  });
});
