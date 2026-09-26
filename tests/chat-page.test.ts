/**
 * YdChatPage 组件测试 — 覆盖 send 载荷（真实 File[]）、流式占位逻辑与头部操作
 */
import { describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdChatPage from "../src/components/base/chat-page/chat-page.vue";

function makeFile(name: string): File {
  return new File(["data"], name, { type: "text/plain" });
}

const stubs = {
  YdButton: { template: "<button @click='$emit(\"click\")'><slot /></button>" },
  YdIcon: true,
  YdMarkdown: {
    props: ["modelValue"],
    template: "<div class='yd-markdown-stub'>{{ modelValue }}</div>",
  },
  YdModelSelector: { template: "<div class='yd-model-selector' />" },
  YdConversation: {
    template: "<div class='yd-conversation-stub'><slot /></div>",
    methods: { followIfAtBottom: () => {}, scrollToBottom: () => {} },
  },
  YdPromptInput: {
    template:
      "<div class='yd-prompt-input-stub'><slot /><div class='yd-composer-toolbar'><slot name='toolbar' /></div></div>",
  },
  YdReasoning: true,
  YdStreamingMarkdown: {
    props: ["content", "streaming"],
    template: "<div class='yd-streaming-stub'>{{ content }}</div>",
  },
  YdFeedbackButtons: true,
  YdMessageActions: true,
  YdAiLoader: true,
};

function mountPage(props: Record<string, unknown> = {}) {
  return mount(YdChatPage, {
    props,
    global: { stubs },
  });
}

describe("YdChatPage — header actions", () => {
  test("logout button emits logout", async () => {
    const wrapper = mountPage();
    const btns = wrapper.findAll(".yd-chat-page__user-btn");
    await btns[1]!.trigger("click");
    expect(wrapper.emitted("logout")).toBeTruthy();
  });

  test("settings button emits settings", async () => {
    const wrapper = mountPage();
    const btns = wrapper.findAll(".yd-chat-page__user-btn");
    await btns[0]!.trigger("click");
    expect(wrapper.emitted("settings")).toBeTruthy();
  });

  test("sidebar toggle button emits toggle-sidebar", async () => {
    const wrapper = mountPage();
    await wrapper.find(".yd-chat-page__menu-btn").trigger("click");
    expect(wrapper.emitted("toggle-sidebar")).toBeTruthy();
  });
});

describe("YdChatPage — send payload", () => {
  test("prompt input submit emits send with message and files", async () => {
    const wrapper = mountPage();
    const input = wrapper.findComponent(".yd-prompt-input-stub");
    const files = [makeFile("a.txt")];
    input.vm.$emit("submit", "hello", files);
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("send")![0]).toEqual(["hello", files]);
  });

  test("send is blocked while streaming", async () => {
    const wrapper = mountPage({ streaming: true });
    const input = wrapper.findComponent(".yd-prompt-input-stub");
    input.vm.$emit("submit", "hello", []);
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("send")).toBeFalsy();
  });

  test("send is blocked when disabled", async () => {
    const wrapper = mountPage({ disabled: true });
    const input = wrapper.findComponent(".yd-prompt-input-stub");
    input.vm.$emit("submit", "hello", []);
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("send")).toBeFalsy();
  });
});

describe("YdChatPage — streaming placeholder", () => {
  test("streaming assistant message is replaced in place with streaming content", () => {
    const wrapper = mountPage({
      messages: [{ id: "m1", role: "assistant", content: "partial" }],
      streaming: true,
      streamingContent: "partial more",
    });
    const conversation = wrapper.find(".yd-conversation-stub");
    expect(conversation.text()).toContain("partial more");
  });

  test("streaming with no last assistant appends placeholder message", () => {
    const wrapper = mountPage({
      messages: [{ id: "u1", role: "user", content: "ask" }],
      streaming: true,
      streamingContent: "answer",
    });
    const conversation = wrapper.find(".yd-conversation-stub");
    expect(conversation.text()).toContain("answer");
  });

  test("no placeholder when not streaming", () => {
    const wrapper = mountPage({
      messages: [{ id: "u1", role: "user", content: "ask" }],
      streaming: false,
      streamingContent: "answer",
    });
    const conversation = wrapper.find(".yd-conversation-stub");
    expect(conversation.text()).not.toContain("answer");
  });

  test("welcome screen shown when no messages", () => {
    const wrapper = mountPage({});
    expect(wrapper.find(".yd-chat-welcome").exists()).toBe(true);
  });

  test("welcome suggestion buttons emit send with suggestion text", async () => {
    const wrapper = mountPage({});
    const buttons = wrapper.findAll(".yd-chat-welcome__suggestions button");
    expect(buttons.length).toBe(3);
    await buttons[1]!.trigger("click");
    expect(wrapper.emitted("send")![0]).toEqual(["解释量子计算", []]);
  });

  test("third suggestion emits send with suggestion text", async () => {
    const wrapper = mountPage({});
    const buttons = wrapper.findAll(".yd-chat-welcome__suggestions button");
    await buttons[2]!.trigger("click");
    expect(wrapper.emitted("send")![0]).toEqual(["写一段代码", []]);
  });

  test("suggestion click clears pending input state", async () => {
    const wrapper = mountPage({});
    await wrapper.find(".yd-chat-welcome__suggestions button").trigger("click");
    await wrapper.vm.$nextTick();
    expect(wrapper.findComponent(".yd-prompt-input-stub").attributes("modelvalue")).toBe("");
  });
});

describe("YdChatPage — v-model wiring", () => {
  test("update:model-value from prompt input syncs inputValue", async () => {
    const wrapper = mountPage({});
    const input = wrapper.findComponent(".yd-prompt-input-stub");
    input.vm.$emit("update:model-value", "typed");
    await wrapper.vm.$nextTick();
    expect(input.attributes("modelvalue")).toBe("typed");
  });

  test("update:files from prompt input syncs attachedFiles", async () => {
    const wrapper = mountPage({});
    const input = wrapper.findComponent(".yd-prompt-input-stub");
    expect(input.attributes("files")).toBe("");
    input.vm.$emit("update:files", [makeFile("b.txt")]);
    await wrapper.vm.$nextTick();
    expect(input.attributes("files")).toContain("Blob");
  });
});

describe("YdChatPage — scroll & watch", () => {
  test("scrollToBottom exposed and forwards to conversation", async () => {
    const wrapper = mountPage({
      messages: [{ id: "u1", role: "user", content: "ask" }],
    });
    const conv = wrapper.findComponent(".yd-conversation-stub");
    const spy = vi.spyOn(conv.vm as never, "scrollToBottom");
    (wrapper.vm as { scrollToBottom: () => void }).scrollToBottom();
    expect(spy).toHaveBeenCalled();
  });

  test("message list change triggers followIfAtBottom", async () => {
    const wrapper = mountPage({
      messages: [{ id: "u1", role: "user", content: "ask" }],
    });
    const conv = wrapper.findComponent(".yd-conversation-stub");
    const spy = vi.spyOn(conv.vm as never, "followIfAtBottom");
    await wrapper.setProps({ messages: [{ id: "u2", role: "user", content: "more" }] });
    await new Promise((r) => setTimeout(r));
    expect(spy).toHaveBeenCalled();
  });

  test("streamingContent change triggers followIfAtBottom", async () => {
    const wrapper = mountPage({
      streaming: true,
      streamingContent: "partial",
    });
    const conv = wrapper.findComponent(".yd-conversation-stub");
    const spy = vi.spyOn(conv.vm as never, "followIfAtBottom");
    await wrapper.setProps({ streamingContent: "partial more" });
    await new Promise((r) => setTimeout(r));
    expect(spy).toHaveBeenCalled();
  });
});

describe("YdChatPage — streaming indicator & reasoning", () => {
  test("streaming with no content shows loading indicator", () => {
    const wrapper = mountPage({ streaming: true });
    expect(wrapper.find(".yd-chat-page__loading").exists()).toBe(true);
  });

  test("streaming with content hides loading indicator", () => {
    const wrapper = mountPage({ streaming: true, streamingContent: "answer" });
    expect(wrapper.find(".yd-chat-page__loading").exists()).toBe(false);
  });

  test("reasoning shown when message has reasoning", () => {
    const wrapper = mountPage({
      messages: [{ id: "m1", role: "assistant", content: "a", reasoning: "think" }],
    });
    expect(wrapper.find("yd-reasoning-stub").exists()).toBe(true);
  });

  test("reasoning hidden when showReasoning is false", () => {
    const wrapper = mountPage({
      showReasoning: false,
      messages: [{ id: "m1", role: "assistant", content: "a", reasoning: "think" }],
    });
    expect(wrapper.find("yd-reasoning-stub").exists()).toBe(false);
  });

  test("streaming reasoning flows into reasoning stub as streaming", () => {
    const wrapper = mountPage({
      messages: [{ id: "m1", role: "assistant", content: "a" }],
      streaming: true,
      streamingContent: "answer",
      streamingReason: "thinking...",
    });
    const reasoning = wrapper.find("yd-reasoning-stub");
    expect(reasoning.exists()).toBe(true);
    expect(reasoning.attributes("streaming")).toBe("true");
  });

  // R1.5 回归：流式期间仅末条（被就地改写为 'streaming' 占位的）消息进入流式态，
  // 历史含 reasoning 的消息不得进入流式态
  test("history reasoning stays static while streaming", () => {
    const wrapper = mountPage({
      messages: [
        { id: "h1", role: "assistant", content: "old", reasoning: "old think" },
        { id: "h2", role: "user", content: "q" },
        { id: "h3", role: "assistant", content: "prev", reasoning: "prev think" },
      ],
      streaming: true,
      streamingContent: "new answer",
      streamingReason: "new think",
    });
    const reasonings = wrapper.findAll("yd-reasoning-stub");
    expect(reasonings).toHaveLength(2);
    const streamingFlags = reasonings.map((r) => r.attributes("streaming") === "true");
    expect(streamingFlags).toEqual([false, true]);
  });
});

describe("YdChatPage — message actions & input area", () => {
  test("regenerate button emits regenerate with message id", async () => {
    const wrapper = mountPage({
      messages: [{ id: "m1", role: "assistant", content: "a" }],
    });
    const actions = wrapper.findComponent("yd-message-actions-stub");
    actions.vm.$emit("regenerate");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("regenerate")![0]).toEqual(["m1"]);
  });

  test("stop event from prompt input emits stop", async () => {
    const wrapper = mountPage();
    const input = wrapper.findComponent(".yd-prompt-input-stub");
    input.vm.$emit("stop");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("stop")).toBeTruthy();
  });

  test("custom placeholder is forwarded to prompt input", () => {
    const wrapper = mountPage({ placeholder: "type here" });
    const input = wrapper.findComponent(".yd-prompt-input-stub");
    expect(input.attributes("placeholder")).toBe("type here");
  });

  test("default placeholder falls back to locale", () => {
    const wrapper = mountPage();
    const input = wrapper.findComponent(".yd-prompt-input-stub");
    expect(input.attributes("placeholder")).toBe("chatPage.inputPlaceholder");
  });
});

describe("YdChatPage — header & sidebar props", () => {
  test("title prop renders into heading", () => {
    const wrapper = mountPage({ title: "My Chat" });
    expect(wrapper.find(".yd-chat-page__title").text()).toBe("My Chat");
  });

  test("size prop maps to modifier class", () => {
    const wrapper = mountPage({ size: "large" });
    expect(wrapper.classes()).toContain("yd-chat-page--large");
  });

  test("model selector hidden when showModelSelector is false", () => {
    const wrapper = mountPage({ showModelSelector: false });
    expect(wrapper.find(".yd-chat-page__model-selector").exists()).toBe(false);
  });

  test("model selection emits select-model", async () => {
    const wrapper = mountPage({ model: "gpt-4o", models: ["gpt-4o", "gpt-5"] });
    const sel = wrapper.findComponent(".yd-model-selector");
    sel.vm.$emit("update:model-value", "gpt-5");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("select-model")![0]).toEqual(["gpt-5"]);
  });

  test("string sidebarWidth is applied as-is", () => {
    const wrapper = mountPage({ sidebarWidth: "50%" });
    expect(wrapper.find(".yd-chat-page__sidebar").attributes("style")).toBe("width: 50%;");
  });

  test("active conversation row gets active class and aria-current", () => {
    const wrapper = mountPage({
      conversations: [
        { id: "c1", title: "one" },
        { id: "c2", title: "two" },
      ],
      currentConversationId: "c2",
    });
    // R10 后会话列表由 YdConversationSidebar 渲染，双选择器兼容迁移
    const rows = wrapper.findAll(".yd-chat-page__conversation-row, .yd-conversation-sidebar__row");
    expect(rows[0]!.classes()).not.toContain("active");
    expect(rows[1]!.classes()).toEqual(expect.arrayContaining([expect.stringContaining("active")]));
    expect(rows[1]!.find("button").attributes("aria-current")).toBe("page");
  });
});

describe("YdChatPage — conversation list", () => {
  test("conversation click emits select-conversation", async () => {
    const wrapper = mountPage({
      conversations: [{ id: "c1", title: "chat one" }],
    });
    await wrapper
      .find(".yd-chat-page__conversation-item, .yd-conversation-sidebar__item")
      .trigger("click");
    expect(wrapper.emitted("select-conversation")![0]).toEqual(["c1"]);
  });

  test("delete button emits delete-conversation", async () => {
    const wrapper = mountPage({
      conversations: [{ id: "c1", title: "chat one" }],
    });
    await wrapper
      .find(".yd-chat-page__conv-delete, .yd-conversation-sidebar__delete")
      .trigger("click");
    expect(wrapper.emitted("delete-conversation")![0]).toEqual(["c1"]);
  });

  test("new chat button emits new-conversation", async () => {
    const wrapper = mountPage();
    await wrapper
      .find(".yd-chat-page__sidebar-header button, .yd-conversation-sidebar__header button")
      .trigger("click");
    expect(wrapper.emitted("new-conversation")).toBeTruthy();
  });

  test("sidebar hidden when showSidebar is false", () => {
    const wrapper = mountPage({ showSidebar: false });
    expect(wrapper.find(".yd-chat-page__sidebar").exists()).toBe(false);
  });
});

describe("YdChatPage — message multi-select & export", () => {
  const msgs = [
    { id: "u1", role: "user", content: "hello" },
    { id: "a1", role: "assistant", content: "hi there" },
  ];

  test("select mode button hidden when no messages", () => {
    const wrapper = mountPage({});
    expect(wrapper.find(".yd-chat-page__header-btn").exists()).toBe(false);
  });

  test("entering select mode reveals select bar and per-message checkboxes", async () => {
    const wrapper = mountPage({ messages: msgs });
    await wrapper.find(".yd-chat-page__header-btn").trigger("click");
    expect(wrapper.find(".yd-chat-page__select-bar").exists()).toBe(true);
    expect(wrapper.findAll(".yd-chat-page__select-box")).toHaveLength(2);
  });

  test("toggling a message checkbox selects the id", async () => {
    const wrapper = mountPage({ messages: msgs });
    await wrapper.find(".yd-chat-page__header-btn").trigger("click");
    await wrapper.findAll(".yd-chat-page__select-box input")[0]!.trigger("change");
    expect(wrapper.find(".yd-chat-page__select-count").text()).toContain("1");
  });

  test("select all toggles every message", async () => {
    const wrapper = mountPage({ messages: msgs });
    await wrapper.find(".yd-chat-page__header-btn").trigger("click");
    await wrapper.find(".yd-chat-page__select-all input").trigger("change");
    expect(wrapper.find(".yd-chat-page__select-count").text()).toContain("2");
    // toggling off again clears selection
    await wrapper.find(".yd-chat-page__select-all input").trigger("change");
    expect(wrapper.find(".yd-chat-page__select-count").text()).toContain("0");
  });

  test("export markdown emits export-messages payload", async () => {
    const wrapper = mountPage({ messages: msgs });
    await wrapper.find(".yd-chat-page__header-btn").trigger("click");
    await wrapper.findAll(".yd-chat-page__select-box input")[0]!.trigger("change");
    const actions = wrapper.findAll(".yd-chat-page__select-actions button");
    await actions[0]!.trigger("click");
    const evt = wrapper.emitted("export-messages")!;
    expect(evt[0]![0]).toBe("markdown");
    expect(evt[0]![1]).toBe("## User\n\nhello");
  });

  test("export json emits export-messages payload", async () => {
    const wrapper = mountPage({ messages: msgs });
    await wrapper.find(".yd-chat-page__header-btn").trigger("click");
    await wrapper.findAll(".yd-chat-page__select-box input")[0]!.trigger("change");
    const actions = wrapper.findAll(".yd-chat-page__select-actions button");
    await actions[1]!.trigger("click");
    const evt = wrapper.emitted("export-messages")!;
    expect(evt[0]![0]).toBe("json");
    expect(JSON.parse(evt[0]![1] as string)).toEqual([{ role: "user", content: "hello" }]);
  });

  test("delete selected emits delete-messages with ids", async () => {
    const wrapper = mountPage({ messages: msgs });
    await wrapper.find(".yd-chat-page__header-btn").trigger("click");
    await wrapper.findAll(".yd-chat-page__select-box input")[0]!.trigger("change");
    await wrapper.findAll(".yd-chat-page__select-box input")[1]!.trigger("change");
    const actions = wrapper.findAll(".yd-chat-page__select-actions button");
    await actions[2]!.trigger("click");
    expect(wrapper.emitted("delete-messages")![0]).toEqual([["u1", "a1"]]);
  });

  test("exiting select mode clears selection", async () => {
    const wrapper = mountPage({ messages: msgs });
    await wrapper.find(".yd-chat-page__header-btn").trigger("click");
    await wrapper.findAll(".yd-chat-page__select-box input")[0]!.trigger("change");
    await wrapper.find(".yd-chat-page__header-btn").trigger("click");
    expect(wrapper.find(".yd-chat-page__select-bar").exists()).toBe(false);
  });
});

describe("YdChatPage — AiChatMessage 契约统一（R4a）", () => {
  const extendedMessages = [
    { id: "s1", role: "system", content: "sys-prompt", createdAt: 1 },
    {
      id: "u1",
      role: "user",
      content: "hi",
      files: [{ name: "a.txt", size: 3, type: "text/plain" }],
    },
    {
      id: "a1",
      role: "assistant",
      content: "answer",
      toolCalls: [{ name: "search", status: "success" }],
      usage: { total: 42 },
    },
  ];

  test("接收 AiChatMessage 超集字段（system 角色/toolCalls/usage/files）不报错并渲染", () => {
    const wrapper = mountPage({ messages: extendedMessages });
    expect(wrapper.text()).toContain("sys-prompt");
    expect(wrapper.text()).toContain("hi");
    expect(wrapper.text()).toContain("answer");
  });

  test("#message 插槽透传完整消息对象，扩展字段不丢失", () => {
    const wrapper = mount(YdChatPage, {
      props: { messages: extendedMessages },
      global: { stubs },
      slots: {
        message: `<template #message="{ message }">
          <div class='slot-item'>{{ message.id }}|{{ (message.files && message.files[0].name) || (message.usage && message.usage.total) || '-' }}</div>
        </template>`,
      },
    });
    const items = wrapper.findAll(".slot-item");
    expect(items).toHaveLength(3);
    expect(items[1]!.text()).toBe("u1|a.txt");
    expect(items[2]!.text()).toBe("a1|42");
  });

  test("导出 JSON 契约保持收窄为 role/content（R4a 不改导出行为）", async () => {
    const wrapper = mountPage({ messages: extendedMessages });
    await wrapper.find(".yd-chat-page__header-btn").trigger("click");
    await wrapper.findAll(".yd-chat-page__select-box input")[0]!.trigger("change");
    const actions = wrapper.findAll(".yd-chat-page__select-actions button");
    await actions[1]!.trigger("click");
    const evt = wrapper.emitted("export-messages")!;
    const payload = JSON.parse(evt[0]![1] as string);
    expect(payload).toEqual([{ role: "system", content: "sys-prompt" }]);
  });
});

describe("YdChatPage — R9 消息行入场动画", () => {
  const ENTER = "yd-chat-page__message--enter";

  test("首屏消息行带一次性 --enter 标记", () => {
    const wrapper = mountPage({
      messages: [{ id: "m1", role: "assistant", content: "a" }],
    });
    const row = wrapper.find(".yd-chat-page__message");
    expect(row.classes()).toContain(ENTER);
  });

  test("追加消息只给新行 --enter，旧行不重播", async () => {
    const wrapper = mountPage({
      messages: [{ id: "m1", role: "assistant", content: "a" }],
    });
    await wrapper.setProps({
      messages: [
        { id: "m1", role: "assistant", content: "a" },
        { id: "m2", role: "user", content: "b" },
      ],
    });
    const rows = wrapper.findAll(".yd-chat-page__message");
    expect(rows[0]!.classes()).not.toContain(ENTER);
    expect(rows[1]!.classes()).toContain(ENTER);
  });

  test("同 id 重渲染（属性引用变化）不重播入场", async () => {
    const wrapper = mountPage({
      messages: [{ id: "m1", role: "assistant", content: "a" }],
    });
    await wrapper.setProps({
      messages: [{ id: "m1", role: "assistant", content: "a2" }],
    });
    const rows = wrapper.findAll(".yd-chat-page__message");
    expect(rows[0]!.classes()).not.toContain(ENTER);
  });

  /**
   * K2 回归：`--enter` 的标记来源**不能是「读一下就改状态」的 computed**。
   *
   * 历史实现把 `enteredMessageIds.add()` 写在 computed 的 getter 里。computed 被
   * Vue 缓存、只在**自身依赖**失效时重算 —— 于是「同一个实例、同一批 id、只是重算一次」
   * 就会返回空集。SSR 算过一次之后，客户端 hydration 再算拿到的是空集 →
   * 类名不一致 → `Hydration class mismatch on .yd-chat-page__message`。
   *
   * ⚠️ 触发条件必须让**消息数组本身换引用**（`renderMessages` 是那个 computed 的
   * 依赖）：改 `title` 之类的无关 prop 只会重跑 render、不会让 computed 失效，
   * 那时脏实现也会「看起来正常」。全量替换同 id 的新数组才真正踩到这条路。
   */
  test("K2 回归：同 id 新数组触发重算后 --enter 必须仍在（防 computed 求值副作用）", async () => {
    const wrapper = mountPage({
      messages: [
        { id: "m1", role: "assistant", content: "a" },
        { id: "m2", role: "user", content: "b" },
      ],
    });

    const before = wrapper
      .findAll(".yd-chat-page__message")
      .map((row) => row.classes().includes(ENTER));
    expect(before).toEqual([true, true]);

    // 换上「同 id、新引用」的数组 → 让 renderMessages 变化，从而重算标记
    await wrapper.setProps({
      messages: [
        { id: "m1", role: "assistant", content: "a" },
        { id: "m2", role: "user", content: "b" },
      ],
    });

    const after = wrapper
      .findAll(".yd-chat-page__message")
      .map((row) => row.classes().includes(ENTER));
    expect(after).toEqual(before);
  });
});
