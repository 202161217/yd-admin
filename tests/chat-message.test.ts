/**
 * YdChatMessage 富消息组件测试。
 *
 * 契约（P1 起）：数据**只从 `message: AiChatMessage` 来**，其余 prop 全是展示开关。
 * 因此这里的每个用例都构造一条真实的 `AiChatMessage`，而不是散装字段 ——
 * 这样字段级缺失（例如曾经的 `sources` 完全不渲染）才可能被测试发现。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdChatMessage from "../src/components/base/chat-message/chat-message.vue";
import type { AiChatMessage } from "../src/types/ai-message";
import type { ChatMessageProps } from "../src/components/base/chat-message/types";

const stubs = {
  YdReasoning: {
    props: ["content", "streaming", "collapsible", "label"],
    template:
      "<div class='stub-reasoning'>{{ label }}|{{ content }}|{{ streaming }}|{{ collapsible }}</div>",
  },
  YdChatBubble: {
    props: [
      "role",
      "variant",
      "size",
      "showAvatar",
      "showName",
      "showTimestamp",
      "avatarSize",
      "timestamp",
    ],
    template: "<div class='stub-bubble'><slot /><slot name='actions' /></div>",
  },
  YdStreamingMarkdown: {
    props: ["content", "streaming", "live"],
    template: "<div class='stub-streaming'>{{ content }}</div>",
  },
  YdMarkdown: {
    props: ["modelValue"],
    template: "<div class='stub-markdown'>{{ modelValue }}</div>",
  },
  YdSources: {
    props: ["sources", "label", "size"],
    template: "<div class='stub-sources' :data-count='sources.length' />",
  },
  YdToolCall: {
    props: [
      "toolName",
      "index",
      "status",
      "subtitle",
      "input",
      "output",
      "error",
      "defaultExpanded",
    ],
    emits: ["approve", "reject"],
    template:
      "<div class='stub-tool' :data-expanded='defaultExpanded' :data-status='status' :data-input='JSON.stringify(input)'>{{ toolName }}<button class='tool-approve' @click=\"$emit('approve')\">ok</button><button class='tool-reject' @click=\"$emit('reject')\">no</button></div>",
  },
  YdTokenCounter: {
    props: ["count", "size", "label"],
    template: "<div class='stub-token' :data-count='count' />",
  },
  YdAttachmentPreview: {
    props: ["name", "url", "fileSize", "type", "size", "removable", "variant"],
    template: "<div class='stub-attachment'>{{ name }}</div>",
  },
  YdFeedbackButtons: {
    props: ["content", "size", "showRegenerate"],
    emits: ["like", "dislike", "copy", "regenerate"],
    template:
      "<div class='stub-feedback'><button class='fb-like' @click=\"$emit('like', true)\">like</button><button class='fb-regen' @click=\"$emit('regenerate')\">regen</button></div>",
  },
  YdButton: { template: "<button class='stub-button' @click='$emit(\"click\")'><slot /></button>" },
  YdIcon: { props: ["name"], template: "<i />" },
};

/** 构造一条消息；`id` / `role` / `content` 有默认值，其余按需覆盖 */
function msg(patch: Partial<AiChatMessage> = {}): AiChatMessage {
  return { id: "m1", role: "assistant", content: "正文", ...patch };
}

function mountMsg(props: Partial<ChatMessageProps> = {}, slots: Record<string, string> = {}) {
  return mount(YdChatMessage, {
    props: { message: msg(), ...props },
    global: { stubs },
    slots,
  });
}

describe("YdChatMessage — 数据契约", () => {
  test("只传 message 即可渲染正文（无需任何 flat props）", () => {
    const w = mountMsg({ message: msg({ content: "只有 message" }) });
    expect(w.find(".stub-markdown").text()).toBe("只有 message");
  });

  test("role 取自 message.role 并透传给气泡", () => {
    const w = mountMsg({ message: msg({ role: "user" }) });
    expect(w.findComponent(stubs.YdChatBubble).props("role")).toBe("user");
  });

  test("时间戳取自 message.createdAt（不再有独立 timestamp prop）", () => {
    // 断言气泡收到的 timestamp 值；`showTimestamp` 关闭时 YdChatBubble 内部
    // 仍会拿到该 prop，只是不渲染 —— 这里只验证「数据来源正确」。
    const w = mountMsg({ message: msg({ createdAt: 1700000000000 }) });
    expect(w.findComponent(stubs.YdChatBubble).props("timestamp")).toBe(1700000000000);
  });
});

describe("YdChatMessage — reasoning", () => {
  test("有 reasoning 时渲染，content 完整透传", () => {
    const w = mountMsg({ message: msg({ reasoning: "思考" }), reasoningLabel: "推理" });
    const el = w.find(".stub-reasoning");
    expect(el.exists()).toBe(true);
    expect(el.text()).toContain("推理");
    expect(el.text()).toContain("思考");
  });

  test("showReasoning=false 时不渲染", () => {
    const w = mountMsg({ message: msg({ reasoning: "思考" }), showReasoning: false });
    expect(w.find(".stub-reasoning").exists()).toBe(false);
  });

  test("label 缺省回退到 i18n（zh-CN：推理过程）", () => {
    const w = mountMsg({ message: msg({ reasoning: "思考" }) });
    expect(w.find(".stub-reasoning").text()).toContain("推理过程");
  });

  test("流式态透传给 reasoning", () => {
    const w = mountMsg({ message: msg({ reasoning: "思考" }), streaming: true });
    expect(w.find(".stub-reasoning").text()).toContain("true");
  });
});

describe("YdChatMessage — 正文分支", () => {
  test("流式走 StreamingMarkdown 并带打字光标", () => {
    const w = mountMsg({ message: msg({ content: "增量" }), streaming: true });
    expect(w.find(".stub-streaming").text()).toBe("增量");
    expect(w.find(".yd-chat-message__streaming-cursor").exists()).toBe(true);
  });

  test("非流式走 Markdown，无光标", () => {
    const w = mountMsg({ message: msg({ content: "正文" }) });
    expect(w.find(".stub-markdown").text()).toBe("正文");
    expect(w.find(".yd-chat-message__streaming-cursor").exists()).toBe(false);
  });

  test("message.status === 'streaming' 同样进入流式分支（独立使用时无需 streaming prop）", () => {
    const w = mountMsg({ message: msg({ content: "增量", status: "streaming" }) });
    expect(w.find(".stub-streaming").exists()).toBe(true);
    expect(w.find(".stub-markdown").exists()).toBe(false);
  });

  test("正文为空时不渲染 Markdown（避免空壳）", () => {
    const w = mountMsg({ message: msg({ content: "" }) });
    expect(w.find(".stub-markdown").exists()).toBe(false);
  });
});

describe("YdChatMessage — 多模态分片", () => {
  test("image 分片渲染为图片（正文之上）", () => {
    const w = mountMsg({
      message: msg({
        content: [
          { type: "text", text: "看图" },
          { type: "image", url: "/a.png", alt: "折线图" },
        ],
      }),
    });
    const img = w.find(".yd-chat-message__media-image");
    expect(img.exists()).toBe(true);
    expect(img.attributes("src")).toBe("/a.png");
    expect(img.attributes("alt")).toBe("折线图");
    expect(w.find(".stub-markdown").text()).toBe("看图");
  });

  test("file 分片渲染为附件卡（正文之下）", () => {
    const w = mountMsg({
      message: msg({
        content: [
          { type: "text", text: "见附件" },
          {
            type: "file",
            name: "spec.pdf",
            url: "/spec.pdf",
            size: 1024,
            mimeType: "application/pdf",
          },
        ],
      }),
    });
    const card = w.find(".stub-attachment");
    expect(card.exists()).toBe(true);
    expect(card.text()).toBe("spec.pdf");
  });

  test("图片 alt 缺省回退到 name，再回退到 i18n", () => {
    const withName = mountMsg({
      message: msg({ content: [{ type: "image", url: "/a.png", name: "图表" }] }),
    });
    expect(withName.find(".yd-chat-message__media-image").attributes("alt")).toBe("图表");

    const bare = mountMsg({ message: msg({ content: [{ type: "image", url: "/a.png" }] }) });
    expect(bare.find(".yd-chat-message__media-image").attributes("alt")).toBe("图片附件");
  });
});

describe("YdChatMessage — sources", () => {
  test("有 sources 时渲染 YdSources", () => {
    const w = mountMsg({
      message: msg({ sources: [{ title: "文档 A" }, { title: "文档 B" }] }),
    });
    const el = w.find(".stub-sources");
    expect(el.exists()).toBe(true);
    expect(el.attributes("data-count")).toBe("2");
  });

  test("无 sources 时不渲染", () => {
    const w = mountMsg();
    expect(w.find(".stub-sources").exists()).toBe(false);
  });

  test("showSources=false 时不渲染", () => {
    const w = mountMsg({ message: msg({ sources: [{ title: "A" }] }), showSources: false });
    expect(w.find(".stub-sources").exists()).toBe(false);
  });
});

describe("YdChatMessage — usage", () => {
  test("默认不渲染（逐条挂计数会淹没正文）", () => {
    const w = mountMsg({ message: msg({ usage: { total: 42 } }) });
    expect(w.find(".stub-token").exists()).toBe(false);
  });

  test("showUsage 开启后按 usage.total 渲染", () => {
    const w = mountMsg({ message: msg({ usage: { total: 42 } }), showUsage: true });
    expect(w.find(".stub-token").attributes("data-count")).toBe("42");
  });

  test("showUsage 开启但无 usage 时不渲染", () => {
    const w = mountMsg({ showUsage: true });
    expect(w.find(".stub-token").exists()).toBe(false);
  });
});

describe("YdChatMessage — 工具调用与审批", () => {
  const approvalMsg = (patch: Partial<AiChatMessage> = {}) =>
    msg({
      toolCalls: [{ id: "t1", name: "deleteFiles", status: "approval", arguments: { n: 3 } }],
      interrupt: { toolCallId: "t1", toolName: "deleteFiles" },
      ...patch,
    });

  test("渲染工具调用，arguments 透传为 input（字段名统一到 AiToolCall）", () => {
    const w = mountMsg({ message: approvalMsg() });
    const tool = w.find(".stub-tool");
    expect(tool.exists()).toBe(true);
    expect(tool.attributes("data-input")).toBe('{"n":3}');
  });

  test("挂起时默认展开并显示审批提示条", () => {
    const w = mountMsg({ message: approvalMsg() });
    expect(w.find(".yd-chat-message__approval-hint").exists()).toBe(true);
    expect(w.find(".stub-tool").attributes("data-expanded")).toBe("true");
  });

  test("approvalReason 作为副标题透传", () => {
    const w = mountMsg({
      message: approvalMsg({
        toolCalls: [
          { id: "t1", name: "deleteFiles", status: "approval", approvalReason: "将删除 3 个文件" },
        ],
      }),
    });
    expect(w.findComponent(stubs.YdToolCall).props("subtitle")).toBe("将删除 3 个文件");
  });

  test("点击批准派发 approve(messageId, toolCallId)", async () => {
    const w = mountMsg({ message: approvalMsg() });
    await w.find(".tool-approve").trigger("click");
    expect(w.emitted("approve")![0]).toEqual(["m1", "t1"]);
  });

  test("点击拒绝派发 reject(messageId, toolCallId)", async () => {
    const w = mountMsg({ message: approvalMsg() });
    await w.find(".tool-reject").trigger("click");
    expect(w.emitted("reject")![0]).toEqual(["m1", "t1"]);
  });

  test("无 interrupt 时不显示审批提示条（状态是 approval 但未挂起）", () => {
    const w = mountMsg({
      message: msg({ toolCalls: [{ id: "t1", name: "x", status: "approval" }] }),
    });
    expect(w.find(".yd-chat-message__approval-hint").exists()).toBe(false);
  });

  test("interrupt 指向别的工具时不视为挂起（不派发无效事件）", async () => {
    const w = mountMsg({
      message: msg({
        toolCalls: [{ id: "t1", name: "x", status: "approval" }],
        interrupt: { toolCallId: "other", toolName: "y" },
      }),
    });
    await w.find(".tool-approve").trigger("click");
    expect(w.emitted("approve")).toBeUndefined();
  });

  test("showToolCalls=false 时不渲染工具区", () => {
    const w = mountMsg({ message: approvalMsg(), showToolCalls: false });
    expect(w.find(".stub-tool").exists()).toBe(false);
  });

  test("output 为对象时原样透传，标量 String 化", () => {
    const obj = mountMsg({
      message: msg({ toolCalls: [{ name: "a", status: "success", output: { k: 1 } }] }),
    });
    expect(obj.findComponent(stubs.YdToolCall).props("output")).toEqual({ k: 1 });

    const scalar = mountMsg({
      message: msg({ toolCalls: [{ name: "a", status: "success", output: 42 }] }),
    });
    expect(scalar.findComponent(stubs.YdToolCall).props("output")).toBe("42");
  });
});

describe("YdChatMessage — 消息状态", () => {
  test("status=error 渲染错误条与重试按钮", () => {
    const w = mountMsg({ message: msg({ status: "error", error: "网络超时" }) });
    const el = w.find(".yd-chat-message__error");
    expect(el.exists()).toBe(true);
    expect(el.text()).toContain("网络超时");
    expect(w.find(".yd-chat-message__error-retry").exists()).toBe(true);
  });

  test("error 状态但无 error 文案时回退 i18n", () => {
    const w = mountMsg({ message: msg({ status: "error" }) });
    expect(w.find(".yd-chat-message__error").text()).toContain("生成失败");
  });

  test("点击重试派发 retry(messageId)", async () => {
    const w = mountMsg({ message: msg({ status: "error" }) });
    await w.find(".yd-chat-message__error-retry").trigger("click");
    expect(w.emitted("retry")![0]).toEqual(["m1"]);
  });

  test("status=aborted 渲染已中止标记", () => {
    const w = mountMsg({ message: msg({ status: "aborted" }) });
    expect(w.find(".yd-chat-message__aborted").text()).toContain("已中止");
  });

  test("status 缺省但带 error 时按 error 推导（getMessageStatus 语义）", () => {
    const w = mountMsg({ message: msg({ error: "炸了" }) });
    expect(w.find(".yd-chat-message__error").exists()).toBe(true);
  });

  test("正常状态不渲染任何状态条", () => {
    const w = mountMsg({ message: msg({ status: "complete" }) });
    expect(w.find(".yd-chat-message__error").exists()).toBe(false);
    expect(w.find(".yd-chat-message__aborted").exists()).toBe(false);
  });
});

describe("YdChatMessage — 反馈", () => {
  test("assistant 非流式渲染反馈按钮", () => {
    const w = mountMsg();
    expect(w.find(".stub-feedback").exists()).toBe(true);
  });

  test("user 角色不渲染反馈按钮", () => {
    const w = mountMsg({ message: msg({ role: "user" }) });
    expect(w.find(".stub-feedback").exists()).toBe(false);
  });

  test("流式中不渲染反馈按钮", () => {
    const w = mountMsg({ streaming: true });
    expect(w.find(".stub-feedback").exists()).toBe(false);
  });

  test("showFeedback=false 时不渲染", () => {
    const w = mountMsg({ showFeedback: false });
    expect(w.find(".stub-feedback").exists()).toBe(false);
  });

  test("like / regenerate 转发为 feedback / regenerate 事件", async () => {
    const w = mountMsg();
    await w.find(".fb-like").trigger("click");
    expect(w.emitted("feedback")![0]).toEqual([true]);

    await w.find(".fb-regen").trigger("click");
    expect(w.emitted("regenerate")![0]).toEqual(["m1"]);
  });
});

describe("YdChatMessage — 插槽", () => {
  test("#actions 转发进气泡的操作区（页面注入版本切换 / 编辑）", () => {
    const w = mountMsg({}, { actions: `<div class="page-actions">页面操作</div>` });
    expect(w.find(".page-actions").text()).toBe("页面操作");
  });

  test("未提供 #actions 时操作区为空（不渲染空壳）", () => {
    const w = mountMsg();
    expect(w.find(".page-actions").exists()).toBe(false);
  });

  test("#content 只替换正文，保留推理 / 工具 / 图片 / 文件 / 来源 / 状态条", () => {
    const w = mountMsg(
      {
        message: msg({
          content: [
            { type: "text", text: "原始正文" },
            { type: "image", url: "/a.png" },
          ],
          reasoning: "思考",
          sources: [{ title: "A" }],
          status: "error",
          toolCalls: [{ name: "t", status: "success" }],
        }),
      },
      {
        content: `<template #content="{ text }"><div class="custom-content">{{ text }}</div></template>`,
      },
    );
    // 正文被接管
    expect(w.find(".custom-content").text()).toBe("原始正文");
    expect(w.find(".stub-markdown").exists()).toBe(false);
    // 其余区域仍在
    expect(w.find(".stub-reasoning").exists()).toBe(true);
    expect(w.find(".stub-tool").exists()).toBe(true);
    expect(w.find(".yd-chat-message__media-image").exists()).toBe(true);
    expect(w.find(".stub-sources").exists()).toBe(true);
    expect(w.find(".yd-chat-message__error").exists()).toBe(true);
  });

  test("#content 接管时不渲染流式光标（光标属于默认正文分支）", () => {
    const w = mountMsg(
      { message: msg({ content: "增量" }), streaming: true },
      { content: `<template #content><div class="custom-content" /></template>` },
    );
    expect(w.find(".custom-content").exists()).toBe(true);
    expect(w.find(".yd-chat-message__streaming-cursor").exists()).toBe(false);
  });

  test("#body 整体接管正文区，保留气泡外壳与 #actions", () => {
    const w = mountMsg(
      {
        message: msg({
          reasoning: "思考",
          sources: [{ title: "A" }],
          status: "error",
          toolCalls: [{ name: "t", status: "success" }],
        }),
      },
      {
        body: `<template #body="{ message }"><div class="custom-body">{{ message.id }}</div></template>`,
        actions: `<div class="page-actions" />`,
      },
    );
    // 正文区被整体接管
    expect(w.find(".custom-body").text()).toBe("m1");
    expect(w.find(".stub-markdown").exists()).toBe(false);
    expect(w.find(".stub-tool").exists()).toBe(false);
    expect(w.find(".stub-sources").exists()).toBe(false);
    expect(w.find(".yd-chat-message__error").exists()).toBe(false);
    // 气泡外壳与操作区仍在
    expect(w.find(".stub-bubble").exists()).toBe(true);
    expect(w.find(".page-actions").exists()).toBe(true);
  });

  test("未提供 #body 时渲染完整默认正文区", () => {
    const w = mountMsg({ message: msg({ content: "正文", sources: [{ title: "A" }] }) });
    expect(w.find(".stub-markdown").text()).toBe("正文");
    expect(w.find(".stub-sources").exists()).toBe(true);
  });
});

describe("YdChatMessage — 气泡外观", () => {
  test("variant / size / showAvatar 透传给气泡", () => {
    const w = mountMsg({ variant: "compact", size: "small", showAvatar: false });
    const bubble = w.findComponent(stubs.YdChatBubble);
    expect(bubble.props("variant")).toBe("compact");
    expect(bubble.props("size")).toBe("small");
    expect(bubble.props("showAvatar")).toBe(false);
  });

  test("avatarSize 透传（像素覆盖）", () => {
    const w = mountMsg({ avatarSize: 32 });
    expect(w.findComponent(stubs.YdChatBubble).props("avatarSize")).toBe(32);
  });
});
