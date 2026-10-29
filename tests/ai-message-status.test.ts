/**
 * R13 消息状态机 + 多模态分片测试
 *
 * 覆盖两块：
 * 1. `types/ai-message` 的类型常量、分类、跨映射、内容归一化与投影；
 * 2. `useChat` 的消息生命周期迁移（pending → streaming → complete / error / aborted，
 *    以及 `retry` 原地重跑、`regenerate` 重建）。
 * 3. `YdChatPage` 对多模态分片与状态 UI 的渲染。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { useChat, type AiChatStreamChunk } from "../src/composables/use-chat";
import {
  AI_CHAT_MESSAGE_STATUSES,
  AI_CHAT_MESSAGE_TERMINAL_STATUSES,
  buildMessageContent,
  getAiChatMessageStatusKind,
  getMessageFileParts,
  getMessageFiles,
  getMessageImageParts,
  getMessageStatus,
  getMessageText,
  isAiChatMessageTerminal,
  normalizeMessageContent,
  toAiNodeStatus,
  type AiChatMessage,
  type AiChatMessageStatus,
} from "../src/types/ai-message";
import YdChatPage from "../src/components/base/chat-page/chat-page.vue";

/** 轮询等待条件成立（避免依赖固定 sleep 的时序） */
async function waitFor(fn: () => boolean, timeout = 2000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (fn()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error("waitFor timeout");
}

/**
 * 可控的流式请求：每个分片前 sleep 5ms，并在 yield 前回调 `onYield(index)`，
 * 便于在第 N 个分片处精确触发 stop()。
 */
function chunkRequest(chunks: AiChatStreamChunk[], onYield?: (index: number) => void) {
  return () =>
    (async function* () {
      for (let i = 0; i < chunks.length; i++) {
        await new Promise((resolve) => setTimeout(resolve, 5));
        onYield?.(i);
        yield chunks[i]!;
      }
    })();
}

/* ──────────────────────────────────────────────────────────────────────────
 * 1. 状态常量 / 分类 / 跨映射
 * ────────────────────────────────────────────────────────────────────────── */

describe("AiChatMessageStatus — 常量与分类", () => {
  test("状态常量覆盖 5 个取值", () => {
    expect([...AI_CHAT_MESSAGE_STATUSES].sort()).toEqual([
      "aborted",
      "complete",
      "error",
      "pending",
      "streaming",
    ]);
  });

  test("终态常量是全集的子集，且含 complete/error/aborted", () => {
    const all = new Set<string>(AI_CHAT_MESSAGE_STATUSES);
    for (const status of AI_CHAT_MESSAGE_TERMINAL_STATUSES) {
      expect(all.has(status)).toBe(true);
    }
    expect([...AI_CHAT_MESSAGE_TERMINAL_STATUSES].sort()).toEqual(["aborted", "complete", "error"]);
  });

  test("getAiChatMessageStatusKind 归类正确", () => {
    expect(getAiChatMessageStatusKind("pending")).toBe("idle");
    expect(getAiChatMessageStatusKind("streaming")).toBe("active");
    expect(getAiChatMessageStatusKind("complete")).toBe("terminal");
    expect(getAiChatMessageStatusKind("error")).toBe("terminal");
    expect(getAiChatMessageStatusKind("aborted")).toBe("terminal");
  });

  test("isAiChatMessageTerminal 与归类一致", () => {
    expect(isAiChatMessageTerminal("pending")).toBe(false);
    expect(isAiChatMessageTerminal("streaming")).toBe(false);
    expect(isAiChatMessageTerminal("complete")).toBe(true);
    expect(isAiChatMessageTerminal("error")).toBe(true);
    expect(isAiChatMessageTerminal("aborted")).toBe(true);
  });

  test("toAiNodeStatus 跨映射：aborted 无对应语义 → null", () => {
    expect(toAiNodeStatus("pending")).toBe("pending");
    expect(toAiNodeStatus("streaming")).toBe("running");
    expect(toAiNodeStatus("complete")).toBe("success");
    expect(toAiNodeStatus("error")).toBe("error");
    expect(toAiNodeStatus("aborted")).toBeNull();
  });

  test("每个状态都能映射到可判定的结果（穷举，防新增状态漏映射）", () => {
    for (const status of AI_CHAT_MESSAGE_STATUSES) {
      const mapped = toAiNodeStatus(status);
      expect(mapped === null || typeof mapped === "string").toBe(true);
    }
  });
});

describe("getMessageStatus — 缺省状态推导", () => {
  test("有 status 时以 status 为准", () => {
    expect(getMessageStatus({ status: "aborted" })).toBe("aborted");
  });

  test("无 status 时按 error 推导：有 error → error，否则 → complete", () => {
    expect(getMessageStatus({ error: "boom" })).toBe("error");
    expect(getMessageStatus({})).toBe("complete");
  });
});

/* ──────────────────────────────────────────────────────────────────────────
 * 2. 内容归一化与投影
 * ────────────────────────────────────────────────────────────────────────── */

describe("内容归一化与投影", () => {
  test("normalizeMessageContent：空串 → []，非空串 → 单 text 分片", () => {
    expect(normalizeMessageContent("")).toEqual([]);
    expect(normalizeMessageContent(undefined)).toEqual([]);
    expect(normalizeMessageContent("hi")).toEqual([{ type: "text", text: "hi" }]);
  });

  test("normalizeMessageContent：数组返回副本（不共享引用）", () => {
    const parts = [{ type: "text", text: "a" }] as const;
    const normalized = normalizeMessageContent([...parts]);
    expect(normalized).toEqual([{ type: "text", text: "a" }]);
    expect(normalized).not.toBe(parts);
  });

  test("buildMessageContent：无附件时返回纯 string（老形态）", () => {
    expect(buildMessageContent("hello")).toBe("hello");
    expect(buildMessageContent("")).toBe("");
  });

  test("buildMessageContent：图片附件归入 image 分片，其余归入 file 分片", () => {
    const content = buildMessageContent("look", [
      { name: "a.png", type: "image/png", url: "/a.png" },
      { name: "spec.pdf", type: "application/pdf", url: "/spec.pdf", size: 1024 },
    ]);
    expect(Array.isArray(content)).toBe(true);
    expect(getMessageText(content)).toBe("look");
    expect(getMessageImageParts(content)).toHaveLength(1);
    expect(getMessageImageParts(content)[0]?.url).toBe("/a.png");
    expect(getMessageFileParts(content)).toHaveLength(1);
    expect(getMessageFileParts(content)[0]?.name).toBe("spec.pdf");
  });

  test("getMessageText：只拼接 text 分片，忽略图片/文件", () => {
    const parts: AiChatMessage["content"] = [
      { type: "text", text: "前" },
      { type: "image", url: "/a.png" },
      { type: "text", text: "后" },
      { type: "file", name: "f.txt" },
    ];
    expect(getMessageText(parts)).toBe("前后");
    // 字符串入参直接返回（老用法零成本）
    expect(getMessageText("plain")).toBe("plain");
  });

  test("getMessageImageParts / getMessageFileParts：字符串内容返回空数组", () => {
    expect(getMessageImageParts("plain")).toEqual([]);
    expect(getMessageFileParts("plain")).toEqual([]);
    expect(getMessageFiles("plain")).toEqual([]);
  });

  test("getMessageFiles：派生出附件列表（files 兼容字段的来源）", () => {
    const content = buildMessageContent("", [
      { name: "a.png", type: "image/png", url: "/a.png" },
      { name: "spec.pdf", type: "application/pdf", url: "/spec.pdf", size: 1024 },
    ]);
    const files = getMessageFiles(content);
    expect(files).toHaveLength(2);
    expect(files[0]).toMatchObject({ name: "a.png", type: "image/png", url: "/a.png" });
    expect(files[1]).toMatchObject({ name: "spec.pdf", size: 1024 });
  });
});

/* ──────────────────────────────────────────────────────────────────────────
 * 3. useChat 状态迁移
 * ────────────────────────────────────────────────────────────────────────── */

describe("useChat — 消息生命周期迁移", () => {
  test("send：user 消息插入即 complete，assistant 走 pending → streaming → complete", async () => {
    const { messages, send } = useChat({ request: chunkRequest(["He", "llo"]) });
    await send("hi");

    expect(messages.value).toHaveLength(2);
    expect(messages.value[0]?.role).toBe("user");
    expect(messages.value[0]?.status).toBe("complete");
    expect(messages.value[1]?.status).toBe("complete");
    expect(getMessageText(messages.value[1]!.content)).toBe("Hello");
    // 纯文本消息保持 string 形态（老消费方不受影响）
    expect(typeof messages.value[1]?.content).toBe("string");
  });

  test("发送带图片附件：content 变分片数组，files 为派生字段", async () => {
    // request 允许返回同步 Iterable；空数组即「本次请求不产出内容」
    const { messages, send } = useChat({ request: () => [] });
    await send("看图", { files: [{ name: "a.png", type: "image/png", url: "/a.png" }] });

    const user = messages.value[0]!;
    expect(Array.isArray(user.content)).toBe(true);
    expect(getMessageImageParts(user.content)).toHaveLength(1);
    expect(user.files).toHaveLength(1);
  });

  test("流式抛错：assistant 原地落 error（不新增消息、不丢内容）", async () => {
    const request = () =>
      (async function* () {
        yield "partial";
        throw new Error("boom");
      })();
    const { messages, error, send } = useChat({ request });
    await send("hi");

    expect(messages.value).toHaveLength(2);
    expect(messages.value[1]?.status).toBe("error");
    expect(messages.value[1]?.error).toBe("boom");
    expect(error.value).toBe("boom");
    // 已收到的部分内容保留
    expect(getMessageText(messages.value[1]!.content)).toBe("partial");
  });

  test("stop()：立即落 aborted，且保留已收到的部分内容", async () => {
    let stopFn: (() => void) | null = null;
    const { messages, send, stop, isStreaming } = useChat({
      request: chunkRequest(["a", "b", "c"], (index) => {
        if (index === 1) stopFn?.();
      }),
    });
    stopFn = stop;

    await send("hi");
    await waitFor(() => messages.value[1]?.status === "aborted");

    expect(messages.value[1]?.status).toBe("aborted");
    expect(isStreaming.value).toBe(false);
    // "a" 已收到，"b"/"c" 被截断
    expect(getMessageText(messages.value[1]!.content)).toBe("a");
  });

  test("stop() 之后上游再回调 setError，不会被改判为 error", async () => {
    // 上游请求自己驱动消息更新，并在 abort 之后才调用 setError
    const request = (opts: { setError: (m: string) => void; signal: AbortSignal }) => {
      return (async function* () {
        yield "a";
        await new Promise((resolve) => setTimeout(resolve, 20));
        if (opts.signal.aborted) opts.setError("late error");
        yield "b";
      })();
    };
    const { messages, send, stop } = useChat({ request });
    const done = send("hi");
    await waitFor(() => getMessageText(messages.value[1]?.content) === "a");
    stop();
    await done;

    expect(messages.value[1]?.status).toBe("aborted");
    expect(messages.value[1]?.error).toBeUndefined();
  });

  test("retry：复用同一条 assistant 消息原地重跑（id 不变、不新增消息）", async () => {
    let calls = 0;
    const request = () => {
      calls++;
      if (calls === 1) {
        // request 允许返回 Promise，reject 即视为请求失败（等价于流式首包就报错）
        return Promise.reject(new Error("boom"));
      }
      return (async function* () {
        yield "recovered";
      })();
    };
    const { messages, send, retry } = useChat({ request });
    await send("hi");
    await waitFor(() => messages.value[1]?.status === "error");

    const failedId = messages.value[1]!.id;
    retry(failedId);
    await waitFor(() => messages.value[1]?.status === "complete");

    expect(messages.value).toHaveLength(2);
    expect(messages.value[1]!.id).toBe(failedId);
    expect(messages.value[1]?.status).toBe("complete");
    expect(messages.value[1]?.error).toBeUndefined();
    expect(getMessageText(messages.value[1]!.content)).toBe("recovered");
    expect(calls).toBe(2);
  });

  test("retry 无参数：回退到最后一条 assistant", async () => {
    let calls = 0;
    const request = () => {
      calls++;
      if (calls === 1) {
        return Promise.reject(new Error("boom"));
      }
      return (async function* () {
        yield "ok";
      })();
    };
    const { messages, send, retry } = useChat({ request });
    await send("hi");
    await waitFor(() => messages.value[1]?.status === "error");

    retry();
    await waitFor(() => messages.value[1]?.status === "complete");
    expect(getMessageText(messages.value[1]!.content)).toBe("ok");
  });

  test("regenerate：保留 user 消息，回答以新版本追加（R15 起同 id、不重建）", async () => {
    let calls = 0;
    const request = () => {
      calls++;
      const n = calls;
      return (async function* () {
        yield `v${n}`;
      })();
    };
    const { messages, send, regenerate, switchVersion } = useChat({ request });
    await send("hi");
    await waitFor(() => messages.value[1]?.status === "complete");

    const firstId = messages.value[1]!.id;
    regenerate();
    await waitFor(() => messages.value[1]?.status === "complete" && calls === 2);

    // R15：不再把回答裁掉重建——同一条消息、同一个 id，两版回答并存
    expect(messages.value).toHaveLength(2);
    expect(messages.value[1]!.id).toBe(firstId);
    expect(messages.value[1]!.versions?.map((v) => getMessageText(v.content))).toEqual([
      "v1",
      "v2",
    ]);
    expect(messages.value[1]!.activeVersion).toBe(1);
    expect(getMessageText(messages.value[1]!.content)).toBe("v2");

    // 切回旧版本：顶层字段被镜像回 v1，versions 本身不增删
    expect(switchVersion(firstId, 0)).toBe(true);
    expect(getMessageText(messages.value[1]!.content)).toBe("v1");
    expect(messages.value[1]!.activeVersion).toBe(0);
    expect(messages.value[1]!.versions).toHaveLength(2);
  });

  test("isStreaming 与消息状态保持一致（终态后为 false）", async () => {
    const { isStreaming, send, messages } = useChat({ request: chunkRequest(["x"]) });
    expect(isStreaming.value).toBe(false);
    const done = send("hi");
    await waitFor(() => isStreaming.value === true);
    await done;
    await waitFor(() => messages.value[1]?.status === "complete");
    expect(isStreaming.value).toBe(false);
  });
});

/* ──────────────────────────────────────────────────────────────────────────
 * 4. YdChatPage 多模态分片与状态 UI
 * ────────────────────────────────────────────────────────────────────────── */

const pageStubs = {
  YdButton: { template: "<button @click='$emit(\"click\")'><slot /></button>" },
  YdIcon: true,
  YdMarkdown: {
    props: ["modelValue"],
    template: "<div class='yd-markdown-stub'>{{ modelValue }}</div>",
  },
  YdModelSelector: { template: "<div />" },
  YdConversation: {
    template: "<div><slot /></div>",
    methods: { followIfAtBottom: () => {}, scrollToBottom: () => {} },
  },
  YdPromptInput: { template: "<div><slot /><slot name='toolbar' /></div>" },
  YdReasoning: true,
  YdStreamingMarkdown: { props: ["content", "streaming"], template: "<div>{{ content }}</div>" },
  YdFeedbackButtons: true,
  YdMessageActions: true,
  YdAiLoader: true,
  YdAttachmentPreview: {
    props: ["name", "url", "fileSize", "type", "variant", "size", "removable"],
    template: "<div class='yd-attachment-stub'>{{ name }}</div>",
  },
};

function mountPage(messages: AiChatMessage[]) {
  return mount(YdChatPage, { props: { messages }, global: { stubs: pageStubs } });
}

function msg(patch: Partial<AiChatMessage> & { id: string; role: AiChatMessage["role"] }) {
  return { content: "", status: "complete" as AiChatMessageStatus, ...patch } as AiChatMessage;
}

describe("YdChatPage — 多模态分片渲染", () => {
  // 文件首个用例承担 chat-page.vue 的编译/transform 开销，并发全量下会顶破
  // 默认超时（与 markdown-shiki / branch-push-11 同类装载抖动），显式放宽。
  test("带图片分片时渲染缩略图，文本仍走 Markdown", async () => {
    const wrapper = mountPage([
      msg({
        id: "m1",
        role: "user",
        content: [
          { type: "text", text: "看图" },
          { type: "image", url: "/a.png", alt: "图 A" },
        ],
      }),
    ]);

    const images = wrapper.findAll("img.yd-chat-message__media-image");
    expect(images).toHaveLength(1);
    expect(images[0]?.attributes("src")).toBe("/a.png");
    expect(images[0]?.attributes("alt")).toBe("图 A");
    expect(wrapper.find(".yd-markdown-stub").text()).toBe("看图");
  }, 30000);

  test("带文件分片时复用 YdAttachmentPreview card 变体", () => {
    const wrapper = mountPage([
      msg({
        id: "m1",
        role: "user",
        content: [{ type: "file", name: "spec.pdf", url: "/spec.pdf", size: 1024 }],
      }),
    ]);

    const attachments = wrapper.findAll(".yd-attachment-stub");
    expect(attachments).toHaveLength(1);
    expect(attachments[0]?.text()).toBe("spec.pdf");
  });

  test("纯文本消息不渲染媒体/附件区（零开销）", () => {
    const wrapper = mountPage([msg({ id: "m1", role: "user", content: "纯文本" })]);
    expect(wrapper.findAll(".yd-chat-message__media").length).toBe(0);
    expect(wrapper.findAll(".yd-chat-message__attachments").length).toBe(0);
  });
});

describe("YdChatPage — 状态驱动 UI", () => {
  test("error 态展示错误条，点击重试按钮 emit retry(messageId)", async () => {
    const wrapper = mountPage([
      msg({ id: "u1", role: "user", content: "hi" }),
      msg({ id: "a1", role: "assistant", content: "partial", status: "error", error: "boom" }),
    ]);

    const errorBar = wrapper.find(".yd-chat-message__error");
    expect(errorBar.exists()).toBe(true);
    expect(errorBar.attributes("role")).toBe("alert");
    expect(errorBar.text()).toContain("boom");

    await wrapper.find(".yd-chat-message__error-retry").trigger("click");
    const retryEvents = wrapper.emitted("retry");
    expect(retryEvents).toBeTruthy();
    expect(retryEvents![0]).toEqual(["a1"]);
  });

  test("aborted 态展示已中止标记，且不带重试按钮", () => {
    const wrapper = mountPage([
      msg({ id: "u1", role: "user", content: "hi" }),
      msg({ id: "a1", role: "assistant", content: "partial", status: "aborted" }),
    ]);

    expect(wrapper.find(".yd-chat-message__aborted").exists()).toBe(true);
    expect(wrapper.find(".yd-chat-message__error").exists()).toBe(false);
  });

  test("complete 态不展示任何状态条", () => {
    const wrapper = mountPage([
      msg({ id: "a1", role: "assistant", content: "done", status: "complete" }),
    ]);
    expect(wrapper.find(".yd-chat-message__error").exists()).toBe(false);
    expect(wrapper.find(".yd-chat-message__aborted").exists()).toBe(false);
  });

  test("省略 status 时按 error 字段推导（老数据仍显示错误条）", () => {
    const wrapper = mountPage([
      msg({ id: "a1", role: "assistant", content: "", status: undefined, error: "legacy" }),
    ]);
    expect(wrapper.find(".yd-chat-message__error").exists()).toBe(true);
  });
});
