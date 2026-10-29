/**
 * L2 有序分片：渲染顺序 + 与扁平字段的等价性守卫。
 *
 * 这组测试是「共存期不漂移」的唯一证据。`content` / `parts` / 扁平字段三者
 * 同时存在，任何一处只改一边都会在运行时静默——本库历史上已发生过两次
 * 同类事故（`ChatMessageToolCall.input` vs `AiToolCall.arguments`；
 * `AiChatMessage.files` 只写不读）。这里逐条钉死。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdChatMessage from "../src/components/base/chat-message/chat-message.vue";
import { useChat } from "../src/composables/use-chat";
import {
  getMessageReasoningText,
  getMessageSources,
  getMessageText,
  getMessageToolCalls,
  hasOrderedParts,
  type AiChatMessage,
  type AiChatStreamChunk,
} from "../src/types/ai-message";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

async function* fromChunks(chunks: AiChatStreamChunk[]): AsyncGenerator<AiChatStreamChunk> {
  for (const chunk of chunks) {
    await wait(0);
    yield chunk;
  }
}

/** 让 rAF 合帧落地（useChat 的正文走 rAF，nextTick 推不动） */
async function settleFrame() {
  await wait(20);
  await nextTick();
}

/**
 * 显隐 prop 用例共用的 stub 集。
 *
 * 比 `mountMessage` 多 stub 了 `YdToolCall`（其真实实现会渲染审批按钮等，
 * 与「是否渲染工具分片」的断言无关）。
 */
const reasoningStubs = {
  YdReasoning: {
    props: ["content"],
    template: "<div class='yd-reasoning-stub'>{{ content }}</div>",
  },
  YdMarkdown: { props: ["modelValue"], template: "<div class='md'>{{ modelValue }}</div>" },
  YdStreamingMarkdown: {
    props: ["content"],
    template: "<div class='md-stream'>{{ content }}</div>",
  },
  YdToolCall: {
    props: ["toolName"],
    template: "<div class='yd-tool-call-stub'>{{ toolName }}</div>",
  },
};

function mountMessage(message: AiChatMessage) {
  return mount(YdChatMessage, {
    props: { message },
    global: {
      stubs: {
        // 只保留结构化容器，避免 markdown / 图标等重依赖干扰断言
        YdReasoning: {
          props: ["content"],
          template: "<div class='yd-reasoning-stub'>{{ content }}</div>",
        },
        YdMarkdown: { props: ["modelValue"], template: "<div class='md'>{{ modelValue }}</div>" },
        YdStreamingMarkdown: {
          props: ["content"],
          template: "<div class='md-stream'>{{ content }}</div>",
        },
      },
    },
  });
}

/* ──────────────────────────────────────────────────────────────────────────
 * 等价性：parts 必须是 content + 扁平字段的超集且逐字段一致
 * ────────────────────────────────────────────────────────────────────────── */

describe("L2 parts 与扁平字段的等价性", () => {
  test("纯文本流：content 仍是 string（R13 承诺不破）", async () => {
    const { messages, send } = useChat({
      request: () => fromChunks([{ type: "text", content: "答案" }]) as never,
    });
    await send("q");
    await settleFrame();

    const last = messages.value[messages.value.length - 1]!;
    expect(typeof last.content).toBe("string");
    expect(last.content).toBe("答案");
    // parts 仍然存在，承载同一段文本
    expect(getMessageText(last.parts)).toBe("答案");
  });

  test("推理 + 正文：reasoning 扁平字段恒等于 parts 中 reasoning 分片的拼接", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "reasoning", content: "想" },
          { type: "reasoning", content: "一下" },
          { type: "text", content: "答" },
        ]) as never,
    });
    await send("q");
    await settleFrame();

    const last = messages.value[messages.value.length - 1]!;
    expect(last.reasoning).toBe("想一下");
    expect(getMessageReasoningText(last.parts)).toBe(last.reasoning);
    // 正文不受推理影响
    expect(getMessageText(last.content)).toBe("答");
    expect(getMessageText(last.parts)).toBe("答");
  });

  test("工具调用：扁平 toolCalls 与 parts 中 tool 分片逐条相等（含对象引用）", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "tool_call", id: "t1", name: "search", arguments: { q: "x" } },
          { type: "tool_result", id: "t1", output: { hits: 1 } },
        ]) as never,
    });
    await send("q");
    await settleFrame();

    const last = messages.value[messages.value.length - 1]!;
    const fromParts = getMessageToolCalls(last.parts);
    expect(fromParts).toHaveLength(last.toolCalls!.length);
    // 逐字段相等
    expect(fromParts[0]).toMatchObject({
      id: "t1",
      name: "search",
      output: { hits: 1 },
      status: "success",
    });
    // 引用共享：状态更新后分片不能还是旧对象
    expect(fromParts[0]).toBe(last.toolCalls![0]);
  });

  test("来源：扁平 sources 与 parts 中 source 分片逐条相等", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "sources", items: [{ title: "A", url: "https://a" }] },
          { type: "sources", items: [{ title: "B", url: "https://b" }] },
        ]) as never,
    });
    await send("q");
    await settleFrame();

    const last = messages.value[messages.value.length - 1]!;
    expect(getMessageSources(last.parts)).toEqual(last.sources);
    expect(getMessageSources(last.parts)).toHaveLength(2);
  });

  test("工具输出回填后，parts 里的 tool 分片同步看到新 output", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "tool_call", id: "t1", name: "f" },
          { type: "tool_result", id: "t1", output: "done" },
        ]) as never,
    });
    await send("q");
    await settleFrame();

    const last = messages.value[messages.value.length - 1]!;
    const part = last.parts!.find((p) => p.type === "tool");
    expect(part).toBeDefined();
    expect(part!.type === "tool" && part.call.output).toBe("done");
  });

  test("content 的 text 分片恒等于 parts 中 text 分片的按序投影", async () => {
    const { messages, send } = useChat({
      request: () =>
        fromChunks([
          { type: "text", content: "前" },
          { type: "tool_call", id: "t1", name: "f" },
          { type: "text", content: "后" },
        ]) as never,
    });
    await send("q");
    await settleFrame();

    const last = messages.value[messages.value.length - 1]!;
    // content 合并成一段（R13 语义），parts 保留三段顺序
    expect(getMessageText(last.content)).toBe("前后");
    expect(getMessageText(last.parts)).toBe("前后");
    const kinds = last.parts!.map((p) => p.type);
    expect(kinds).toEqual(["text", "tool", "text"]);
  });
});

/* ──────────────────────────────────────────────────────────────────────────
 * 渲染顺序：文本 → 工具 → 文本 必须按到达顺序出现在 DOM 上
 * ────────────────────────────────────────────────────────────────────────── */

describe("L2 有序渲染", () => {
  test("文本 → 工具 → 文本 按到达顺序渲染（不是工具全堆在正文上方）", async () => {
    const message: AiChatMessage = {
      id: "m1",
      role: "assistant",
      content: "前后",
      parts: [
        { type: "text", text: "前" },
        { type: "tool", call: { id: "t1", name: "search", status: "success" } },
        { type: "text", text: "后" },
      ],
      toolCalls: [{ id: "t1", name: "search", status: "success" }],
      status: "complete",
    };

    const w = mountMessage(message);
    const html = w.html();
    const firstText = html.indexOf("前");
    const tool = html.indexOf("yd-chat-message__tool-calls");
    const lastText = html.indexOf("后");

    expect(tool).toBeGreaterThan(-1);
    expect(firstText).toBeGreaterThan(-1);
    expect(lastText).toBeGreaterThan(-1);
    // 顺序：前 → 工具 → 后
    expect(firstText).toBeLessThan(tool);
    expect(tool).toBeLessThan(lastText);
  });

  test("推理 → 正文 → 推理：推理分片按位置渲染，不再全部堆在气泡上方", async () => {
    const message: AiChatMessage = {
      id: "m2",
      role: "assistant",
      content: "正文",
      parts: [
        { type: "reasoning", text: "第一段思考" },
        { type: "text", text: "正文" },
        { type: "reasoning", text: "第二段思考" },
      ],
      reasoning: "第一段思考第二段思考",
      status: "complete",
    };

    const w = mountMessage(message);
    // YdReasoning 折叠时正文不在初始 DOM，改按**结构顺序**断言：
    // 三个渲染单元按 parts 顺序出现，两个 reasoning 分居正文前后
    const html = w.html();
    const reasoningCount = (html.match(/yd-reasoning-stub/g) ?? []).length;
    expect(reasoningCount).toBe(2);

    // 用 stub 的 class 定位正文，避免匹配到 aria 属性里的同名字符串
    const body = html.indexOf('class="md"');
    expect(body).toBeGreaterThan(-1);

    // 第一个 reasoning 在正文之前、第二个在正文之后
    const first = html.indexOf("yd-reasoning-stub");
    const last = html.lastIndexOf("yd-reasoning-stub");
    expect(first).toBeLessThan(body);
    expect(last).toBeGreaterThan(body);
  });

  test("连续 source 分片聚合为一组，标题只出现一次", async () => {
    const message: AiChatMessage = {
      id: "m3",
      role: "assistant",
      content: "答",
      parts: [
        { type: "text", text: "答" },
        { type: "source", source: { title: "A", url: "https://a" } },
        { type: "source", source: { title: "B", url: "https://b" } },
      ],
      sources: [
        { title: "A", url: "https://a" },
        { title: "B", url: "https://b" },
      ],
      status: "complete",
    };

    const w = mountMessage(message);
    // 一个来源容器（不是两个）
    expect(w.findAll(".yd-chat-message__sources")).toHaveLength(1);
  });

  test("无 parts 的老消息走固定顺序分支，DOM 结构不变", async () => {
    const message: AiChatMessage = {
      id: "m4",
      role: "assistant",
      content: "答",
      reasoning: "思考",
      toolCalls: [{ id: "t1", name: "search", status: "success" }],
      status: "complete",
    };

    const w = mountMessage(message);
    // 固定顺序分支的结构特征：工具容器直接挂在气泡 body 下（无 unit 包裹层），
    // 且 reasoning 在气泡**之外**（.yd-chat-message 的直接子节点）
    expect(w.find(".yd-chat-message__tool-calls").exists()).toBe(true);
    expect(w.find(".yd-reasoning-stub").exists()).toBe(true);
    // 没有走有序分支：有序分支的 tool 容器同样用该 class，但有序分支下
    // reasoning 会渲染在气泡内部而非外层。这里用「reasoning 是根容器的直接子节点」判定。
    const root = w.find(".yd-chat-message");
    const directReasoning = root.element.children[0];
    expect(directReasoning?.className).toContain("yd-reasoning-stub");
  });

  test("用户消息即使带 parts 也不走有序渲染（附件顺序是输入编排产物）", async () => {
    const message: AiChatMessage = {
      id: "m5",
      role: "user",
      content: [
        { type: "text", text: "看图" },
        { type: "image", url: "/a.png" },
      ],
      parts: [
        { type: "tool", call: { id: "t1", name: "f", status: "success" } },
        { type: "text", text: "看图" },
        { type: "image", url: "/a.png" },
      ],
      status: "complete",
    };

    const w = mountMessage(message);
    // 用户消息的图片仍按固定顺序渲染（正文之下）
    expect(w.find(".yd-chat-message__media-image").exists()).toBe(true);
  });
});

/* ──────────────────────────────────────────────────────────────────────────
 * 显隐 prop 在有序分支下必须同样生效
 *
 * 审计发现的回归：有序分支最初直接遍历分片、无视 showReasoning / showToolCalls /
 * showSources，导致「关掉推理」在有序消息上完全无效。固定顺序分支一直是认的，
 * 因此这是**两条路径行为不一致**，而不是新特性的缺失。
 * ────────────────────────────────────────────────────────────────────────── */

describe("L2 有序分支尊重显隐 prop", () => {
  const orderedMessage: AiChatMessage = {
    id: "m-hide",
    role: "assistant",
    content: "正文",
    parts: [
      { type: "reasoning", text: "推理" },
      { type: "tool", call: { id: "t1", name: "search", status: "success" } },
      { type: "text", text: "正文" },
      { type: "source", source: { title: "A" } },
    ],
    reasoning: "推理",
    toolCalls: [{ id: "t1", name: "search", status: "success" }],
    sources: [{ title: "A" }],
    status: "complete",
  };

  test("showReasoning=false 时不渲染推理分片", () => {
    const w = mount(YdChatMessage, {
      props: { message: orderedMessage, showReasoning: false },
      global: { stubs: reasoningStubs },
    });
    expect(w.findAll(".yd-reasoning-stub")).toHaveLength(0);
  });

  test("showToolCalls=false 时不渲染工具分片", () => {
    const w = mount(YdChatMessage, {
      props: { message: orderedMessage, showToolCalls: false },
      global: { stubs: reasoningStubs },
    });
    expect(w.findAll(".yd-chat-message__tool-calls")).toHaveLength(0);
  });

  test("showSources=false 时不渲染来源分片", () => {
    const w = mount(YdChatMessage, {
      props: { message: orderedMessage, showSources: false },
      global: { stubs: reasoningStubs },
    });
    expect(w.findAll(".yd-chat-message__sources")).toHaveLength(0);
  });

  test("全部关闭时只剩正文", () => {
    const w = mount(YdChatMessage, {
      props: {
        message: orderedMessage,
        showReasoning: false,
        showToolCalls: false,
        showSources: false,
      },
      global: { stubs: reasoningStubs },
    });
    expect(w.findAll(".yd-reasoning-stub")).toHaveLength(0);
    expect(w.findAll(".yd-chat-message__tool-calls")).toHaveLength(0);
    expect(w.findAll(".yd-chat-message__sources")).toHaveLength(0);
    expect(w.find(".md").exists()).toBe(true);
  });

  test("隐藏中间分片后，两侧 source 分片仍能正确聚合", () => {
    const message: AiChatMessage = {
      id: "m-agg",
      role: "assistant",
      content: "答",
      parts: [
        { type: "source", source: { title: "A" } },
        { type: "tool", call: { id: "t", name: "f", status: "success" } },
        { type: "source", source: { title: "B" } },
      ],
      toolCalls: [{ id: "t", name: "f", status: "success" }],
      sources: [{ title: "A" }, { title: "B" }],
      status: "complete",
    };
    // 工具被隐藏后，两个 source 分片在渲染单元里变成「相邻」，应聚合为一组
    const w = mount(YdChatMessage, {
      props: { message, showToolCalls: false },
      global: { stubs: reasoningStubs },
    });
    expect(w.findAll(".yd-chat-message__sources")).toHaveLength(1);
  });
});

/* ──────────────────────────────────────────────────────────────────────────
 * retry 必须清空 parts
 *
 * 审计发现的缺陷：`retry()` 清了 content / reasoning / toolCalls 等扁平字段，
 * 但漏了 `parts`。症状是重试后旧推理、旧工具卡仍在（因为有序渲染读 parts），
 * 而扁平字段已空——两套表示立刻不一致。
 * ────────────────────────────────────────────────────────────────────────── */

describe("L2 retry 清空有序序列", () => {
  test("retry 后不残留上一轮的 reasoning / tool 分片", async () => {
    let round = 0;
    const { messages, send, retry } = useChat({
      request: () => {
        round += 1;
        return (
          round === 1
            ? fromChunks([
                { type: "reasoning", content: "旧推理" },
                { type: "tool_call", id: "t1", name: "oldTool" },
                { type: "text", content: "旧正文" },
              ])
            : fromChunks([{ type: "text", content: "新正文" }])
        ) as never;
      },
    });

    await send("q");
    await settleFrame();
    const first = messages.value[messages.value.length - 1]!;
    expect(first.parts?.map((p) => p.type)).toEqual(["reasoning", "tool", "text"]);

    retry(first.id);
    await wait(60);
    await nextTick();

    const after = messages.value[messages.value.length - 1]!;
    // 只剩新正文，旧 reasoning / tool 分片必须消失
    expect(after.parts?.map((p) => p.type)).toEqual(["text"]);
    expect(getMessageReasoningText(after.parts)).toBe("");
    expect(getMessageToolCalls(after.parts)).toHaveLength(0);
    expect(after.toolCalls ?? []).toHaveLength(0);
    expect(getMessageText(after.content)).toBe("新正文");
  });
});

/* ──────────────────────────────────────────────────────────────────────────
 * hasOrderedParts 判定
 * ────────────────────────────────────────────────────────────────────────── */

describe("hasOrderedParts", () => {
  test("无 parts 时为 false", () => {
    expect(hasOrderedParts({ id: "a", role: "assistant", content: "x" })).toBe(false);
    expect(hasOrderedParts(undefined)).toBe(false);
  });

  test("只有 text / image / file 时为 false（仍走固定顺序）", () => {
    expect(
      hasOrderedParts({
        id: "a",
        role: "assistant",
        content: "x",
        parts: [
          { type: "text", text: "x" },
          { type: "image", url: "/a.png" },
        ],
      }),
    ).toBe(false);
  });

  test("含 reasoning / tool / source 任一即为 true", () => {
    const base = { id: "a", role: "assistant" as const, content: "x" };
    expect(hasOrderedParts({ ...base, parts: [{ type: "reasoning", text: "t" }] })).toBe(true);
    expect(hasOrderedParts({ ...base, parts: [{ type: "tool", call: { name: "f" } }] })).toBe(true);
    expect(hasOrderedParts({ ...base, parts: [{ type: "source", source: { title: "A" } }] })).toBe(
      true,
    );
  });
});
