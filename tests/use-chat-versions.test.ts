/**
 * R15 branch / 多版本回答测试
 *
 * 覆盖五块：
 * 1. 版本纯函数（`pushMessageVersion` / `setActiveMessageVersion` / `versionToMessagePatch` …）；
 * 2. `useChat`：regenerate 追加版本、switchVersion 的边界、editMessage 形成单层分支树；
 * 3. `YdMessageActions` 的 `< 2/3 >` 切换器渲染与事件；
 * 4. `YdChatPage` 的接线（assistant 与 user 两条渲染路径）；
 * 5. **滚动位置保持**：`YdConversation.preserveScroll` 按锚点位移校正 scrollTop。
 *
 * 关于「快照测试」：本库没有任何 vitest 快照先例（`toMatchSnapshot` 需要维护独立
 * 快照文件，且 CI 首次运行必然失败）。这里用**对整条消息做深比较**来承担同一职责
 * ——锁住版本切换前后的完整形状，比快照更易读，也不会因无关字段顺序变化而假失败。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { useChat } from "../src/composables/use-chat";
import {
  getActiveVersionIndex,
  getMessageText,
  getMessageVersionCount,
  pushMessageVersion,
  replaceMessageText,
  setActiveMessageVersion,
  versionToMessagePatch,
  type AiChatMessage,
  type AiChatStreamChunk,
  type AiChatVersion,
} from "../src/types/ai-message";
import YdMessageActions from "../src/components/base/message-actions/message-actions.vue";
import YdChatPage from "../src/components/base/chat-page/chat-page.vue";
import YdConversation from "../src/components/base/conversation/conversation.vue";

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

/** 逐次调用返回不同回答的 request */
function countingRequest(log?: string[]) {
  let calls = 0;
  return () => {
    calls++;
    const n = calls;
    log?.push(`call${n}`);
    return chunks([`v${n}`]);
  };
}

/** 造一个带版本的消息（顶层字段按 activeVersion 镜像） */
function versionedMessage(
  id: string,
  role: AiChatMessage["role"],
  contents: string[],
  active = contents.length - 1,
): AiChatMessage {
  const versions: AiChatVersion[] = contents.map((text, i) => ({
    id: `${id}-v${i}`,
    content: text,
    status: "complete",
    createdAt: 1000 + i,
  }));
  const current = versions[active]!;
  return {
    id,
    role,
    content: current.content,
    status: current.status,
    createdAt: current.createdAt,
    versions,
    activeVersion: active,
  };
}

/* ──────────────────────────────────────────────────────────────────────────
 * 纯函数
 * ────────────────────────────────────────────────────────────────────────── */

describe("版本纯函数", () => {
  test("getMessageVersionCount：无 versions / 空数组均视为 1（消息自身算一版）", () => {
    expect(getMessageVersionCount({})).toBe(1);
    expect(getMessageVersionCount({ versions: [] })).toBe(1);
    expect(
      getMessageVersionCount({
        versions: [
          { id: "a", content: "1" },
          { id: "b", content: "2" },
        ],
      }),
    ).toBe(2);
  });

  test("getActiveVersionIndex：缺省 0，越界 / 非数夹取", () => {
    const versions: AiChatVersion[] = [
      { id: "a", content: "1" },
      { id: "b", content: "2" },
      { id: "c", content: "3" },
    ];
    expect(getActiveVersionIndex({ versions })).toBe(0);
    expect(getActiveVersionIndex({ versions, activeVersion: 2 })).toBe(2);
    expect(getActiveVersionIndex({ versions, activeVersion: 99 })).toBe(2);
    expect(getActiveVersionIndex({ versions, activeVersion: -3 })).toBe(0);
    expect(getActiveVersionIndex({ versions, activeVersion: Number.NaN })).toBe(0);
    // 无 versions 时恒为 0
    expect(getActiveVersionIndex({ activeVersion: 5 })).toBe(0);
  });

  test("versionToMessagePatch：缺字段**显式为 undefined**，能清掉上一版残留", () => {
    const patch = versionToMessagePatch({ id: "v1", content: "只有正文" });
    // 关键：不能只是「不写这个键」，否则切过去之后旧版本的 error / toolCalls 还在
    expect("error" in patch).toBe(true);
    expect(patch.error).toBeUndefined();
    expect("toolCalls" in patch).toBe(true);
    expect(patch.toolCalls).toBeUndefined();
    expect(patch.content).toBe("只有正文");
  });

  test("setActiveMessageVersion：镜像顶层字段并返回是否真的切换", () => {
    const message: AiChatMessage = {
      id: "m1",
      role: "assistant",
      content: "第一版",
      status: "error",
      error: "boom",
      versions: [
        { id: "v0", content: "第一版", status: "error", error: "boom" },
        { id: "v1", content: "第二版", status: "complete" },
      ],
      activeVersion: 0,
    };

    expect(setActiveMessageVersion(message, 1)).toBe(true);
    expect(message.activeVersion).toBe(1);
    expect(getMessageText(message.content)).toBe("第二版");
    expect(message.status).toBe("complete");
    // 第二版没有 error —— 顶层必须被清掉，而不是留着上一版的报错
    expect(message.error).toBeUndefined();

    // 已经在该版本：返回 false，不改动
    expect(setActiveMessageVersion(message, 1)).toBe(false);

    // 无 versions / 非法下标：返回 false
    expect(setActiveMessageVersion({ id: "x", role: "user", content: "" }, 0)).toBe(false);
  });

  test("setActiveMessageVersion：越界下标夹取而非抛错", () => {
    // 从版本 0 起步，这样 99 → 1 是一次**真实**切换
    const message = versionedMessage("m1", "assistant", ["a", "b"], 0);
    expect(setActiveMessageVersion(message, 99)).toBe(true);
    expect(message.activeVersion).toBe(1);
    expect(setActiveMessageVersion(message, -5)).toBe(true);
    expect(message.activeVersion).toBe(0);
    // 已经在末版时再传 99 → 夹取到末版，等于没切换
    setActiveMessageVersion(message, 1);
    expect(setActiveMessageVersion(message, 99)).toBe(false);
  });

  test("pushMessageVersion：首次追加会先把当前负载快照成版本 0", () => {
    const message: AiChatMessage = {
      id: "m1",
      role: "assistant",
      content: "原始回答",
      status: "complete",
      createdAt: 111,
    };

    const index = pushMessageVersion(message, {
      id: "v-new",
      content: "",
      status: "pending",
      createdAt: 222,
    });

    expect(index).toBe(1);
    expect(message.versions).toHaveLength(2);
    // 版本 0 = 原回答快照（这正是 R15 要修的：旧实现在这里就把原回答丢了）
    expect(getMessageText(message.versions![0]!.content)).toBe("原始回答");
    expect(message.versions![0]!.createdAt).toBe(111);
    expect(message.activeVersion).toBe(1);
    expect(getMessageText(message.content)).toBe("");
    expect(message.status).toBe("pending");
  });

  test("pushMessageVersion：已有 versions 时直接追加，不再重复快照", () => {
    const message = versionedMessage("m1", "assistant", ["a", "b"]);
    const index = pushMessageVersion(message, { id: "v2", content: "c", status: "complete" });
    expect(index).toBe(2);
    expect(message.versions).toHaveLength(3);
    expect(message.versions!.map((v) => getMessageText(v.content))).toEqual(["a", "b", "c"]);
  });

  test("replaceMessageText：保留图片 / 文件分片，纯文本仍回 string", () => {
    expect(replaceMessageText("旧文本", "新文本")).toBe("新文本");
    expect(replaceMessageText(null, "新文本")).toBe("新文本");

    const parts = replaceMessageText(
      [
        { type: "text", text: "旧文本" },
        { type: "image", url: "blob:x", alt: "图", mimeType: "image/png" },
        { type: "file", name: "a.pdf", mimeType: "application/pdf" },
      ],
      "新文本",
    );
    expect(Array.isArray(parts)).toBe(true);
    expect(parts).toEqual([
      { type: "text", text: "新文本" },
      { type: "image", url: "blob:x", alt: "图", mimeType: "image/png" },
      { type: "file", name: "a.pdf", mimeType: "application/pdf" },
    ]);

    // 只有非文本分片、没有正文时：不应插入空 text 分片
    expect(
      replaceMessageText([{ type: "file", name: "a.pdf", mimeType: "application/pdf" }], ""),
    ).toEqual([{ type: "file", name: "a.pdf", mimeType: "application/pdf" }]);
  });
});

/* ──────────────────────────────────────────────────────────────────────────
 * useChat — regenerate / switchVersion / editMessage
 * ────────────────────────────────────────────────────────────────────────── */

describe("useChat — 版本与分支", () => {
  test("regenerate 追加版本：原回答进版本 0，新回答进版本 1，同一条消息同 id", async () => {
    const { messages, send, regenerate } = useChat({ request: countingRequest() });
    await send("问题");
    await waitFor(() => messages.value[1]?.status === "complete");

    const assistantId = messages.value[1]!.id;
    regenerate();
    // ⚠️ 只等 `versions.length === 2` 是不够的：`pushMessageVersion` 是同步的，
    // 那一刻新版本还是空的，断言会在流真正开始之前就通过。
    await waitFor(
      () => messages.value[1]?.versions?.length === 2 && messages.value[1]?.status === "complete",
    );

    expect(messages.value).toHaveLength(2);
    expect(messages.value[1]!.id).toBe(assistantId);
    expect(messages.value[1]!.versions!.map((v) => getMessageText(v.content))).toEqual([
      "v1",
      "v2",
    ]);
    expect(messages.value[1]!.activeVersion).toBe(1);
    expect(getMessageText(messages.value[1]!.content)).toBe("v2");
    // 版本 1 的状态也被镜像到顶层，不是停在 pending
    expect(messages.value[1]!.status).toBe("complete");
  });

  test("regenerate 连续两次 → 三个版本，可来回切", async () => {
    const { messages, send, regenerate, switchVersion } = useChat({ request: countingRequest() });
    await send("问题");
    await waitFor(() => messages.value[1]?.status === "complete");

    regenerate();
    await waitFor(
      () => messages.value[1]?.versions?.length === 2 && messages.value[1]?.status === "complete",
    );
    regenerate();
    await waitFor(
      () => messages.value[1]?.versions?.length === 3 && messages.value[1]?.status === "complete",
    );

    expect(messages.value[1]!.versions!.map((v) => getMessageText(v.content))).toEqual([
      "v1",
      "v2",
      "v3",
    ]);
    expect(messages.value[1]!.activeVersion).toBe(2);

    const id = messages.value[1]!.id;
    expect(switchVersion(id, 0)).toBe(true);
    expect(getMessageText(messages.value[1]!.content)).toBe("v1");
    expect(switchVersion(id, 2)).toBe(true);
    expect(getMessageText(messages.value[1]!.content)).toBe("v3");
    // 版本数组本身不因切换而增删
    expect(messages.value[1]!.versions).toHaveLength(3);
  });

  test("流式增量镜像进活动版本（不是只落顶层）", async () => {
    const { messages, send, regenerate } = useChat({ request: countingRequest() });
    await send("问题");
    await waitFor(() => messages.value[1]?.status === "complete");

    regenerate();
    await waitFor(() => messages.value[1]?.status === "complete");

    const versions = messages.value[1]!.versions!;
    // 新版本拿到的必须是完整回答；若增量只写顶层，这里会是空串
    expect(getMessageText(versions[1]!.content)).toBe("v2");
    expect(versions[1]!.status).toBe("complete");
    expect(getMessageText(versions[0]!.content)).toBe("v1");
  });

  test("switchVersion：流式进行中被拒绝，避免增量写进刚切过去的旧版本", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let call = 0;
    const request = () => {
      call++;
      const n = call;
      return (async function* () {
        await new Promise((resolve) => setTimeout(resolve, 0));
        yield `v${n}`;
        // 第一次回答：卡住直到测试放行，制造「流式中」窗口
        if (n === 1) await gate;
      })();
    };

    const { messages, send, regenerate, switchVersion, isStreaming } = useChat({ request });
    const sending = send("问题");
    await waitFor(() => messages.value[1]?.status === "streaming");

    expect(isStreaming.value).toBe(true);
    expect(switchVersion(messages.value[1]!.id, 0)).toBe(false);

    release();
    await sending;
    await waitFor(() => messages.value[1]?.status === "complete");

    // 流式结束后 regenerate → 追加版本；此时才允许切换
    regenerate();
    await waitFor(
      () => messages.value[1]?.versions?.length === 2 && messages.value[1]?.status === "complete",
    );
    expect(switchVersion(messages.value[1]!.id, 0)).toBe(true);
    expect(getMessageText(messages.value[1]!.content)).toBe("v1");
  });

  test("switchVersion：未知 messageId 返回 false", () => {
    const { switchVersion } = useChat({ request: () => undefined });
    expect(switchVersion("nope", 0)).toBe(false);
  });

  test("retry 不产生新版本（原地覆盖当前版本）", async () => {
    let calls = 0;
    const request = () => {
      calls++;
      if (calls === 1) return Promise.reject(new Error("boom"));
      return chunks(["ok"]);
    };
    const { messages, send, retry } = useChat({ request });
    await send("hi");
    await waitFor(() => messages.value[1]?.status === "error");

    retry();
    await waitFor(() => messages.value[1]?.status === "complete");

    expect(messages.value).toHaveLength(2);
    expect(messages.value[1]!.versions).toBeUndefined();
    expect(getMessageText(messages.value[1]!.content)).toBe("ok");
  });

  test("editMessage：user 追加版本 + 紧随的 assistant 追加回答版本（单层分支树）", async () => {
    const { messages, send, editMessage } = useChat({ request: countingRequest() });
    await send("原始提问");
    await waitFor(() => messages.value[1]?.status === "complete");

    const userId = messages.value[0]!.id;
    const assistantId = messages.value[1]!.id;

    editMessage(userId, "改过的提问");
    await waitFor(
      () => messages.value[1]?.versions?.length === 2 && messages.value[1]?.status === "complete",
    );

    // 槽位不增不减，id 全部保持
    expect(messages.value).toHaveLength(2);
    expect(messages.value[0]!.id).toBe(userId);
    expect(messages.value[1]!.id).toBe(assistantId);

    // user 侧：两版提问并存，当前是改过的那版
    expect(messages.value[0]!.versions!.map((v) => getMessageText(v.content))).toEqual([
      "原始提问",
      "改过的提问",
    ]);
    expect(messages.value[0]!.activeVersion).toBe(1);
    expect(getMessageText(messages.value[0]!.content)).toBe("改过的提问");

    // assistant 侧：原回答 + 新回答
    expect(messages.value[1]!.versions!.map((v) => getMessageText(v.content))).toEqual([
      "v1",
      "v2",
    ]);
    expect(messages.value[1]!.activeVersion).toBe(1);
  });

  test("editMessage：保留原消息的附件分片（编辑只改文本）", async () => {
    const { messages, send, editMessage } = useChat({ request: countingRequest() });
    await send([
      { type: "text", text: "看看这个" },
      { type: "image", url: "blob:x", alt: "截图", mimeType: "image/png" },
    ]);
    await waitFor(() => messages.value[1]?.status === "complete");

    editMessage(messages.value[0]!.id, "换个说法");
    // 等回答也跑完，避免把在途的流留给下一个用例（跨用例异步尾巴会污染断言）
    await waitFor(
      () => messages.value[0]!.versions?.length === 2 && messages.value[1]?.status === "complete",
    );

    const content = messages.value[0]!.versions![1]!.content;
    expect(Array.isArray(content)).toBe(true);
    expect(content).toEqual([
      { type: "text", text: "换个说法" },
      { type: "image", url: "blob:x", alt: "截图", mimeType: "image/png" },
    ]);
  });

  test("editMessage：空文本 / 非 user 消息 / 未知 id 一律忽略", async () => {
    const { messages, send, editMessage } = useChat({ request: countingRequest() });
    await send("提问");
    await waitFor(() => messages.value[1]?.status === "complete");

    const userId = messages.value[0]!.id;
    const assistantId = messages.value[1]!.id;

    editMessage(userId, "   ");
    editMessage(assistantId, "想改回答");
    editMessage("nope", "改不存在的");
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(messages.value[0]!.versions).toBeUndefined();
    expect(messages.value[1]!.versions).toBeUndefined();
    expect(messages.value).toHaveLength(2);
  });

  test("editMessage：丢弃编辑点之后的残留消息", async () => {
    const { messages, send, editMessage } = useChat({ request: countingRequest() });
    await send("第一问");
    await waitFor(() => messages.value[1]?.status === "complete");
    await send("第二问");
    await waitFor(() => messages.value[3]?.status === "complete");
    expect(messages.value).toHaveLength(4);

    editMessage(messages.value[0]!.id, "第一问改");
    await waitFor(() => messages.value.length === 2 && messages.value[1]?.status === "complete");

    expect(messages.value).toHaveLength(2);
    expect(getMessageText(messages.value[0]!.content)).toBe("第一问改");
    expect(messages.value[1]!.role).toBe("assistant");
  });
});

/* ──────────────────────────────────────────────────────────────────────────
 * YdMessageActions — `< 2/3 >` 切换器
 * ────────────────────────────────────────────────────────────────────────── */

describe("YdMessageActions — 版本切换器", () => {
  const stubs = {
    YdIcon: { props: ["name"], template: "<span class='yd-icon-stub'>{{ name }}</span>" },
  };

  function mountActions(props: Record<string, unknown> = {}) {
    return mount(YdMessageActions, { props: { ...props }, global: { stubs } });
  }

  /** 切换器内的两个按钮（顺序：上一版 / 下一版） */
  function navButtons(wrapper: ReturnType<typeof mountActions>) {
    return wrapper.findAll(".yd-message-actions__versions button");
  }

  test("单版本（versionCount 缺省）不渲染切换器，既有消费方视觉零变化", () => {
    const wrapper = mountActions();
    expect(wrapper.find(".yd-message-actions__versions").exists()).toBe(false);
    expect(wrapper.findAll("button")).toHaveLength(2); // 仅复制 + 重新生成
  });

  test("versionCount = 1 也不渲染", () => {
    const wrapper = mountActions({ versionCount: 1, versionIndex: 0 });
    expect(wrapper.find(".yd-message-actions__versions").exists()).toBe(false);
  });

  test("多版本时渲染 `< 2/3 >`：计数、可访问名、按钮可用性", () => {
    const wrapper = mountActions({ versionCount: 3, versionIndex: 1 });

    const group = wrapper.find(".yd-message-actions__versions");
    expect(group.exists()).toBe(true);
    // 分组可访问名带当前 / 总数（两种语言下都含 `2/3`，避免绑定具体文案）
    expect(group.attributes("aria-label")).toContain("2/3");
    expect(wrapper.find(".yd-message-actions__version-label").text()).toBe("2/3");

    const buttons = navButtons(wrapper);
    expect(buttons).toHaveLength(2);
    // 中间版本：上一版 / 下一版都可用
    expect(buttons[0]!.attributes("disabled")).toBeUndefined();
    expect(buttons[1]!.attributes("disabled")).toBeUndefined();
  });

  test("首版禁用「上一版」，末版禁用「下一版」", () => {
    const first = mountActions({ versionCount: 3, versionIndex: 0 });
    expect(navButtons(first)[0]!.attributes("disabled")).toBeDefined();
    expect(navButtons(first)[1]!.attributes("disabled")).toBeUndefined();

    const last = mountActions({ versionCount: 3, versionIndex: 2 });
    expect(navButtons(last)[0]!.attributes("disabled")).toBeUndefined();
    expect(navButtons(last)[1]!.attributes("disabled")).toBeDefined();
  });

  test("点击派发 version-change（目标是下标，不是位移）", async () => {
    const wrapper = mountActions({ versionCount: 3, versionIndex: 1 });
    const buttons = navButtons(wrapper);

    await buttons[0]!.trigger("click");
    await buttons[1]!.trigger("click");

    expect(wrapper.emitted("version-change")).toEqual([[0], [2]]);
  });

  test("versionsDisabled 时两个按钮都禁用（流式中）", () => {
    const wrapper = mountActions({ versionCount: 3, versionIndex: 1, versionsDisabled: true });
    const buttons = navButtons(wrapper);
    expect(buttons[0]!.attributes("disabled")).toBeDefined();
    expect(buttons[1]!.attributes("disabled")).toBeDefined();
  });

  test("越界 versionIndex 被夹取，不出现 `4/3` 这类计数", () => {
    const over = mountActions({ versionCount: 3, versionIndex: 9 });
    expect(over.find(".yd-message-actions__version-label").text()).toBe("3/3");
    expect(navButtons(over)[1]!.attributes("disabled")).toBeDefined();

    const under = mountActions({ versionCount: 3, versionIndex: -4 });
    expect(under.find(".yd-message-actions__version-label").text()).toBe("1/3");
    expect(navButtons(under)[0]!.attributes("disabled")).toBeDefined();
  });
});

/* ──────────────────────────────────────────────────────────────────────────
 * YdChatPage — 接线
 * ────────────────────────────────────────────────────────────────────────── */

/**
 * 基础 stub 集合（**不含** `YdMessageActions`）。
 *
 * 需要断言「操作区真的渲染了 `< 2/3 >`」的用例走真实 `YdMessageActions`；
 * 只关心 chat-page 自身接线的用例用下面的 `pageStubs`（把它也 stub 掉，更轻）。
 */
const pageStubsBase = {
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
  YdAiLoader: true,
  YdAttachmentPreview: true,
  YdConversationSidebar: true,
  YdChatWelcome: true,
};

const pageStubs = { ...pageStubsBase, YdMessageActions: true };

/**
 * 从 stub 表里摘掉某项，让该组件走真实实现。
 *
 * ⚠️ 不要用 `stubs: { YdConversation: false }` 表达「不要 stub」——语义取决于
 * 测试库版本，容易被理解成「stub 成一个 false 组件」。显式删键没有歧义。
 */
function withoutStub(stubs: Record<string, unknown>, name: string): Record<string, unknown> {
  const next = { ...stubs };
  delete next[name];
  return next;
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("YdChatPage — 版本切换接线", () => {
  test("assistant 多版本：把版本信息传给 YdMessageActions，并把 version-change 转成 switch-version", async () => {
    const message = versionedMessage("a1", "assistant", ["第一版", "第二版"]);
    const wrapper = mount(YdChatPage, {
      props: { messages: [message] },
      global: { stubs: pageStubs },
    });

    const actions = wrapper.findComponent(YdMessageActions);
    expect(actions.props("versionCount")).toBe(2);
    expect(actions.props("versionIndex")).toBe(1);
    expect(actions.props("versionsDisabled")).toBe(false);

    await actions.vm.$emit("version-change", 0);
    expect(wrapper.emitted("switch-version")).toEqual([["a1", 0]]);
  });

  test("streaming 时把 versionsDisabled 置 true", () => {
    const message = versionedMessage("a1", "assistant", ["一", "二"]);
    const wrapper = mount(YdChatPage, {
      props: { messages: [message], streaming: true },
      global: { stubs: pageStubs },
    });
    expect(wrapper.findComponent(YdMessageActions).props("versionsDisabled")).toBe(true);
  });

  test("用户消息多版本：渲染紧凑切换器并派发 switch-version", async () => {
    const message = versionedMessage("u1", "user", ["原始提问", "改过的提问"]);
    const wrapper = mount(YdChatPage, {
      props: { messages: [message] },
      global: { stubs: pageStubs },
    });

    expect(wrapper.find(".yd-chat-page__version-count").text()).toBe("2/2");
    const navs = wrapper.findAll(".yd-chat-page__version-nav");
    expect(navs).toHaveLength(2);

    await navs[0]!.trigger("click");
    expect(wrapper.emitted("switch-version")).toEqual([["u1", 0]]);

    // 编辑入口仍在
    expect(wrapper.find(".yd-chat-page__edit-trigger").exists()).toBe(true);
  });

  test("用户消息单版本：不渲染切换器", () => {
    const wrapper = mount(YdChatPage, {
      props: {
        messages: [{ id: "u1", role: "user", content: "只有一版", status: "complete" }],
      },
      global: { stubs: pageStubs },
    });
    expect(wrapper.find(".yd-chat-page__version-count").exists()).toBe(false);
    expect(wrapper.findAll(".yd-chat-page__version-nav")).toHaveLength(0);
    expect(wrapper.find(".yd-chat-page__edit-trigger").exists()).toBe(true);
  });

  test("用户消息切换器在流式中禁用", () => {
    const message = versionedMessage("u1", "user", ["一", "二"]);
    const wrapper = mount(YdChatPage, {
      props: { messages: [message], streaming: true },
      global: { stubs: pageStubs },
    });
    const navs = wrapper.findAll(".yd-chat-page__version-nav");
    expect(navs[0]!.attributes("disabled")).toBeDefined();
    expect(navs[1]!.attributes("disabled")).toBeDefined();
  });

  test("每条消息带 data-message-id，供滚动锚定定位", () => {
    const wrapper = mount(YdChatPage, {
      props: {
        messages: [
          { id: "u1", role: "user", content: "问", status: "complete" },
          { id: "a1", role: "assistant", content: "答", status: "complete" },
        ],
      },
      global: { stubs: pageStubs },
    });
    expect(wrapper.find('[data-message-id="u1"]').exists()).toBe(true);
    expect(wrapper.find('[data-message-id="a1"]').exists()).toBe(true);
  });

  test("YdConversation 被替换成没有 preserveScroll 的实现时，切换依然派发事件", async () => {
    // 回归护栏：早期实现写成 `conversationRef.value?.preserveScroll(anchor, emit)`，
    // 可选链短路会让回调永不执行 —— 表现为「点了切换但什么都没发生」。
    const message = versionedMessage("a1", "assistant", ["一", "二"]);
    const wrapper = mount(YdChatPage, {
      props: { messages: [message] },
      global: { stubs: pageStubsBase },
    });
    await wrapper.findAll(".yd-message-actions__versions button")[0]!.trigger("click");
    expect(wrapper.emitted("switch-version")).toEqual([["a1", 0]]);
  });

  test("YdConversation 提供 preserveScroll 时，以消息根节点为锚点调用它", async () => {
    const preserveScroll = vi.fn(async (_anchor: HTMLElement | null, mutate: () => void) => {
      mutate();
      return 0;
    });
    const message = versionedMessage("a1", "assistant", ["一", "二"]);
    const wrapper = mount(YdChatPage, {
      props: { messages: [message] },
      global: {
        stubs: {
          ...pageStubsBase,
          YdConversation: {
            template: "<div><slot /></div>",
            methods: { followIfAtBottom: () => {}, scrollToBottom: () => {}, preserveScroll },
          },
        },
      },
    });

    await wrapper.findAll(".yd-message-actions__versions button")[0]!.trigger("click");

    expect(preserveScroll).toHaveBeenCalledTimes(1);
    const anchor = preserveScroll.mock.calls[0]![0] as HTMLElement;
    expect(anchor.getAttribute("data-message-id")).toBe("a1");
    expect(wrapper.emitted("switch-version")).toEqual([["a1", 0]]);
  });
});

/* ──────────────────────────────────────────────────────────────────────────
 * 滚动位置保持（R15 验收项）
 * ────────────────────────────────────────────────────────────────────────── */

describe("YdConversation.preserveScroll — 原地重排时锚定视口", () => {
  const noTransition = { global: { stubs: { transition: false } } };

  /** 挂载一个可滚动的会话容器，并给锚点可控的 getBoundingClientRect */
  function mountScrollable(scrollTop = 300) {
    const wrapper = mount(YdConversation, {
      ...noTransition,
      slots: { default: `<div class="anchor">anchor</div>` },
    });
    const el = wrapper.element as HTMLElement;
    Object.defineProperty(el, "scrollHeight", { value: 1000, configurable: true });
    Object.defineProperty(el, "clientHeight", { value: 200, configurable: true });
    Object.defineProperty(el, "scrollTop", {
      value: scrollTop,
      writable: true,
      configurable: true,
    });

    const anchor = wrapper.find(".anchor").element as HTMLElement;
    let top = 100;
    Object.defineProperty(anchor, "getBoundingClientRect", {
      value: () =>
        ({
          top,
          bottom: top + 40,
          left: 0,
          right: 0,
          width: 0,
          height: 40,
        }) as DOMRect,
      configurable: true,
    });

    const vm = wrapper.vm as unknown as {
      preserveScroll: (a: HTMLElement | null, m: () => void) => Promise<number>;
    };
    return { wrapper, el, anchor, vm, moveAnchor: (next: number) => (top = next) };
  }

  test("锚点上方内容变高 60px → scrollTop 同步 +60，锚点留在原处", async () => {
    const { el, anchor, vm, moveAnchor } = mountScrollable(300);
    let mutated = false;

    const delta = await vm.preserveScroll(anchor, () => {
      mutated = true;
      moveAnchor(160);
    });

    expect(mutated).toBe(true);
    expect(delta).toBe(60);
    expect(el.scrollTop).toBe(360);
  });

  test("锚点位置不变（高度变化在锚点下方）→ 不动 scrollTop", async () => {
    const { el, anchor, vm } = mountScrollable(300);
    const delta = await vm.preserveScroll(anchor, () => {});
    expect(delta).toBe(0);
    expect(el.scrollTop).toBe(300);
  });

  test("校正结果按可滚动范围夹取，不会滚出边界", async () => {
    // max = 1000 - 200 = 800；300 + 600 = 900 → 夹到 800
    const { el, anchor, vm, moveAnchor } = mountScrollable(300);
    const delta = await vm.preserveScroll(anchor, () => moveAnchor(700));
    expect(delta).toBe(600);
    expect(el.scrollTop).toBe(800);
  });

  test("锚点缺失 / 已卸载：仍然执行 mutate，只是不做校正", async () => {
    const { vm } = mountScrollable();
    let mutated = 0;
    expect(await vm.preserveScroll(null, () => (mutated += 1))).toBe(0);
    expect(mutated).toBe(1);

    const detached = document.createElement("div");
    expect(await vm.preserveScroll(detached, () => (mutated += 1))).toBe(0);
    expect(mutated).toBe(2);
  });

  test("真实挂载的 chat-page 也能走完整链路（无 stub 的 YdConversation）", async () => {
    const message = versionedMessage("a1", "assistant", ["短", "长得多的一版回答内容"]);
    const wrapper = mount(YdChatPage, {
      props: { messages: [message] },
      global: { stubs: withoutStub(pageStubsBase, "YdConversation") },
    });

    // 容器与锚点的几何在 happy-dom 下全为 0 → delta 恒为 0，不校正；
    // 这里只验证「切版本 → 事件 → 父级改数据 → 正文更新」这条链路不断。
    const navs = wrapper.findAll(".yd-message-actions__versions button");
    expect(navs).toHaveLength(2);
    await navs[0]!.trigger("click");
    expect(wrapper.emitted("switch-version")).toEqual([["a1", 0]]);

    await wrapper.setProps({
      messages: [versionedMessage("a1", "assistant", ["短", "长得多的一版回答内容"], 0)],
    });
    expect(wrapper.find(".yd-markdown-stub").text()).toBe("短");
  });
});
