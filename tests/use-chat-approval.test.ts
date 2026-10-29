/**
 * R14 interrupt / resume（工具审批回灌）测试
 *
 * 覆盖三块：
 * 1. `applyToolDecision` / `getPendingApprovalToolCall` 纯函数；
 * 2. `useChat` 的 run-loop：mock 流「text → tool_call(requiresApproval) → text」
 *    的完整链路，含 approve / reject 分支、一轮内多次审批、resume hook 覆盖、stop() 收尾；
 * 3. `YdChatPage` 对审批态的渲染与 `approve` / `reject` 事件派发（复用 YdToolCall 审批 UI）。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import { useChat } from "../src/composables/use-chat";
import {
  applyToolDecision,
  getPendingApprovalToolCall,
  getMessageText,
  type AiChatMessage,
  type AiChatStreamChunk,
  type AiToolCall,
} from "../src/types/ai-message";
import YdChatPage from "../src/components/base/chat-page/chat-page.vue";
import YdToolCall from "../src/components/base/tool-call/tool-call.vue";

/** 轮询等待条件成立 */
async function waitFor(fn: () => boolean, timeout = 2000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (fn()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error("waitFor timeout");
}

/** 把分片数组包成异步生成器（每片之间让出事件循环） */
function chunks(list: AiChatStreamChunk[]) {
  return (async function* () {
    for (const chunk of list) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      yield chunk;
    }
  })();
}

/** 需要审批的工具调用分片 */
function approvalChunk(id: string, name = "delete_file"): AiChatStreamChunk {
  return {
    type: "tool_call",
    id,
    name,
    arguments: { path: "/tmp/a.txt" },
    requiresApproval: true,
    approvalReason: "将删除 3 个文件",
  };
}

/* ──────────────────────────────────────────────────────────────────────────
 * 纯函数：applyToolDecision
 * ────────────────────────────────────────────────────────────────────────── */

describe("applyToolDecision — 决议落地", () => {
  const base: AiToolCall[] = [
    { id: "t1", name: "delete_file", status: "approval", requiresApproval: true },
    { id: "t2", name: "read_file", status: "success" },
  ];

  test("通过：status → success，写入 output，并清掉 requiresApproval", () => {
    const next = applyToolDecision(base, { toolCallId: "t1", approved: true, result: { ok: 1 } });
    expect(next[0]?.status).toBe("success");
    expect(next[0]?.output).toEqual({ ok: 1 });
    expect(next[0]?.requiresApproval).toBeUndefined();
    expect("requiresApproval" in next[0]!).toBe(false);
    // 其它工具调用不受影响
    expect(next[1]).toBe(base[1]);
  });

  test("拒绝：status → error，reason 写入 error", () => {
    const next = applyToolDecision(base, {
      toolCallId: "t1",
      approved: false,
      reason: "用户拒绝",
    });
    expect(next[0]?.status).toBe("error");
    expect(next[0]?.error).toBe("用户拒绝");
    expect(next[0]?.requiresApproval).toBeUndefined();
  });

  test("拒绝且未给 reason：回落到 approvalReason", () => {
    const withReason: AiToolCall[] = [
      { id: "t1", name: "rm", status: "approval", requiresApproval: true, approvalReason: "危险" },
    ];
    const next = applyToolDecision(withReason, { toolCallId: "t1", approved: false });
    expect(next[0]?.error).toBe("危险");
  });

  test("未命中 toolCallId：原样返回入参引用（不制造无谓的新数组）", () => {
    const next = applyToolDecision(base, { toolCallId: "nope", approved: true });
    expect(next).toBe(base);
  });

  test("不修改入参数组（纯函数）", () => {
    applyToolDecision(base, { toolCallId: "t1", approved: true, result: 1 });
    expect(base[0]?.status).toBe("approval");
    expect(base[0]?.requiresApproval).toBe(true);
  });

  test("getPendingApprovalToolCall：按 interrupt.toolCallId 定位", () => {
    const message = {
      interrupt: { toolCallId: "t1", toolName: "delete_file" },
      toolCalls: base,
    };
    expect(getPendingApprovalToolCall(message)?.id).toBe("t1");
    expect(getPendingApprovalToolCall({ toolCalls: base })).toBeNull();
  });
});

/* ──────────────────────────────────────────────────────────────────────────
 * run-loop：approve / reject
 * ────────────────────────────────────────────────────────────────────────── */

describe("useChat — 审批挂起与续跑", () => {
  test("approve：挂起 → 决议落地 → 续跑文本追加到同一条消息", async () => {
    let call = 0;
    const { messages, send, approve, pendingInterrupt, isStreaming } = useChat({
      request: () => {
        call++;
        return call === 1 ? chunks(["前", approvalChunk("t1")]) : chunks(["后"]);
      },
    });

    const done = send("hi");

    // 挂起：interrupt 就位、工具调用为 approval 态、回合未结束
    await waitFor(() => pendingInterrupt.value !== null);
    const assistant = messages.value[1]!;
    expect(pendingInterrupt.value).toMatchObject({
      toolCallId: "t1",
      toolName: "delete_file",
      approvalReason: "将删除 3 个文件",
    });
    expect(assistant.toolCalls?.[0]?.status).toBe("approval");
    expect(assistant.status).toBe("streaming");
    expect(isStreaming.value).toBe(true);
    // 挂起期间文本已渲染出「前」
    expect(getMessageText(assistant.content)).toBe("前");

    approve("t1", { deleted: 3 });
    await done;

    // 决议落地
    expect(assistant.toolCalls?.[0]?.status).toBe("success");
    expect(assistant.toolCalls?.[0]?.output).toEqual({ deleted: 3 });
    expect(assistant.toolCalls?.[0]?.requiresApproval).toBeUndefined();
    // 挂起点清除 + 续跑文本接在原文之后（同一条消息，不新增）
    expect(assistant.interrupt).toBeUndefined();
    expect(pendingInterrupt.value).toBeNull();
    expect(messages.value).toHaveLength(2);
    expect(getMessageText(assistant.content)).toBe("前后");
    expect(assistant.status).toBe("complete");
    expect(isStreaming.value).toBe(false);
    expect(call).toBe(2);
  });

  test("reject：工具调用转 error 并带 reason，续跑仍发生", async () => {
    let call = 0;
    const { messages, send, reject, pendingInterrupt } = useChat({
      request: () => {
        call++;
        return call === 1 ? chunks(["我来删除", approvalChunk("t1")]) : chunks(["好的，已取消"]);
      },
    });

    const done = send("删除这些文件");
    await waitFor(() => pendingInterrupt.value !== null);
    reject("t1", "不要删");
    await done;

    const assistant = messages.value[1]!;
    expect(assistant.toolCalls?.[0]?.status).toBe("error");
    expect(assistant.toolCalls?.[0]?.error).toBe("不要删");
    expect(assistant.interrupt).toBeUndefined();
    expect(getMessageText(assistant.content)).toBe("我来删除好的，已取消");
    expect(assistant.status).toBe("complete");
    expect(call).toBe(2);
  });

  test("toolCallId 可省略（同一时刻只有一个待审批项）", async () => {
    let call = 0;
    const { send, approve, pendingInterrupt, messages } = useChat({
      request: () => {
        call++;
        return call === 1 ? chunks([approvalChunk("t1")]) : chunks([]);
      },
    });

    const done = send("hi");
    await waitFor(() => pendingInterrupt.value !== null);
    approve(); // 不传 id
    await done;

    expect(messages.value[1]?.toolCalls?.[0]?.status).toBe("success");
  });

  test("传入不匹配的 toolCallId：不产生决议，保持挂起", async () => {
    let call = 0;
    const { send, approve, pendingInterrupt } = useChat({
      request: () => {
        call++;
        return call === 1 ? chunks([approvalChunk("t1")]) : chunks([]);
      },
    });

    const done = send("hi");
    await waitFor(() => pendingInterrupt.value !== null);
    approve("other-id");
    // 仍是挂起态
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(pendingInterrupt.value?.toolCallId).toBe("t1");

    approve("t1");
    await done;
    expect(call).toBe(2);
  });

  test("一轮内连续两次审批：逐次挂起、逐次续跑", async () => {
    let call = 0;
    const { messages, send, approve, pendingInterrupt } = useChat({
      request: () => {
        call++;
        if (call === 1) return chunks(["a", approvalChunk("t1", "tool_a")]);
        if (call === 2) return chunks(["b", approvalChunk("t2", "tool_b")]);
        return chunks(["c"]);
      },
    });

    const done = send("hi");

    await waitFor(() => pendingInterrupt.value?.toolCallId === "t1");
    approve("t1", 1);
    await waitFor(() => pendingInterrupt.value?.toolCallId === "t2");
    approve("t2", 2);
    await done;

    const assistant = messages.value[1]!;
    expect(getMessageText(assistant.content)).toBe("abc");
    expect(assistant.toolCalls?.map((t) => [t.name, t.status])).toEqual([
      ["tool_a", "success"],
      ["tool_b", "success"],
    ]);
    expect(assistant.interrupt).toBeUndefined();
    expect(call).toBe(3);
  });

  test("stop() 在挂起态：消息转 aborted，run-loop 不卡死", async () => {
    let call = 0;
    const { messages, send, stop, pendingInterrupt, isStreaming } = useChat({
      request: () => {
        call++;
        return call === 1 ? chunks(["部分", approvalChunk("t1")]) : chunks(["不应出现"]);
      },
    });

    const done = send("hi");
    await waitFor(() => pendingInterrupt.value !== null);
    stop();
    await done;

    const assistant = messages.value[1]!;
    expect(assistant.status).toBe("aborted");
    expect(assistant.interrupt).toBeUndefined();
    // 挂起中的审批按拒绝收尾
    expect(assistant.toolCalls?.[0]?.status).toBe("error");
    // 已中止则不再续跑
    expect(call).toBe(1);
    expect(getMessageText(assistant.content)).toBe("部分");
    expect(isStreaming.value).toBe(false);
  });

  test("requiresApproval 但缺少 id：无法回灌决议，跳过审批直接继续", async () => {
    const { messages, send, pendingInterrupt } = useChat({
      request: () => chunks([{ type: "tool_call", name: "noop", requiresApproval: true }, "done"]),
    });

    await send("hi");

    const assistant = messages.value[1]!;
    expect(assistant.interrupt).toBeUndefined();
    expect(pendingInterrupt.value).toBeNull();
    // 没有 id 时按普通工具调用处理（保留 approval 态供 UI 提示，但不挂起回合）
    expect(getMessageText(assistant.content)).toBe("done");
    expect(assistant.status).toBe("complete");
  });

  test("resume hook 覆盖默认续跑：request 只调用一次", async () => {
    let requestCalls = 0;
    const resumeArgs: unknown[] = [];
    const { messages, send, approve, pendingInterrupt } = useChat({
      request: () => {
        requestCalls++;
        return chunks(["前", approvalChunk("t1")]);
      },
      resume: (opts) => {
        resumeArgs.push(opts.decision);
        // 自定义通道：直接给出后续分片，不重新走 request
        return chunks(["后"]);
      },
    });

    const done = send("hi");
    await waitFor(() => pendingInterrupt.value !== null);
    approve("t1", "ok");
    await done;

    expect(requestCalls).toBe(1);
    expect(resumeArgs).toEqual([{ toolCallId: "t1", approved: true, result: "ok" }]);
    expect(getMessageText(messages.value[1]!.content)).toBe("前后");
  });

  /* ── 有状态后端（SSE 长连接）的接线契约 ──
   *
   * 这一组钉的是 `resume` 的三个**非显然**行为。它们此前只写在
   * `docs/components/use-chat.md` 里、没有测试兜底 —— 而文档明确要求后端
   * 据此实现，一旦实现漂移，消费方的长连接就会泄漏或决议丢失。
   */

  test("resume 收到 send 的 data（会话上下文只传一次即可）", async () => {
    let seenData: unknown = "UNSET";
    const { send, approve, pendingInterrupt } = useChat({
      request: () => chunks([approvalChunk("t1")]),
      resume: (opts) => {
        seenData = opts.data;
        return chunks(["后"]);
      },
    });

    const done = send("hi", { data: { sessionId: "s-42" } });
    await waitFor(() => pendingInterrupt.value !== null);
    approve("t1");
    await done;

    expect(seenData).toEqual({ sessionId: "s-42" });
  });

  test("resume 与 request 共用同一个 AbortSignal 实例", async () => {
    const signals: AbortSignal[] = [];
    const { send, approve, pendingInterrupt } = useChat({
      request: (opts) => {
        signals.push(opts.signal);
        return chunks([approvalChunk("t1")]);
      },
      resume: (opts) => {
        signals.push(opts.signal);
        return chunks(["后"]);
      },
    });

    const done = send("hi");
    await waitFor(() => pendingInterrupt.value !== null);
    approve("t1");
    await done;

    expect(signals).toHaveLength(2);
    // 同一个实例：`stop()` 的 abort 必须能同时中止续跑
    expect(signals[0]).toBe(signals[1]);
    expect(signals[1]!.aborted).toBe(false);
  });

  test("stop() 在审批挂起期间：转 aborted、send() 正常 resolve、resume 不被调用", async () => {
    let resumeCalls = 0;
    const { messages, send, stop, pendingInterrupt, isStreaming } = useChat({
      request: () => chunks([approvalChunk("t1")]),
      resume: () => {
        resumeCalls++;
        return chunks(["后"]);
      },
    });

    const done = send("hi");
    await waitFor(() => pendingInterrupt.value !== null);
    stop();
    // 关键：不能挂住 —— 历史实现里「stop 期间挂起」会让 run-loop 永久停在 await
    await done;

    // `resume` 一次都不调：`while (!stopped && …)` 短路。
    // 对**有状态后端**意味着 stop 后服务端收不到任何决议（见文档的警示）。
    expect(resumeCalls).toBe(0);
    expect(isStreaming.value).toBe(false);
    expect(messages.value[1]!.status).toBe("aborted");
    // 挂起点已清除，不残留永远等不到决议的 interrupt
    expect(messages.value[1]!.interrupt).toBeUndefined();
  });

  /* ── onAbort：有状态后端唯一的「决议不会来了」通知通道 ──
   *
   * 背景：`stop()` 期间 `resume` 不调用（上面的用例钉住的），挂起决议会随
   * `finally` 的 `decisions = []` 被丢弃。对无状态后端无所谓，但 SSE 长连接
   * 会在审批点挂到服务端超时。`onAbort` 就是那个出口。
   */

  test("stop() 丢弃决议时触发 onAbort，带上被丢弃的决议", async () => {
    const infos: unknown[] = [];
    const { send, stop, pendingInterrupt } = useChat({
      request: () => chunks([approvalChunk("t1")]),
      resume: () => chunks(["后"]),
      onAbort: (info) => infos.push(info),
    });

    const done = send("hi");
    await waitFor(() => pendingInterrupt.value !== null);
    stop();
    await done;
    // 通知在 finally 里，让出一个宏任务确保已执行
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(infos).toHaveLength(1);
    const info = infos[0] as { messageId: string; decisions: unknown[] };
    expect(typeof info.messageId).toBe("string");
    expect(info.decisions).toEqual([{ toolCallId: "t1", approved: false, reason: "aborted" }]);
  });

  test("stop() 打断 resume 时：已批准未送达 + 自动拒绝的决议一起交给 onAbort", async () => {
    // 这个场景才真正需要 `stopped` 守卫：`decisions` 里可能同时有
    // ① 用户已批准、但 resume 还没送出的（approved: true）
    // ② stop() 自动按拒绝收尾的（approved: false + reason: "aborted"）
    // 两者对服务端都是「不会来了」，必须一起通知，否则 ① 会永久丢失。
    const infos: Array<{ decisions: unknown[] }> = [];
    const { send, approve, stop, pendingInterrupt } = useChat({
      request: () => chunks([approvalChunk("t1"), approvalChunk("t2")]),
      // resume 故意慢：给 stop() 一个插进来的窗口
      resume: async () => {
        await new Promise((resolve) => setTimeout(resolve, 60));
        return chunks(["后"]);
      },
      onAbort: (info) => infos.push(info),
    });

    const done = send("hi");
    await waitFor(() => pendingInterrupt.value?.toolCallId === "t1");
    approve("t1");
    // resume 正在执行中 —— 此时 t2 还没进入审批，t1 的决议也还没送出
    await new Promise((resolve) => setTimeout(resolve, 10));
    stop();
    await done;
    await new Promise((resolve) => setTimeout(resolve, 150));

    expect(infos).toHaveLength(1);
    const ids = (infos[0]!.decisions as Array<{ toolCallId: string }>).map((d) => d.toolCallId);
    // t1 已批准未送达、t2 被自动拒绝 —— 两条都要通知到
    expect(ids).toEqual(["t1", "t2"]);
    const approvedOne = (
      infos[0]!.decisions as Array<{ toolCallId: string; approved: boolean }>
    ).find((d) => d.toolCallId === "t1");
    expect(approvedOne?.approved).toBe(true);
  });

  test("正常走完审批时不触发 onAbort（决议都已通过 resume 送达）", async () => {
    let calls = 0;
    const { send, approve, pendingInterrupt } = useChat({
      request: () => chunks([approvalChunk("t1")]),
      resume: () => chunks(["后"]),
      onAbort: () => {
        calls++;
      },
    });

    const done = send("hi");
    await waitFor(() => pendingInterrupt.value !== null);
    approve("t1");
    await done;
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(calls).toBe(0);
  });

  test("没有挂起项的普通 stop 不触发 onAbort（没有东西要丢弃）", async () => {
    let calls = 0;
    const { send, stop } = useChat({
      request: () => chunks(["一段很长的正文"]),
      onAbort: () => {
        calls++;
      },
    });

    const done = send("hi");
    await new Promise((resolve) => setTimeout(resolve, 10));
    stop();
    await done;
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(calls).toBe(0);
  });

  test("onAbort 抛错不影响终态（消息仍落 aborted）", async () => {
    const { messages, send, stop, pendingInterrupt } = useChat({
      request: () => chunks([approvalChunk("t1")]),
      onAbort: () => {
        throw new Error("通知服务端失败");
      },
    });

    const done = send("hi");
    await waitFor(() => pendingInterrupt.value !== null);
    stop();
    await expect(done).resolves.toBeUndefined();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(messages.value[1]!.status).toBe("aborted");
  });

  test("续跑出错：消息落 error，挂起点已清除", async () => {
    let call = 0;
    const { messages, send, approve, pendingInterrupt } = useChat({
      request: () => {
        call++;
        if (call === 1) return chunks([approvalChunk("t1")]);
        throw new Error("resume boom");
      },
    });

    const done = send("hi");
    await waitFor(() => pendingInterrupt.value !== null);
    approve("t1");
    await done;

    const assistant = messages.value[1]!;
    expect(assistant.status).toBe("error");
    expect(assistant.error).toBe("resume boom");
    expect(assistant.interrupt).toBeUndefined();
    // 决议本身已落地
    expect(assistant.toolCalls?.[0]?.status).toBe("success");
  });
});

/* ──────────────────────────────────────────────────────────────────────────
 * YdChatPage：审批态渲染与事件
 *
 * YdToolCall 用**真实组件**（R14 的核心就是复用它自带的审批 UI），
 * 其余重子件 stub 掉，避免把 chat-page 的编译开销再叠一层。
 * ────────────────────────────────────────────────────────────────────────── */

const pageStubs = {
  YdButton: { template: "<button><slot /></button>" },
  YdIcon: { props: ["name", "size"], template: "<i class='yd-icon-stub' />" },
  YdChatBubble: { template: "<div><slot /><slot name='actions' /></div>" },
  YdMarkdown: {
    props: ["modelValue"],
    template: "<div class='yd-markdown-stub'>{{ modelValue }}</div>",
  },
  YdCodeBlock: { props: ["code"], template: "<pre class='yd-codeblock-stub'>{{ code }}</pre>" },
  YdModelSelector: { template: "<div />" },
  YdConversation: {
    template: "<div><slot /></div>",
    methods: { followIfAtBottom: () => {}, scrollToBottom: () => {} },
  },
  YdPromptInput: { template: "<div><slot /><slot name='toolbar' /></div>" },
  YdReasoning: true,
  YdStreamingMarkdown: { props: ["content"], template: "<div>{{ content }}</div>" },
  YdMessageActions: true,
  YdAiLoader: true,
  YdAttachmentPreview: true,
  YdConversationSidebar: true,
  YdChatWelcome: true,
};

function pageMessage(
  patch: Partial<AiChatMessage> & { id: string; role: AiChatMessage["role"] },
): AiChatMessage {
  return { content: "", status: "complete", ...patch } as AiChatMessage;
}

/** 挂起中的 assistant 消息：一条 requiresApproval 工具调用 + 对应挂起点 */
function suspendedMessage(): AiChatMessage {
  return pageMessage({
    id: "a1",
    role: "assistant",
    status: "streaming",
    content: "前",
    toolCalls: [
      {
        id: "t1",
        name: "delete_file",
        arguments: { path: "/tmp/a.txt" },
        status: "approval",
        requiresApproval: true,
        approvalReason: "将删除 3 个文件",
      },
    ],
    interrupt: {
      toolCallId: "t1",
      toolName: "delete_file",
      approvalReason: "将删除 3 个文件",
    },
  });
}

function mountPage(messages: AiChatMessage[], attrs: Record<string, unknown> = {}) {
  return mount(YdChatPage, { props: { messages }, attrs, global: { stubs: pageStubs } });
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdChatPage — 审批态渲染", () => {
  // 文件首个挂载 chat-page 的用例承担 .vue 编译/transform 开销，显式放宽。
  test("挂起时渲染审批提示、审批原因，并默认展开工具调用卡", async () => {
    const wrapper = mountPage([suspendedMessage()]);

    expect(wrapper.find(".yd-chat-message__approval-hint").exists()).toBe(true);

    const toolCall = wrapper.findComponent(YdToolCall);
    expect(toolCall.exists()).toBe(true);
    expect(toolCall.props("status")).toBe("approval");
    expect(toolCall.props("toolName")).toBe("delete_file");
    expect(toolCall.props("subtitle")).toBe("将删除 3 个文件");
    expect(toolCall.props("index")).toBe(1);
    // 挂起时必须展开，否则批准 / 拒绝按钮藏在折叠区里等于没有
    expect(toolCall.props("defaultExpanded")).toBe(true);
    // 真实 YdToolCall 的审批按钮已渲染
    expect(wrapper.findAll(".yd-tool-call__approval-btn")).toHaveLength(2);
  }, 30000);

  test("点击「批准」派发 approve(messageId, toolCallId)", async () => {
    const wrapper = mountPage([suspendedMessage()]);

    await wrapper.findAll(".yd-tool-call__approval-btn")[0]!.trigger("click");

    expect(wrapper.emitted("approve")).toEqual([["a1", "t1"]]);
    expect(wrapper.emitted("reject")).toBeUndefined();
  });

  test("点击「拒绝」派发 reject(messageId, toolCallId)", async () => {
    const wrapper = mountPage([suspendedMessage()]);

    await wrapper.findAll(".yd-tool-call__approval-btn")[1]!.trigger("click");

    expect(wrapper.emitted("reject")).toEqual([["a1", "t1"]]);
    expect(wrapper.emitted("approve")).toBeUndefined();
  });

  test("无 interrupt 的工具调用：不渲染审批提示，也不默认展开", () => {
    const wrapper = mountPage([
      pageMessage({
        id: "a1",
        role: "assistant",
        content: "done",
        toolCalls: [{ id: "t1", name: "read_file", status: "success", output: { rows: 2 } }],
      }),
    ]);

    expect(wrapper.find(".yd-chat-message__approval-hint").exists()).toBe(false);
    const toolCall = wrapper.findComponent(YdToolCall);
    expect(toolCall.props("defaultExpanded")).toBe(false);
    // 已完成（非 approval 态）→ 无审批按钮
    expect(wrapper.findAll(".yd-tool-call__approval-btn")).toHaveLength(0);
  });

  test("requiresApproval 但缺 id / 缺挂起点：不提示、不默认展开，展开后点击也不派发无效事件", async () => {
    // 上游只发了 requiresApproval 却没给 id：useChat 无法回灌决议，
    // 此时 status 仍是 approval（如实反映后端语义），但消息上没有 interrupt。
    const wrapper = mountPage([
      pageMessage({
        id: "a1",
        role: "assistant",
        content: "noop",
        toolCalls: [{ name: "noop", status: "approval", requiresApproval: true }],
      }),
    ]);

    expect(wrapper.find(".yd-chat-message__approval-hint").exists()).toBe(false);
    const toolCall = wrapper.findComponent(YdToolCall);
    expect(toolCall.props("defaultExpanded")).toBe(false);
    // 折叠态下审批按钮不可达
    expect(wrapper.findAll(".yd-tool-call__approval-btn")).toHaveLength(0);

    // 手动展开后按钮才出现；点击必须被 chat-page 拦下，
    // 否则消费方会收到 toolCallId 为 undefined 的事件，approve() 静默失效。
    await wrapper.find(".yd-tool-call__header").trigger("click");
    const buttons = wrapper.findAll(".yd-tool-call__approval-btn");
    expect(buttons).toHaveLength(2);
    await buttons[0]!.trigger("click");
    await buttons[1]!.trigger("click");

    expect(wrapper.emitted("approve")).toBeUndefined();
    expect(wrapper.emitted("reject")).toBeUndefined();
  });

  test("多个工具调用：序号递增，仅挂起项展开", () => {
    const message = suspendedMessage();
    message.toolCalls = [
      { id: "t0", name: "search", status: "success" },
      ...(message.toolCalls ?? []),
    ];
    const wrapper = mountPage([message]);

    const toolCalls = wrapper.findAllComponents(YdToolCall);
    expect(toolCalls.map((c) => c.props("index"))).toEqual([1, 2]);
    expect(toolCalls.map((c) => c.props("defaultExpanded"))).toEqual([false, true]);
  });

  test("output 为 unknown 时收敛成可渲染形态（字符串原样、数字 String 化）", () => {
    const wrapper = mountPage([
      pageMessage({
        id: "a1",
        role: "assistant",
        content: "x",
        toolCalls: [
          { id: "t1", name: "a", status: "success", output: "plain text" },
          { id: "t2", name: "b", status: "success", output: 42 },
          { id: "t3", name: "c", status: "success", output: null },
        ],
      }),
    ]);

    const toolCalls = wrapper.findAllComponents(YdToolCall);
    expect(toolCalls[0]?.props("output")).toBe("plain text");
    expect(toolCalls[1]?.props("output")).toBe("42");
    expect(toolCalls[2]?.props("output")).toBeUndefined();
  });
});

describe("YdChatPage — 与 useChat 端到端联动", () => {
  test("审批事件接回 useChat 后：工具调用转 success，续跑文本追加进同一条消息", async () => {
    let call = 0;
    const chat = useChat({
      request: () => {
        call++;
        return call === 1 ? chunks(["前", approvalChunk("t1")]) : chunks(["后"]);
      },
    });

    // 把组件事件接回 useChat（消费方最典型的接线方式）
    const wrapper = mount(YdChatPage, {
      props: { messages: chat.messages.value },
      attrs: {
        onApprove: (_messageId: string, toolCallId: string) => chat.approve(toolCallId, { ok: 1 }),
        onReject: (_messageId: string, toolCallId: string) => chat.reject(toolCallId, "用户拒绝"),
      },
      global: { stubs: pageStubs },
    });

    const done = chat.send("hi");
    await waitFor(() => chat.pendingInterrupt.value !== null);
    await nextTick();

    // 挂起态已在 UI 上可见
    expect(wrapper.find(".yd-chat-message__approval-hint").exists()).toBe(true);
    expect(wrapper.findAll(".yd-tool-call__approval-btn")).toHaveLength(2);

    // 点真实按钮 → 事件 → useChat 决议 → 续跑
    await wrapper.findAll(".yd-tool-call__approval-btn")[0]!.trigger("click");
    await done;
    await nextTick();

    const assistant = chat.messages.value[1]!;
    expect(assistant.toolCalls?.[0]?.status).toBe("success");
    expect(assistant.toolCalls?.[0]?.output).toEqual({ ok: 1 });
    expect(getMessageText(assistant.content)).toBe("前后");
    expect(assistant.status).toBe("complete");
    // 决议后审批入口消失，审批提示也撤掉
    expect(wrapper.find(".yd-chat-message__approval-hint").exists()).toBe(false);
    expect(wrapper.findAll(".yd-tool-call__approval-btn")).toHaveLength(0);
    expect(call).toBe(2);
  }, 30000);
});
