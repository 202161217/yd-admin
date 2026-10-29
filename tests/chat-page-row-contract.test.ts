/**
 * YdChatPage 消息行容器契约 —— 回归测试（P0）
 *
 * 这一组断言钉住的是「行容器无条件渲染」这一结构不变量。它存在的理由是两个
 * **真实发生过的静默缺陷**：
 *
 * ① `#message` 插槽接管渲染后，四项能力全部失效（历史实现 `<slot v-if>` /
 *    `<div v-else>` 互斥）：
 *      - `virtual.bindItem` 不再被调用 → 高度全按估算值，窗口算错；
 *      - `data-yd-virtual-index` 由 `bindItem` 写入 → ResizeObserver 的 resolver
 *        全部返回 null，动态测量停摆；
 *      - `data-message-id` 缺失 → `messageEl()` 恒 null → 切版本时
 *        `preserveScroll` 空转，视口跳走；
 *      - `is-selected` / `--enter` 缺失 → 多选高亮与入场动画消失。
 *    本文件第 2 组用例在**自定义渲染**下断言这四项仍在，删掉行容器即变红。
 *
 * ② 消息列宽居中的 CSS 选择器 `__messages > __message` **从未命中**（消息行在
 *    `__list` 里，不是 `__messages` 的直接子级），于是加载态居中、消息行铺满整屏。
 *    第 1 组用例断言真实 DOM 层级，改回直系选择器那种写法即变红。
 *
 * 另附 `sources` / `usage` 的渲染契约：`useChat` 会累积这两个字段，文档也承诺
 * 渲染，但 chat-page 曾经一次都没读过 `sources`（静默丢失）。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdChatPage from "../src/components/base/chat-page/chat-page.vue";

const stubs = {
  YdButton: { template: "<button><slot /></button>" },
  YdIcon: { props: ["name"], template: "<i />" },
  YdMarkdown: {
    props: ["modelValue"],
    template: "<div class='yd-markdown-stub' :data-value='modelValue' />",
  },
  YdModelSelector: { template: "<div />" },
  YdConversation: {
    template: "<div class='yd-conversation-stub'><slot /></div>",
    methods: { followIfAtBottom: () => {}, scrollToBottom: () => {}, getIsAtBottom: () => true },
  },
  YdPromptInput: { template: "<div><slot /><slot name='toolbar' /></div>" },
  YdReasoning: true,
  YdStreamingMarkdown: true,
  YdChatWelcome: true,
  YdFeedbackButtons: true,
  YdMessageActions: true,
  YdAiLoader: true,
  YdSources: {
    props: ["sources", "size"],
    template: "<div class='yd-sources-stub' :data-count='sources.length' />",
  },
  YdTokenCounter: {
    props: ["count", "size", "label"],
    template: "<div class='yd-token-stub' :data-count='count' />",
  },
};

const AI_MSG = { id: "a1", role: "assistant", content: "回答" };

function mountPage(props: Record<string, unknown> = {}, slots: Record<string, string> = {}) {
  return mount(YdChatPage, { props, global: { stubs }, slots });
}

describe("消息列宽居中：约束挂在消息行容器上", () => {
  test("消息行在 __list 内，不是 __messages 的直接子级", () => {
    const w = mountPage({ messages: [AI_MSG] });
    // 层级事实：居中规则必须挂 __list，挂 __message 永远不命中
    expect(w.find(".yd-chat-page__messages > .yd-chat-page__list").exists()).toBe(true);
    expect(w.find(".yd-chat-page__messages > .yd-chat-page__message").exists()).toBe(false);
    expect(w.find(".yd-chat-page__list > .yd-chat-page__message").exists()).toBe(true);
  });

  test("加载态同样在 __messages 直系，受同一条居中规则约束", () => {
    // 末条 assistant 正文为空 → 「思考中」指示器显示
    const w = mountPage({
      messages: [{ id: "a1", role: "assistant", content: "" }],
      streaming: true,
    });
    expect(w.find(".yd-chat-page__messages > .yd-chat-page__loading").exists()).toBe(true);
  });
});

describe("「思考中」加载指示器的判据：流式中且末条无可见正文", () => {
  test("流式中、末条 assistant 正文为空 → 显示", () => {
    const w = mountPage({
      messages: [{ id: "a1", role: "assistant", content: "" }],
      streaming: true,
    });
    expect(w.find(".yd-chat-page__loading").exists()).toBe(true);
  });

  test("流式中、末条 assistant 已有正文 → 不显示（useChat 场景：内容直接写进消息）", () => {
    const w = mountPage({
      messages: [{ id: "a1", role: "assistant", content: "已到达的正文" }],
      streaming: true,
    });
    expect(w.find(".yd-chat-page__loading").exists()).toBe(false);
  });

  test("流式中、正文为空但已有推理 → 不显示（推理条已在表达「正在思考」）", () => {
    const w = mountPage({
      messages: [{ id: "a1", role: "assistant", content: "", reasoning: "思考中…" }],
      streaming: true,
    });
    expect(w.find(".yd-chat-page__loading").exists()).toBe(false);
  });

  test("流式中、只有 user 消息（尚无 assistant 占位）→ 显示", () => {
    const w = mountPage({
      messages: [{ id: "u1", role: "user", content: "问" }],
      streaming: true,
    });
    expect(w.find(".yd-chat-page__loading").exists()).toBe(true);
  });

  test("非流式 → 永不显示", () => {
    const w = mountPage({ messages: [{ id: "a1", role: "assistant", content: "" }] });
    expect(w.find(".yd-chat-page__loading").exists()).toBe(false);
  });
});

describe("行容器无条件渲染：自定义渲染下仍保留四项能力", () => {
  test("#message 接管时 data-message-id 仍写入（滚动锚定依赖它）", () => {
    const w = mountPage(
      { messages: [{ id: "u1", role: "user", content: "问" }, AI_MSG] },
      {
        message: `<template #message="{ message }"><div class="slot-row">{{ message.id }}</div></template>`,
      },
    );
    expect(w.findAll(".slot-row")).toHaveLength(2);
    expect(w.find("[data-message-id='u1']").exists()).toBe(true);
    expect(w.find("[data-message-id='a1']").exists()).toBe(true);
  });

  test("#message 接管时虚拟滚动索引仍写入（ResizeObserver 动态测量依赖它）", () => {
    const messages = [1, 2, 3].map((i) => ({ id: `m${i}`, role: "assistant", content: "x" }));
    const w = mountPage(
      { messages, virtualThreshold: 2 },
      {
        message: `<template #message="{ message }"><div class="slot-row">{{ message.id }}</div></template>`,
      },
    );
    // 三条消息全部在窗口内，且每条都被 bindItem 打上测量索引
    expect(w.findAll(".slot-row")).toHaveLength(3);
    expect(w.findAll("[data-yd-virtual-index]")).toHaveLength(3);
  });

  test("#message 接管时选中态与入场标记仍挂在行容器上", async () => {
    const w = mountPage(
      { messages: [AI_MSG] },
      {
        message: `<template #message="{ message, selected, selectable }">
        <div class="slot-row" :data-selected="selected" :data-selectable="selectable" />
      </template>`,
      },
    );
    // 入场标记：新消息首帧即带 --enter
    expect(w.find(".yd-chat-page__message--enter").exists()).toBe(true);
    // 多选模式下插槽能读到 selectable / selected（供自绘选中 UI）
    await w.find(".yd-chat-page__header-btn").trigger("click");
    const row = w.find(".slot-row");
    expect(row.attributes("data-selectable")).toBe("true");
    expect(row.attributes("data-selected")).toBe("false");
  });

  test("自定义渲染不渲染自有气泡（插槽完全接管行内内容）", () => {
    const w = mountPage(
      { messages: [AI_MSG] },
      {
        message: `<template #message="{ message }"><div class="slot-row">{{ message.content }}</div></template>`,
      },
    );
    expect(w.find(".yd-chat-bubble").exists()).toBe(false);
    expect(w.find(".yd-markdown-stub").exists()).toBe(false);
  });
});

describe("sources / usage 渲染契约", () => {
  test("消息带 sources 时渲染 YdSources（此前完全缺失）", () => {
    const w = mountPage({
      messages: [
        {
          id: "a1",
          role: "assistant",
          content: "带来源的回答",
          sources: [{ title: "文档 A" }, { title: "文档 B" }],
        },
      ],
    });
    const stub = w.find(".yd-sources-stub");
    expect(stub.exists()).toBe(true);
    expect(stub.attributes("data-count")).toBe("2");
  });

  test("无 sources 时不渲染 YdSources（不出现空壳）", () => {
    const w = mountPage({ messages: [AI_MSG] });
    expect(w.find(".yd-sources-stub").exists()).toBe(false);
  });

  test("usage 默认不渲染（逐条挂计数会淹没正文）", () => {
    const w = mountPage({
      messages: [{ id: "a1", role: "assistant", content: "x", usage: { total: 42 } }],
    });
    expect(w.find(".yd-token-stub").exists()).toBe(false);
  });

  test("showUsage 开启后按 usage.total 渲染 YdTokenCounter", () => {
    const w = mountPage({
      messages: [{ id: "a1", role: "assistant", content: "x", usage: { total: 42 } }],
      showUsage: true,
    });
    const stub = w.find(".yd-token-stub");
    expect(stub.exists()).toBe(true);
    expect(stub.attributes("data-count")).toBe("42");
  });

  test("showUsage 开启但消息无 usage 时不渲染（避免 0 token 噪声）", () => {
    const w = mountPage({ messages: [AI_MSG], showUsage: true });
    expect(w.find(".yd-token-stub").exists()).toBe(false);
  });
});
