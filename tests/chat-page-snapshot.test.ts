/**
 * YdChatPage 现状快照测试 — R10 重构安全网
 *
 * 定位：R10（chat-page 气泡收敛 + 消息渲染原语化）执行前 MUST 先建立的行为基线。
 * 这些断言全部描述「R10 承诺保持不变」的对外契约（slot 输出、emits 载荷、DOM 结构/
 * 类名归属）；R10 允许变化的只有类名（白名单见下），语义必须逐条等价。
 *
 * R10 重构后本文件应保持全绿（若某条断言失败，需先判定是「契约破坏」还是
 * 「合法类名迁移」——后者才可改断言，并在 CHANGELOG 记明）。
 *
 * 类名白名单（R10 后允许从 yd-chat-page__message-bubble 迁移到 YdChatBubble/
 * YdChatMessage 的既有类名，断言已用 .yd-chat-page__message-bubble, .yd-chat-bubble
 * 双匹配）：
 *   - 气泡容器：__message-bubble → YdChatBubble__bubble
 *   - 头像容器：__message-avatar → YdChatBubble__avatar
 *   - 其余结构类名（__message / __message-content 等）保持
 *
 * 实现说明：stub 组件会把 props 透出为 HTML 属性，故「父组件传了什么 prop」一律
 * 用 attributes() 断言（比 findComponent({ name }) 更稳，且 R10 换实现后仍成立）。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdChatPage from "../src/components/base/chat-page/chat-page.vue";

const stubs = {
  YdButton: { template: "<button @click='$emit(\"click\")'><slot /></button>" },
  YdIcon: { props: ["name"], template: "<i class='yd-icon-stub' :data-name='name' />" },
  YdMarkdown: {
    props: ["modelValue", "editable", "showToolbar"],
    template: "<div class='yd-markdown-stub' :data-value='modelValue' />",
  },
  YdModelSelector: { template: "<div class='yd-model-selector' />" },
  YdConversation: {
    template: "<div class='yd-conversation-stub'><slot /></div>",
    methods: { followIfAtBottom: () => {}, scrollToBottom: () => {}, getIsAtBottom: () => true },
  },
  YdPromptInput: {
    props: ["modelValue", "files", "placeholder", "disabled", "streaming", "allowAttachments"],
    emits: ["submit", "stop", "update:model-value", "update:files"],
    template:
      "<div class='yd-prompt-input-stub'><button class='pi-submit' @click=\"$emit('submit', 'hi', [])\">go</button><slot /><div class='yd-composer-toolbar'><slot name='toolbar' /></div></div>",
  },
  YdReasoning: {
    props: ["content", "collapsible", "streaming", "label"],
    template: "<div class='yd-reasoning-stub' />",
  },
  YdStreamingMarkdown: {
    props: ["content", "streaming"],
    template: "<div class='yd-streaming-stub'>{{ content }}</div>",
  },
  YdChatWelcome: {
    props: ["title", "description", "suggestions"],
    template: "<div class='yd-chat-welcome' />",
  },
  YdFeedbackButtons: true,
  YdMessageActions: {
    props: ["content", "showEdit"],
    emits: ["copy", "regenerate", "edit", "feedback"],
    template:
      "<div class='yd-message-actions-stub'><button class='act-regen' @click=\"$emit('regenerate')\">regen</button><button class='act-edit' @click=\"$emit('edit')\">edit</button></div>",
  },
  YdAiLoader: { template: "<div class='yd-ai-loader-stub' />" },
};

function mountPage(props: Record<string, unknown> = {}) {
  return mount(YdChatPage, { props, global: { stubs } });
}

const USER_MSG = { id: "u1", role: "user", content: "你好" };
const AI_MSG = { id: "a1", role: "assistant", content: "你好，有什么可以帮你？" };

/** 气泡容器选择器：兼容 R10 前后的两种实现（白名单） */
const BUBBLE = ".yd-chat-page__message-bubble, .yd-chat-bubble";
/** 头像容器选择器：R10 后由 chat-page 自有 __message-avatar 迁移到 YdChatBubble__avatar */
const AVATAR = ".yd-chat-page__message-avatar, .yd-chat-bubble__avatar";

// ---------------------------------------------------------------------------
// 1. 消息行 DOM 结构与角色类名
// ---------------------------------------------------------------------------
describe("R10 快照 — 消息行结构与角色类名", () => {
  test("每条消息渲染一行 __message，并按角色挂 role 修饰类", () => {
    const wrapper = mountPage({ messages: [USER_MSG, AI_MSG] });
    const rows = wrapper.findAll(".yd-chat-page__message");
    expect(rows).toHaveLength(2);
    expect(rows[0]!.classes()).toContain("yd-chat-page__message--user");
    expect(rows[1]!.classes()).toContain("yd-chat-page__message--assistant");
  });

  test("助手行有头像、用户行无头像", () => {
    const wrapper = mountPage({ messages: [USER_MSG, AI_MSG] });
    const rows = wrapper.findAll(".yd-chat-page__message");
    expect(rows[0]!.find(AVATAR).exists()).toBe(false);
    expect(rows[1]!.find(AVATAR).exists()).toBe(true);
  });

  test("每行含 __message-content 包裹层（原语化插槽的挂载点）", () => {
    const wrapper = mountPage({ messages: [USER_MSG, AI_MSG] });
    expect(wrapper.findAll(".yd-chat-page__message-content")).toHaveLength(2);
  });

  test("助手头像图标为 sparkles（视觉契约）", () => {
    const wrapper = mountPage({ messages: [AI_MSG] });
    const avatarIcon = wrapper.find(`${AVATAR} .yd-icon-stub`);
    expect(avatarIcon.attributes("data-name")).toBe("sparkles");
  });
});

// ---------------------------------------------------------------------------
// 2. 气泡内部内容：Markdown / StreamingMarkdown 分支
// ---------------------------------------------------------------------------
describe("R10 快照 — 气泡内容渲染分支", () => {
  test("非流式消息走 YdMarkdown（只读、无工具栏）", () => {
    const wrapper = mountPage({ messages: [AI_MSG] });
    const md = wrapper.find(".yd-markdown-stub");
    expect(md.exists()).toBe(true);
    // 正文内容必须完整送达
    expect(md.attributes("data-value")).toBe(AI_MSG.content);
    // 只读预览：editable/showToolbar 的不变式是「不为 true」
    // （Vue 对 false 布尔 prop 不渲染属性，故断言不能绑定字面量 "false"）
    expect(md.attributes("editable")).not.toBe("true");
    expect(md.attributes("show-toolbar")).not.toBe("true");
  });

  test("流式末条走 YdStreamingMarkdown，并带打字光标", () => {
    const wrapper = mountPage({
      messages: [{ id: "a1", role: "assistant", content: "partial" }],
      streaming: true,
      streamingContent: "partial more",
    });
    const sm = wrapper.find(".yd-streaming-stub");
    expect(sm.exists()).toBe(true);
    // 流式正文走独立分支，且内容取 streamingContent（非 messages 内的旧值）
    expect(sm.text()).toBe("partial more");
    // 打字光标是渲染分支的一部分，R10 不得丢失
    expect(wrapper.find(".yd-chat-message__streaming-cursor").exists()).toBe(true);
  });

  test("非流式助手消息不渲染打字光标", () => {
    const wrapper = mountPage({ messages: [AI_MSG] });
    expect(wrapper.find(".yd-chat-message__streaming-cursor").exists()).toBe(false);
  });

  test("气泡容器同时包裹正文与消息操作（同层结构契约）", () => {
    const wrapper = mountPage({ messages: [AI_MSG] });
    const bubble = wrapper.find(BUBBLE);
    expect(bubble.exists()).toBe(true);
    expect(bubble.find(".yd-markdown-stub").exists()).toBe(true);
    expect(bubble.find(".yd-message-actions-stub").exists()).toBe(true);
  });

  test("用户气泡内渲染编辑触发按钮，助手气泡不渲染", () => {
    const wrapper = mountPage({ messages: [USER_MSG, AI_MSG] });
    const rows = wrapper.findAll(".yd-chat-page__message");
    expect(rows[0]!.find(".yd-chat-page__edit-trigger").exists()).toBe(true);
    expect(rows[1]!.find(".yd-chat-page__edit-trigger").exists()).toBe(false);
  });

  test("MessageActions 仅助手消息挂载（用户消息无）", () => {
    const wrapper = mountPage({ messages: [USER_MSG, AI_MSG] });
    const rows = wrapper.findAll(".yd-chat-page__message");
    // 助手行有、用户行无
    expect(rows[1]!.find(".yd-message-actions-stub").exists()).toBe(true);
    expect(rows[0]!.find(".yd-message-actions-stub").exists()).toBe(false);
    expect(wrapper.findAll(".yd-message-actions-stub")).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// 3. Reasoning 与流式闸门
// ---------------------------------------------------------------------------
describe("R10 快照 — Reasoning 渲染契约", () => {
  test("有 reasoning 的助手消息挂 YdReasoning，content 完整透传", () => {
    const wrapper = mount(YdChatPage, {
      props: { messages: [{ id: "a1", role: "assistant", content: "a", reasoning: "思考中" }] },
      global: {
        stubs: {
          ...stubs,
          YdReasoning: {
            props: ["content", "collapsible", "streaming", "label"],
            template:
              "<div class='r-probe' :data-content='content' :data-collapsible='String(collapsible)' />",
          },
        },
      },
    });
    const r = wrapper.find(".r-probe");
    expect(r.exists()).toBe(true);
    expect(r.attributes("data-content")).toBe("思考中");
    // 折叠能力必须开启（reasoning 默认可折叠）
    expect(r.attributes("data-collapsible")).toBe("true");
  });

  test("无 reasoning 的消息不挂 YdReasoning", () => {
    const wrapper = mountPage({ messages: [AI_MSG] });
    expect(wrapper.find(".yd-reasoning-stub").exists()).toBe(false);
  });

  test("R1.5 回归保持：流式期仅末条进入流式态（历史 reasoning 不误判）", () => {
    // 用宿主组件包裹以捕获每条 Reasoning 收到的 streaming 值
    const wrapper = mount(YdChatPage, {
      props: {
        messages: [
          { id: "h1", role: "assistant", content: "old", reasoning: "旧思考" },
          { id: "h2", role: "user", content: "q" },
          { id: "h3", role: "assistant", content: "prev", reasoning: "前思考" },
        ],
        streaming: true,
        streamingContent: "新答案",
        streamingReason: "新思考",
      },
      global: {
        stubs: {
          ...stubs,
          YdReasoning: {
            props: ["streaming"],
            template: "<div class='r-probe' :data-streaming='String(streaming)' />",
          },
        },
      },
    });
    const flags = wrapper.findAll(".r-probe").map((r) => r.attributes("data-streaming") === "true");
    expect(flags).toEqual([false, true]);
  });
});

// ---------------------------------------------------------------------------
// 4. slot 契约（R10 承诺向后兼容的核心面）
// ---------------------------------------------------------------------------
describe("R10 快照 — slot 契约", () => {
  test("#message 覆盖时：接管行内内容，行容器仍由组件提供", () => {
    const wrapper = mount(YdChatPage, {
      props: { messages: [USER_MSG, AI_MSG] },
      global: { stubs },
      slots: {
        message: `<template #message="{ message, index }">
          <div class="slot-row">{{ index }}:{{ message.role }}:{{ message.content }}</div>
        </template>`,
      },
    });
    const rows = wrapper.findAll(".slot-row");
    expect(rows).toHaveLength(2);
    expect(rows[0]!.text()).toBe("0:user:你好");
    expect(rows[1]!.text()).toBe("1:assistant:你好，有什么可以帮你？");
    // 行容器保留：它承载虚拟滚动测量点 / 滚动锚定定位 / 选中态 / 入场动画。
    // 历史实现里 `<slot v-if>` 与 `<div v-else>` 互斥，接上 #message 后这四项全部
    // 静默失效（见 tests/chat-page-slot-row-contract.test.ts）。
    expect(wrapper.findAll(".yd-chat-page__message")).toHaveLength(2);
    // 但气泡是组件自有内容，必须让位给插槽
    expect(wrapper.find(BUBBLE).exists()).toBe(false);
  });

  test("#message 插槽收到完整消息对象（扩展字段不丢）—— R4a 契约延续", () => {
    const messages = [
      {
        id: "a1",
        role: "assistant",
        content: "answer",
        toolCalls: [{ name: "search", status: "success" }],
        usage: { total: 42 },
        files: [{ name: "a.txt", size: 3, type: "text/plain" }],
      },
    ];
    const wrapper = mount(YdChatPage, {
      props: { messages },
      global: { stubs },
      slots: {
        message: `<template #message="{ message }">
          <div class="slot-echo">{{ message.toolCalls[0].name }}|{{ message.usage.total }}|{{ message.files[0].name }}</div>
        </template>`,
      },
    });
    expect(wrapper.find(".slot-echo").text()).toBe("search|42|a.txt");
  });

  test("#welcome 覆盖空态时组件不渲染 YdChatWelcome", () => {
    const wrapper = mount(YdChatPage, {
      props: {},
      global: { stubs },
      slots: { welcome: `<div class="my-welcome">自定义空态</div>` },
    });
    expect(wrapper.find(".my-welcome").exists()).toBe(true);
    expect(wrapper.find(".yd-chat-welcome").exists()).toBe(false);
  });

  test("#header-right 渲染到头部右侧容器", () => {
    const wrapper = mount(YdChatPage, {
      props: {},
      global: { stubs },
      slots: { "header-right": `<div class="my-header-right" />` },
    });
    expect(wrapper.find(".yd-chat-page__header-right .my-header-right").exists()).toBe(true);
  });

  test("#workspace 仅在 layout=workspace 时渲染", () => {
    const withSlot = mount(YdChatPage, {
      props: { layout: "workspace" },
      global: { stubs },
      slots: { workspace: `<div class="my-ws" />` },
    });
    expect(withSlot.find(".yd-chat-page__workspace .my-ws").exists()).toBe(true);

    const withoutLayout = mount(YdChatPage, {
      props: {},
      global: { stubs },
      slots: { workspace: `<div class="my-ws" />` },
    });
    expect(withoutLayout.find(".yd-chat-page__workspace").exists()).toBe(false);
  });

  // --- R10 新增细粒度插槽 ---

  test("#message-content 只替换气泡正文，外层行结构 / 头像 / 多选保留", () => {
    const wrapper = mount(YdChatPage, {
      props: { messages: [AI_MSG] },
      global: { stubs },
      slots: {
        "message-content": `<template #message-content="{ message }">
          <div class="slot-content">{{ message.content }}</div>
        </template>`,
      },
    });
    expect(wrapper.find(".slot-content").text()).toBe(AI_MSG.content);
    // 正文默认渲染必须让位
    expect(wrapper.find(".yd-markdown-stub").exists()).toBe(false);
    // 但行结构 / 头像仍是组件自有（细粒度接管不等于整体接管）
    expect(wrapper.findAll(".yd-chat-page__message")).toHaveLength(1);
    expect(wrapper.find(AVATAR).exists()).toBe(true);
    // 操作区未被接管 → 仍渲染
    expect(wrapper.find(".yd-message-actions-stub").exists()).toBe(true);
  });

  test("#message-actions 只替换操作区，正文渲染保留", () => {
    const wrapper = mount(YdChatPage, {
      props: { messages: [AI_MSG] },
      global: { stubs },
      slots: {
        "message-actions": `<template #message-actions="{ message, regenerate }">
          <div class="slot-actions" @click="regenerate">{{ message.role }}</div>
        </template>`,
      },
    });
    expect(wrapper.find(".slot-actions").text()).toBe("assistant");
    // 默认操作区让位
    expect(wrapper.find(".yd-message-actions-stub").exists()).toBe(false);
    // 正文仍渲染
    expect(wrapper.find(".yd-markdown-stub").attributes("data-value")).toBe(AI_MSG.content);
  });

  test("#message-actions 收到的 regenerate 回调正确派发原事件", async () => {
    const wrapper = mount(YdChatPage, {
      props: { messages: [AI_MSG] },
      global: { stubs },
      slots: {
        "message-actions": `<template #message-actions="{ regenerate }">
          <button class="slot-regen" @click="regenerate" />
        </template>`,
      },
    });
    await wrapper.find(".slot-regen").trigger("click");
    expect(wrapper.emitted("regenerate")![0]).toEqual(["a1"]);
  });

  test("细粒度插槽不影响流式分支：未接管正文时打字光标仍在", () => {
    const wrapper = mount(YdChatPage, {
      props: {
        messages: [{ id: "a1", role: "assistant", content: "partial" }],
        streaming: true,
        streamingContent: "partial more",
      },
      global: { stubs },
      slots: { "message-actions": `<div class="slot-actions" />` },
    });
    expect(wrapper.find(".yd-streaming-stub").exists()).toBe(true);
    expect(wrapper.find(".yd-chat-message__streaming-cursor").exists()).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 5. emits 载荷（R10 不得改变任何事件的参数形状）
// ---------------------------------------------------------------------------
describe("R10 快照 — emits 载荷", () => {
  test("regenerate 携带消息 id", async () => {
    const wrapper = mountPage({ messages: [AI_MSG] });
    await wrapper.find(".act-regen").trigger("click");
    expect(wrapper.emitted("regenerate")![0]).toEqual(["a1"]);
  });

  test("用户气泡的编辑触发按钮进入内联编辑态（不派发 edit-message）", async () => {
    const wrapper = mountPage({ messages: [USER_MSG] });
    expect(wrapper.find(".yd-chat-page__edit-input").exists()).toBe(false);
    await wrapper.find(".yd-chat-page__edit-trigger").trigger("click");
    // 现状语义：按钮 = 进入编辑态；edit-message 由 MessageActions 的 edit 事件承担
    expect(wrapper.find(".yd-chat-page__edit-input").exists()).toBe(true);
    expect(wrapper.find(".yd-chat-page__edit-actions").exists()).toBe(true);
    expect(wrapper.emitted("edit-message")).toBeFalsy();
  });

  test("MessageActions 的 edit 事件透传为 edit-message", async () => {
    const wrapper = mountPage({ messages: [AI_MSG] });
    await wrapper.find(".act-edit").trigger("click");
    expect(wrapper.emitted("edit-message")![0]).toEqual(["a1"]);
  });

  test("内联编辑提交派发 edit-message-commit，载荷为 (id, 编辑后文本)", async () => {
    const wrapper = mountPage({ messages: [USER_MSG] });
    await wrapper.find(".yd-chat-page__edit-trigger").trigger("click");
    const ta = wrapper.find(".yd-chat-page__edit-input");
    expect(ta.exists()).toBe(true);
    await ta.setValue("改写后的内容");
    const sendBtn = wrapper.findAll(".yd-chat-page__edit-actions button")[0]!;
    await sendBtn.trigger("click");
    expect(wrapper.emitted("edit-message-commit")![0]).toEqual(["u1", "改写后的内容"]);
  });

  test("export-messages 的 payload 形状：markdown", async () => {
    const wrapper = mountPage({ messages: [USER_MSG, AI_MSG] });
    await wrapper.find(".yd-chat-page__header-btn").trigger("click");
    await wrapper.findAll(".yd-chat-page__select-box input")[0]!.trigger("change");
    const buttons = wrapper.findAll(".yd-chat-page__select-actions button");
    await buttons[0]!.trigger("click");
    const evt = wrapper.emitted("export-messages")![0]!;
    expect(evt[0]).toBe("markdown");
    expect(evt[1]).toBe("## User\n\n你好");
  });

  test("export-messages 的 payload 形状：json 收窄为 role/content", async () => {
    const wrapper = mountPage({ messages: [USER_MSG, AI_MSG] });
    await wrapper.find(".yd-chat-page__header-btn").trigger("click");
    await wrapper.findAll(".yd-chat-page__select-box input")[0]!.trigger("change");
    const buttons = wrapper.findAll(".yd-chat-page__select-actions button");
    await buttons[1]!.trigger("click");
    const evt = wrapper.emitted("export-messages")![0]!;
    expect(evt[0]).toBe("json");
    expect(JSON.parse(evt[1] as string)).toEqual([{ role: "user", content: "你好" }]);
  });

  test("delete-messages 携带所选 id 数组", async () => {
    const wrapper = mountPage({ messages: [USER_MSG, AI_MSG] });
    await wrapper.find(".yd-chat-page__header-btn").trigger("click");
    await wrapper.findAll(".yd-chat-page__select-box input")[0]!.trigger("change");
    await wrapper.findAll(".yd-chat-page__select-box input")[1]!.trigger("change");
    const buttons = wrapper.findAll(".yd-chat-page__select-actions button");
    await buttons[2]!.trigger("click");
    expect(wrapper.emitted("delete-messages")![0]).toEqual([["u1", "a1"]]);
  });

  test("send 由输入区提交派发，载荷为 (文本, File[])", async () => {
    const wrapper = mountPage({});
    await wrapper.find(".pi-submit").trigger("click");
    const evt = wrapper.emitted("send")![0]!;
    expect(evt[0]).toBe("hi");
    expect(Array.isArray(evt[1])).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 6. 消息序号与 DOM 顺序（原语化后仍须一一对应）
// ---------------------------------------------------------------------------
describe("R10 快照 — 渲染顺序与索引", () => {
  test("多角色消息按输入顺序渲染（含 system）", () => {
    const wrapper = mountPage({
      messages: [
        { id: "s1", role: "system", content: "sys" },
        { id: "u1", role: "user", content: "q" },
        { id: "a1", role: "assistant", content: "a" },
      ],
    });
    const rows = wrapper.findAll(".yd-chat-page__message");
    expect(rows).toHaveLength(3);
    expect(rows[0]!.classes()).toContain("yd-chat-page__message--system");
    expect(rows[1]!.classes()).toContain("yd-chat-page__message--user");
    expect(rows[2]!.classes()).toContain("yd-chat-page__message--assistant");
    // 正文按行序送达 YdMarkdown（system 行也在其中）
    const values = wrapper.findAll(".yd-markdown-stub").map((m) => m.attributes("data-value"));
    expect(values).toEqual(["sys", "q", "a"]);
  });

  test("流式占位就地改写末条，不追加重复行", () => {
    const wrapper = mountPage({
      messages: [USER_MSG, { id: "a1", role: "assistant", content: "old" }],
      streaming: true,
      streamingContent: "new",
    });
    // 行数不变（就地改写），且旧内容被新内容替换
    expect(wrapper.findAll(".yd-chat-page__message")).toHaveLength(2);
    expect(wrapper.find(".yd-streaming-stub").text()).toBe("new");
    expect(wrapper.text()).not.toContain("old");
  });

  test("末条为 user 时流式追加占位行", () => {
    const wrapper = mountPage({
      messages: [USER_MSG],
      streaming: true,
      streamingContent: "answer",
    });
    expect(wrapper.findAll(".yd-chat-page__message")).toHaveLength(2);
    expect(wrapper.find(".yd-streaming-stub").text()).toBe("answer");
  });
});

// ---------------------------------------------------------------------------
// 7. 多选 / 编辑态与消息行的互不干扰
// ---------------------------------------------------------------------------
describe("R10 快照 — 交互态叠加", () => {
  test("多选模式下每行渲染复选框且选中行加 is-selected", async () => {
    const wrapper = mountPage({ messages: [USER_MSG, AI_MSG] });
    await wrapper.find(".yd-chat-page__header-btn").trigger("click");
    expect(wrapper.findAll(".yd-chat-page__select-box")).toHaveLength(2);
    await wrapper.findAll(".yd-chat-page__select-box input")[0]!.trigger("change");
    const rows = wrapper.findAll(".yd-chat-page__message");
    expect(rows[0]!.classes()).toContain("is-selected");
    expect(rows[1]!.classes()).not.toContain("is-selected");
  });

  test("多选模式下消息正文仍渲染（不复用编辑态分支）", async () => {
    const wrapper = mountPage({ messages: [USER_MSG] });
    await wrapper.find(".yd-chat-page__header-btn").trigger("click");
    expect(wrapper.find(".yd-markdown-stub").exists()).toBe(true);
    expect(wrapper.find(".yd-chat-page__edit-input").exists()).toBe(false);
  });
});
