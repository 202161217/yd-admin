/**
 * `useChat` ↔ `YdChatPage` 集成测试 —— 真实接线，不用 stub 组件。
 *
 * 存在的理由：这两者的**契约是字段级的**（`sources` / `usage` / `interrupt` /
 * `versions` / 多模态分片），而组件单测全用 stub 把子组件替换掉了 ——
 * 于是「`useChat` 产出的字段，`YdChatPage` 到底渲不渲染」这件事此前**零覆盖**。
 * 这正是 `sources` 在 chat-page 里缺失一个版本却没人发现的原因。
 *
 * 因此本文件刻意：
 *   - 用**真实的** `YdChatPage`（只 stub 掉 markdown / 图标等重渲染件）；
 *   - 用**真实的** `useChat`（只把 `request` 换成受控的 chunk 生成器）；
 *   - 断言 DOM 上能看到 `useChat` 写进消息的每个字段。
 */
import { describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import YdChatPage from "../src/components/base/chat-page/chat-page.vue";
import { useChat } from "../src/composables/use-chat";
import type { AiChatStreamChunk, AiChatStreamRequest } from "../src/types/ai-message";

const stubs = {
  YdButton: { template: "<button><slot /></button>" },
  YdIcon: { props: ["name"], template: "<i />" },
  YdMarkdown: {
    props: ["modelValue"],
    template: "<div class='md-stub'>{{ modelValue }}</div>",
  },
  YdModelSelector: { template: "<div />" },
  YdConversation: {
    template: "<div class='conv-stub'><slot /></div>",
    methods: { followIfAtBottom: () => {}, scrollToBottom: () => {}, getIsAtBottom: () => true },
  },
  YdPromptInput: {
    props: ["modelValue", "files", "placeholder", "disabled", "streaming", "allowAttachments"],
    // ⚠️ 必须声明 emits：否则 `$emit("submit", …)` 不会冒泡到父级的 @submit
    emits: ["submit", "stop", "update:modelValue", "update:files"],
    template:
      "<div class='prompt-stub'><button class='prompt-submit' @click=\"$emit('submit', '来自输入区', [])\">go</button><slot /><slot name='toolbar' /></div>",
  },
  YdChatWelcome: true,
  YdMessageActions: true,
  YdAiLoader: { template: "<div class='loader-stub' />" },
  YdReasoning: {
    props: ["content"],
    template: "<div class='yd-reasoning'>{{ content }}</div>",
  },
  YdStreamingMarkdown: {
    props: ["content"],
    template: "<div class='streaming-stub'>{{ content }}</div>",
  },
};

/** 用一个 chunk 数组构造受控 request */
function chunkRequest(chunks: AiChatStreamChunk[]): AiChatStreamRequest {
  return async function* () {
    for (const c of chunks) yield c;
  };
}

/**
 * 让出一帧。
 *
 * `useChat` 的流式正文走 rAF 合帧（`scheduleContentFlush`）落地，`nextTick`
 * 只推微任务、推不动 rAF；happy-dom 里 rAF 需要真实的定时器推进。
 */
function flushFrame(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 20));
}

/**
 * 把 `useChat` 接到 `YdChatPage` 上，返回 wrapper 与 chat API。
 * 接线方式与真实消费方一致（`docs/components/use-chat.md` 的示例）。
 */
function mountIntegrated(request: AiChatStreamRequest) {
  const chat = useChat({ request });

  const Host = defineComponent({
    name: "IntegrationHost",
    setup() {
      // ⚠️ 必须用 computed / 在 render 内读 `.value`：`useChat` 的返回值是 ref，
      // 在 setup 里读一次只会拿到快照，之后流式状态变化不会触发重渲染。
      return () =>
        h(YdChatPage, {
          messages: chat.messages.value,
          streaming: chat.isStreaming.value,
          onSend: (text: string) => void chat.send(text),
          onRetry: (id: string) => chat.retry(id),
          onApprove: (_id: string, toolCallId: string) => chat.approve(toolCallId),
          onReject: (_id: string, toolCallId: string) => chat.reject(toolCallId, "拒绝"),
          onSwitchVersion: (id: string, i: number) => chat.switchVersion(id, i),
        });
    },
  });

  const wrapper = mount(Host, { global: { stubs } });
  return { wrapper, chat };
}

describe("集成：useChat 产出的字段在 YdChatPage 上可见", () => {
  test("sources 增量累积后渲染出 YdSources", async () => {
    const { wrapper, chat } = mountIntegrated(
      chunkRequest([
        { type: "text", content: "回答" },
        { type: "sources", items: [{ title: "文档 A" }, { title: "文档 B" }] },
      ]),
    );
    await chat.send("问");
    await nextTick();

    // 这是「字段级契约」的断言：sources 曾经在 chat-page 里完全不渲染
    expect(wrapper.find(".yd-sources").exists()).toBe(true);
    expect(wrapper.text()).toContain("文档 A");
  });

  test("token 增量累积后 showUsage 开启才渲染用量", async () => {
    const chat = useChat({
      request: chunkRequest([
        { type: "text", content: "回答" },
        { type: "token", usage: { input: 10, output: 20, total: 30 } },
      ]),
    });

    const Host = defineComponent({
      setup: () => () => h(YdChatPage, { messages: chat.messages.value, showUsage: true }),
    });
    const wrapper = mount(Host, { global: { stubs } });
    await chat.send("问");
    await nextTick();

    expect(wrapper.find(".yd-token-counter").exists()).toBe(true);
    expect(wrapper.find(".yd-token-counter").text()).toContain("30");
  });

  test("tool_call 增量累积后渲染出 YdToolCall（arguments 而非 input）", async () => {
    const { wrapper, chat } = mountIntegrated(
      chunkRequest([
        {
          type: "tool_call",
          id: "t1",
          name: "searchDocs",
          arguments: { q: "vue" },
          status: "success",
        },
        { type: "text", content: "已检索" },
      ]),
    );
    await chat.send("问");
    await nextTick();

    const tool = wrapper.find(".yd-tool-call");
    expect(tool.exists()).toBe(true);
    expect(tool.text()).toContain("searchDocs");
  });

  test("reasoning 增量累积后渲染出 YdReasoning", async () => {
    const { wrapper, chat } = mountIntegrated(
      chunkRequest([
        { type: "reasoning", content: "先想一想" },
        { type: "text", content: "答案" },
      ]),
    );
    await chat.send("问");
    await nextTick();

    expect(wrapper.find(".yd-reasoning").exists()).toBe(true);
    expect(wrapper.text()).toContain("先想一想");
  });

  test("流式正文写进消息后「思考中」指示器收起（不再依赖 streamingContent）", async () => {
    let release: (() => void) | null = null;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const request: AiChatStreamRequest = async function* () {
      yield { type: "text", content: "第一段" };
      await gate;
      yield { type: "text", content: "第二段" };
    };

    const { wrapper, chat } = mountIntegrated(request);
    const sending = chat.send("问");

    // ⚠️ `useChat` 的正文落地走 rAF 合帧（`scheduleContentFlush`），
    // 单纯 `nextTick` 推不动 —— 必须让出一帧。
    await flushFrame();
    await flushFrame();

    // 已有正文 → 指示器必须收起（旧判据用 streamingContent，接 useChat 时恒为空）
    expect(wrapper.text()).toContain("第一段");
    expect(wrapper.find(".loader-stub").exists()).toBe(false);

    release!();
    await sending;
  });
});

describe("集成：审批链路（R14）", () => {
  test("requiresApproval 挂起 → 渲染审批卡 → 批准后事件回到 useChat 并续跑", async () => {
    const segments: number[] = [];
    const request: AiChatStreamRequest = async function* ({ messages }) {
      segments.push(1);
      const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
      const resumed = (lastAssistant?.toolCalls?.length ?? 0) > 0;

      if (!resumed) {
        yield {
          type: "tool_call",
          id: "t-approve",
          name: "deleteFiles",
          arguments: { paths: ["a.ts"] },
          status: "approval",
          requiresApproval: true,
          approvalReason: "将删除 1 个文件",
        };
      } else {
        yield { type: "text", content: "已删除" };
      }
    };

    const { wrapper, chat } = mountIntegrated(request);
    const sending = chat.send("帮我删除文件");
    // 让流跑到挂起点
    for (let i = 0; i < 6; i++) await nextTick();

    // 挂起：审批提示条 + 工具卡
    expect(wrapper.find(".yd-chat-message__approval-hint").exists()).toBe(true);
    expect(chat.pendingInterrupt.value?.toolCallId).toBe("t-approve");

    // 通过审批 → useChat 续跑第二段流
    chat.approve("t-approve");
    await sending;
    await nextTick();

    expect(segments.length).toBe(2);
    expect(chat.messages.value.at(-1)?.content).toContain("已删除");
  });

  test("拒绝审批 → 工具转 error，续跑照常", async () => {
    const request: AiChatStreamRequest = async function* ({ messages }) {
      const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
      const resumed = (lastAssistant?.toolCalls?.length ?? 0) > 0;
      if (!resumed) {
        yield {
          type: "tool_call",
          id: "t-reject",
          name: "deleteFiles",
          status: "approval",
          requiresApproval: true,
        };
      } else {
        yield { type: "text", content: "已取消删除" };
      }
    };

    const { chat } = mountIntegrated(request);
    const sending = chat.send("删除文件");
    for (let i = 0; i < 6; i++) await nextTick();

    chat.reject("t-reject", "用户拒绝");
    await sending;

    const tool = chat.messages.value.at(-1)?.toolCalls?.[0];
    expect(tool?.status).toBe("error");
  });
});

describe("集成：多版本（R15）", () => {
  test("regenerate 追加版本而非新增消息，切换版本改变可见正文", async () => {
    let round = 0;
    const request: AiChatStreamRequest = async function* () {
      round += 1;
      yield { type: "text", content: `第 ${round} 版回答` };
    };

    const { wrapper, chat } = mountIntegrated(request);
    await chat.send("问");
    await nextTick();
    expect(wrapper.text()).toContain("第 1 版回答");

    const assistantId = chat.messages.value.at(-1)!.id;
    chat.regenerate(assistantId);
    // 等第二轮流完
    for (let i = 0; i < 8; i++) await nextTick();

    const msg = chat.messages.value.at(-1)!;
    // 同一槽位：消息数不变，版本数增加
    expect(msg.id).toBe(assistantId);
    expect(msg.versions?.length).toBe(2);
    expect(msg.content).toContain("第 2 版回答");

    // 切回第 1 版
    chat.switchVersion(assistantId, 0);
    await nextTick();
    expect(chat.messages.value.at(-1)!.content).toContain("第 1 版回答");
  });

  test("失败消息 retry 原地重跑（id 不变）", async () => {
    let attempt = 0;
    const request: AiChatStreamRequest = async function* () {
      attempt += 1;
      if (attempt === 1) {
        yield { type: "error", message: "上游超时" };
      } else {
        yield { type: "text", content: "重试成功" };
      }
    };

    const { wrapper, chat } = mountIntegrated(request);
    await chat.send("问");
    await nextTick();

    const failed = chat.messages.value.at(-1)!;
    expect(failed.status).toBe("error");
    expect(wrapper.find(".yd-chat-message__error").exists()).toBe(true);

    const failedId = failed.id;
    chat.retry(failedId);
    for (let i = 0; i < 8; i++) await nextTick();

    const retried = chat.messages.value.at(-1)!;
    expect(retried.id).toBe(failedId);
    expect(retried.content).toContain("重试成功");
  });
});

describe("集成：多模态（R13）", () => {
  test("send 带 files → 用户消息渲染附件卡", async () => {
    const { wrapper, chat } = mountIntegrated(chunkRequest([{ type: "text", content: "收到" }]));
    await chat.send("看附件", {
      files: [{ name: "spec.pdf", size: 1024, type: "application/pdf" }],
    });
    await nextTick();

    const userRow = wrapper.findAll(".yd-chat-page__message")[0]!;
    expect(userRow.find(".yd-attachment-preview").exists()).toBe(true);
    expect(userRow.text()).toContain("spec.pdf");
  });

  test("send 带 image 分片 → 用户消息渲染缩略图", async () => {
    const { wrapper, chat } = mountIntegrated(chunkRequest([{ type: "text", content: "收到" }]));
    await chat.send([{ type: "image", url: "/a.png", alt: "图 A" }]);
    await nextTick();

    const img = wrapper.find(".yd-chat-message__media-image");
    expect(img.exists()).toBe(true);
    expect(img.attributes("src")).toBe("/a.png");
  });
});

describe("集成：事件回传闭环", () => {
  test("YdChatPage 的 retry 事件确实驱动了 useChat.retry", async () => {
    let attempts = 0;
    const request: AiChatStreamRequest = async function* () {
      attempts += 1;
      if (attempts === 1) yield { type: "error", message: "boom" };
      else yield { type: "text", content: "ok" };
    };

    const { wrapper, chat } = mountIntegrated(request);
    await chat.send("问");
    await nextTick();

    // 点击 DOM 上的重试按钮（而不是直接调 chat.retry）——验证事件接线
    await wrapper.find(".yd-chat-message__error-retry").trigger("click");
    for (let i = 0; i < 8; i++) await nextTick();

    expect(attempts).toBe(2);
    expect(chat.messages.value.at(-1)!.content).toContain("ok");
  });

  test("YdChatPage 的 send 事件驱动 useChat.send", async () => {
    const { wrapper, chat } = mountIntegrated(chunkRequest([{ type: "text", content: "回" }]));
    // 走真实 DOM 点击（stub 内部 emit submit）→ chat-page 的 handleSend → emit send
    const submit = wrapper.find(".prompt-submit");
    expect(submit.exists()).toBe(true);
    await submit.trigger("click");
    await flushFrame();
    await flushFrame();

    const userMsg = chat.messages.value.find((m) => m.role === "user");
    expect(userMsg).toBeTruthy();
    expect(userMsg!.content).toBe("来自输入区");
  });
});
