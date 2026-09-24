/**
 * YdChatMessage 复合富消息组件测试 — 覆盖推理 / 正文 / 代码块 / 来源 / 工具调用 / 反馈的显隐
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdChatMessage from "../src/components/base/chat-message/chat-message.vue";
import type { ChatMessageProps } from "../src/components/base/chat-message/types";

const stubs = {
  YdReasoning: {
    props: ["content", "streaming", "collapsible", "label"],
    template:
      "<div class='stub-reasoning'>{{ label }}|{{ content }}|{{ streaming }}|{{ collapsible }}</div>",
  },
  YdChatBubble: { template: "<div class='stub-bubble'><slot /></div>" },
  YdStreamingMarkdown: {
    props: ["content", "streaming"],
    template: "<div class='stub-streaming'>{{ content }}</div>",
  },
  YdMarkdown: {
    props: ["modelValue"],
    template: "<div class='stub-markdown'>{{ modelValue }}</div>",
  },
  YdCodeBlock: {
    props: ["code", "language"],
    template: "<div class='stub-code'>{{ language }}:{{ code }}</div>",
  },
  YdInlineCitation: {
    props: ["index", "title"],
    template: "<span class='stub-cite'>{{ index }}:{{ title }}</span>",
  },
  YdSources: { props: ["sources"], template: "<div class='stub-sources' />" },
  YdToolCall: {
    props: ["toolName", "index", "status"],
    template: "<div class='stub-tool'>{{ toolName }}</div>",
  },
  YdFeedbackButtons: { template: "<div class='stub-feedback' />" },
};

function mountMsg(props: Partial<ChatMessageProps> = {}) {
  return mount(YdChatMessage, { props, global: { stubs } });
}

describe("YdChatMessage — reasoning", () => {
  test("renders reasoning when provided", () => {
    const w = mountMsg({ reasoning: "思考", reasoningLabel: "推理" });
    expect(w.find(".stub-reasoning").exists()).toBe(true);
    expect(w.find(".stub-reasoning").text()).toContain("推理");
    expect(w.find(".stub-reasoning").text()).toContain("思考");
  });

  test("hides reasoning when showReasoning is false", () => {
    const w = mountMsg({ reasoning: "思考", showReasoning: false });
    expect(w.find(".stub-reasoning").exists()).toBe(false);
  });

  test("falls back to the i18n default label when label omitted", () => {
    const w = mountMsg({ reasoning: "思考" });
    // useI18nSafe 会解析到实际文案（zh-CN: 推理过程）
    expect(w.find(".stub-reasoning").text()).toContain("推理过程");
  });
});

describe("YdChatMessage — body variants", () => {
  test("renders streaming markdown while streaming", () => {
    const w = mountMsg({ content: "增量", streaming: true });
    expect(w.find(".stub-streaming").exists()).toBe(true);
  });

  test("renders plain markdown when content present and no code", () => {
    const w = mountMsg({ content: "正文" });
    expect(w.find(".stub-markdown").text()).toContain("正文");
    expect(w.find(".stub-code").exists()).toBe(false);
  });

  test("renders code block when code is set", () => {
    const w = mountMsg({ code: "const a = 1", language: "ts" });
    expect(w.find(".stub-code").text()).toContain("ts");
    expect(w.find(".stub-code").text()).toContain("const a = 1");
    expect(w.find(".stub-markdown").exists()).toBe(false);
  });
});

describe("YdChatMessage — sources", () => {
  test("renders citation label and sources when sources provided", () => {
    const w = mountMsg({ sources: [{ title: "文档", url: "https://e.com" }] });
    expect(w.find(".stub-cite").exists()).toBe(true);
    expect(w.find(".stub-sources").exists()).toBe(true);
  });

  test("hides sources when showSources is false", () => {
    const w = mountMsg({ sources: [{ title: "文档" }], showSources: false });
    expect(w.find(".stub-cite").exists()).toBe(false);
    expect(w.find(".stub-sources").exists()).toBe(false);
  });
});

describe("YdChatMessage — tool calls", () => {
  test("renders tool calls when provided", () => {
    const w = mountMsg({ toolCalls: [{ name: "search" }] });
    expect(w.find(".stub-tool").exists()).toBe(true);
    expect(w.find(".stub-tool").text()).toContain("search");
  });

  test("hides tool calls when showToolCalls is false", () => {
    const w = mountMsg({ toolCalls: [{ name: "search" }], showToolCalls: false });
    expect(w.find(".stub-tool").exists()).toBe(false);
  });
});

describe("YdChatMessage — feedback", () => {
  test("renders feedback for assistant role", () => {
    const w = mountMsg({ role: "assistant" });
    expect(w.find(".stub-feedback").exists()).toBe(true);
  });

  test("does not render feedback for user role", () => {
    const w = mountMsg({ role: "user" });
    expect(w.find(".stub-feedback").exists()).toBe(false);
  });

  test("does not render feedback while streaming", () => {
    const w = mountMsg({ role: "assistant", streaming: true });
    expect(w.find(".stub-feedback").exists()).toBe(false);
  });
});
