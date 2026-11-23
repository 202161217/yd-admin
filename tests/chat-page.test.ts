/**
 * YdChatPage 组件测试 — 覆盖 send 载荷（真实 File[]）、流式占位逻辑与头部操作
 */
import { describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { createSSRApp, nextTick } from "vue";
import { renderToString } from "vue/server-renderer";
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
    // 建议区现由 YdPrompts 渲染（chat-welcome 内部消费），选择器随实现更新
    const buttons = wrapper.findAll(".yd-prompts button, .yd-prompts-stub button");
    expect(buttons.length).toBe(3);
    await buttons[1]!.trigger("click");
    expect(wrapper.emitted("send")![0]).toEqual(["解释量子计算", []]);
  });

  test("third suggestion emits send with suggestion text", async () => {
    const wrapper = mountPage({});
    const buttons = wrapper.findAll(".yd-prompts button, .yd-prompts-stub button");
    await buttons[2]!.trigger("click");
    expect(wrapper.emitted("send")![0]).toEqual(["写一段代码", []]);
  });

  test("suggestion click clears pending input state", async () => {
    const wrapper = mountPage({});
    await wrapper.find(".yd-prompts button, .yd-prompts-stub button").trigger("click");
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

  // ⚠️ 本用例曾在断言 **key 原文** `"chatPage.inputPlaceholder"` —— 那是在**记录缺陷**：
  //    该 key 当时并不存在于语言包，`t()` 的兜底是 `return key`，于是界面直接显示 key。
  //    2026-09-29 补齐该 key 后，`t()` 返回真实文案 → 断言必须跟着改成真实翻译，
  //    **不能**把新 key 删掉去迁就旧断言。判据：断言值长成一个 i18n key 的形状时，先问
  //    「这是设计还是缺陷被记录下来」。
  test("default placeholder falls back to locale", () => {
    const wrapper = mountPage();
    const input = wrapper.findComponent(".yd-prompt-input-stub");
    expect(input.attributes("placeholder")).toBe("输入消息...");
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

  /**
   * 数字分支的非有限值（第九十一轮）。
   *
   * `sidebarWidth: NaN` 原先渲染成 `style="width: NaNpx"`。Vue 走的是
   * `setAttribute("style", …)` 而不是 CSSOM 的 `style.width = …`（后者会拒绝非法值），
   * 实测 computed width 变成空串 —— 侧边栏在 `flex: none` 下按内容收缩，
   * 整个 workspace 布局塌陷。**断言必须落在 style 属性的字面内容上**：
   * happy-dom 不做布局，`getComputedStyle().width` 在任何情况下都不足以区分。
   */
  test("number sidebarWidth 为 NaN / Infinity 时回落 280px，不渲染 NaNpx", () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const wrapper = mountPage({ sidebarWidth: bad });
      const style = wrapper.find(".yd-chat-page__sidebar").attributes("style") ?? "";
      expect(style).not.toContain("NaN");
      expect(style).not.toContain("Infinity");
      expect(style).toBe("width: 280px;");
    }
  });

  test("正向对照：合法 number sidebarWidth 原样生效", () => {
    const wrapper = mountPage({ sidebarWidth: 320 });
    expect(wrapper.find(".yd-chat-page__sidebar").attributes("style")).toBe("width: 320px;");
  });

  test("sidebarWidth 为 0 时保留 0px（显式折叠，不当成非法值）", () => {
    const wrapper = mountPage({ sidebarWidth: 0 });
    expect(wrapper.find(".yd-chat-page__sidebar").attributes("style")).toBe("width: 0px;");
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
   * K2 相关：`--enter` 一次性标记在 **SSR 与 hydration 两端必须一致**。
   *
   * ── 背景（含一条重要的否定性结论，别再重复踩） ────────────────────────
   *
   * K2 排查时曾把 chat-page 的 `enteringMessageIds` 从「computed getter 里做副作用」
   * 改成 `ref + watch`，理由是「SSR 首次求值填满集合、hydration 再求值返回空集，
   * 两端类名不一致」。**该推断经实测证伪**：
   *   - SSR 渲染与客户端 hydration 是**两个独立的组件实例**，各自持有独立的
   *     `enteredMessageIds` Set → 不存在「一端填满、另一端读到空集」的共享状态；
   *   - 实测（happy-dom 20.14.5 + `createSSRApp().mount()`）两种实现在
   *     「SSR 行数 / hydrate 后类名 / 同 id 新数组 / 追加新行」四条路径上**返回值逐字相同**。
   *
   * 结论：**这两种实现是可观测等价的**，因此「能区分脏/净实现的单测」在原理上不存在。
   * 本用例不再假装能证伪实现差异，而是**正面钉死真正要保的两条契约**：
   *   1. SSR 首屏两条消息行都带 `--enter`（服务端可渲染，不静默丢标记）；
   *   2. 用同一份 props 真实 hydration 后，客户端首帧的 `--enter` 与 SSR 侧一致
   *      —— 这一条**是有反例的**：任何「客户端首帧按 `typeof window` 分支」或
   *      「首帧读取仅浏览器存在的量」的改动都会让它变红。
   *
   * ⚠️ 用法要点：必须 `createSSRApp(...).mount(container)` 才是 **hydrate**；
   * `createApp(...).mount()` 是**替换内容**、测不到任何 mismatch（两者都实测过）。
   *
   * ⚠️ `YdChatPage` 模板自身另有一个**既有的** `Hydration node mismatch`
   * （服务端文本节点 vs 客户端注释节点，与 `--enter` 无关），因此本用例**不能**
   * 用「无任何 hydration 警告」当断言——那会把无关缺陷也算进来。这里只断言
   * **类名层面**的一致。
   */
  test("K2 回归：SSR 首屏与 hydration 首帧的 --enter 类名一致", async () => {
    const buildMessages = () => [
      { id: "m1", role: "assistant" as const, content: "a" },
      { id: "m2", role: "user" as const, content: "b" },
    ];

    // ---- 1. SSR 侧：两条消息行都应带 --enter ----
    const ssrHtml = await renderToString(createSSRApp(YdChatPage, { messages: buildMessages() }));
    expect((ssrHtml.match(new RegExp(ENTER, "g")) ?? []).length).toBe(2);

    // ---- 2. 真实 hydration：灌入 SSR HTML 后用 createSSRApp 挂载 ----
    const container = document.createElement("div");
    container.innerHTML = ssrHtml;
    document.body.appendChild(container);

    let app: ReturnType<typeof createSSRApp> | undefined;
    try {
      app = createSSRApp(YdChatPage, { messages: buildMessages() });
      app.mount(container);
      await nextTick();

      // ---- 3. 客户端首帧类名必须与 SSR 侧一致 ----
      const enterNow = Array.from(container.querySelectorAll(".yd-chat-page__message")).map((el) =>
        el.classList.contains(ENTER),
      );
      expect(enterNow).toEqual([true, true]);
    } finally {
      app?.unmount();
      document.body.innerHTML = "";
    }
  });

  /**
   * K2 回归（真正有反例的那条）：`--enter` 是**一次性**标记，第二轮必须清空。
   *
   * 这条钉的是「每轮整体替换」语义（`enteringMessageIds.value = fresh`），而不是
   * 「有新增才更新」——后者会让旧行的 `--enter` 永久留在 DOM 上（动画不再重播，
   * 但类名变成常驻，切主题/截图对比时表现为「所有历史行都带入场态」）。
   *
   * 有反例：把 `watch` 里的 `enteringMessageIds.value = fresh` 改成
   * `if (fresh.size > 0) enteringMessageIds.value = fresh` → 本用例立刻变红。
   */
  test("K2 回归：--enter 一次性标记在无新行的下一轮必须清空", async () => {
    const wrapper = mountPage({
      messages: [
        { id: "m1", role: "assistant", content: "a" },
        { id: "m2", role: "user", content: "b" },
      ],
    });
    expect(
      wrapper.findAll(".yd-chat-page__message").map((row) => row.classes().includes(ENTER)),
    ).toEqual([true, true]);

    // 同 id、换新引用：本轮没有任何「新入场」的行 → 两行都该摘掉标记
    await wrapper.setProps({
      messages: [
        { id: "m1", role: "assistant", content: "a" },
        { id: "m2", role: "user", content: "b" },
      ],
    });
    expect(
      wrapper.findAll(".yd-chat-page__message").map((row) => row.classes().includes(ENTER)),
    ).toEqual([false, false]);

    // 再追加一条：只有新行带标记，旧行依旧干净
    await wrapper.setProps({
      messages: [
        { id: "m1", role: "assistant", content: "a" },
        { id: "m2", role: "user", content: "b" },
        { id: "m3", role: "assistant", content: "c" },
      ],
    });
    expect(
      wrapper.findAll(".yd-chat-page__message").map((row) => row.classes().includes(ENTER)),
    ).toEqual([false, false, true]);
  });
});
