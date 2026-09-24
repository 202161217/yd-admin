/**
 * AI 会话类型层（R16）测试。
 *
 * 覆盖三块：入库前清洗（`sanitize*`）、序列化往返（`serialize*` / `parse*`）、
 * 容错解析（损坏数据 / 版本不符 / 缺字段）。
 *
 * 这里刻意**不用快照测试**：本库没有 vitest 快照先例（需维护独立快照文件、
 * CI 首次运行必然失败），改用对结构的显式断言，理由同 `use-chat-versions.test.ts`。
 */
import { describe, test, expect } from "vite-plus/test";
import type { AiChatMessage } from "../src/types/ai-message";
import {
  AI_CHAT_SESSION_FORMAT,
  AI_CHAT_SESSION_TITLE_MAX,
  AI_CHAT_SESSION_VERSION,
  createChatSession,
  deriveSessionTitle,
  isEphemeralUrl,
  parseChatSnapshot,
  parseChatSessions,
  sanitizeAttachmentUrl,
  sanitizeMessageForStorage,
  sanitizeSessionForStorage,
  serializeChatSnapshot,
  serializeChatSessions,
} from "../src/types/ai-session";

function msg(overrides: Partial<AiChatMessage> = {}): AiChatMessage {
  return { id: "m1", role: "user", content: "你好", ...overrides };
}

describe("ai-session / createChatSession", () => {
  test("默认生成非空 id、空标题、空消息，两个时间戳相等", () => {
    const session = createChatSession();
    // `createAiChatId()` 在 crypto.randomUUID 可用时直接返回 UUID（不带前缀），
    // 只有降级路径才会用上 "session" 前缀——这里只断言「确实生成了 id」。
    expect(typeof session.id).toBe("string");
    expect(session.id.length).toBeGreaterThan(0);
    expect(session.title).toBe("");
    expect(session.messages).toEqual([]);
    expect(session.createdAt).toBe(session.updatedAt);
  });

  test("overrides 覆盖默认值（导入时需要固定 id 与时间戳）", () => {
    const session = createChatSession({ id: "fixed", title: "标题", createdAt: 1, updatedAt: 2 });
    expect(session.id).toBe("fixed");
    expect(session.title).toBe("标题");
    expect(session.createdAt).toBe(1);
    expect(session.updatedAt).toBe(2);
  });

  test("两次创建 id 不同", () => {
    expect(createChatSession().id).not.toBe(createChatSession().id);
  });
});

describe("ai-session / deriveSessionTitle", () => {
  test("取首条 user 消息的文本", () => {
    const messages = [
      msg({ id: "s", role: "system", content: "你是助手" }),
      msg({ id: "u", role: "user", content: "帮我写个函数" }),
      msg({ id: "a", role: "assistant", content: "好的" }),
    ];
    expect(deriveSessionTitle(messages)).toBe("帮我写个函数");
  });

  test("压缩空白（换行 / 连续空格归一为单空格）", () => {
    expect(deriveSessionTitle([msg({ content: "第一行\n\n  第二行\t第三行" })])).toBe(
      "第一行 第二行 第三行",
    );
  });

  test("超长截断并加省略号", () => {
    const long = "啊".repeat(AI_CHAT_SESSION_TITLE_MAX + 10);
    const title = deriveSessionTitle([msg({ content: long })]);
    expect(title).toBe(`${"啊".repeat(AI_CHAT_SESSION_TITLE_MAX)}…`);
    expect(title.length).toBe(AI_CHAT_SESSION_TITLE_MAX + 1);
  });

  test("刚好等于上限时不截断", () => {
    const exact = "啊".repeat(AI_CHAT_SESSION_TITLE_MAX);
    expect(deriveSessionTitle([msg({ content: exact })])).toBe(exact);
  });

  test("没有 user 消息 → fallback", () => {
    expect(deriveSessionTitle([msg({ role: "assistant", content: "你好" })], "新会话")).toBe(
      "新会话",
    );
  });

  test("user 消息文本为空 → fallback（不是空标题）", () => {
    expect(deriveSessionTitle([msg({ content: "   " })], "新会话")).toBe("新会话");
  });

  test("图片分片消息取不到文本 → fallback", () => {
    const messages = [msg({ content: [{ type: "image", url: "blob:x" }] })];
    expect(deriveSessionTitle(messages, "新会话")).toBe("新会话");
  });
});

describe("ai-session / isEphemeralUrl", () => {
  test.each([
    ["blob:http://localhost/abc", true],
    ["data:image/png;base64,AAA", true],
    ["https://example.com/a.png", false],
    ["http://example.com/a.png", false],
    ["/relative/a.png", false],
    [undefined, false],
    ["", false],
  ])("%s → %s", (url, expected) => {
    expect(isEphemeralUrl(url as string | undefined)).toBe(expected);
  });
});

describe("ai-session / sanitizeAttachmentUrl", () => {
  test("blob: 保留原串 + 标记失效（串短，留着便于排查）", () => {
    expect(sanitizeAttachmentUrl("blob:http://localhost/abc")).toEqual({
      url: "blob:http://localhost/abc",
      expired: true,
    });
  });

  test("data: 剥掉 url + 标记失效（体积可达数 MB）", () => {
    expect(sanitizeAttachmentUrl("data:image/png;base64,AAAA")).toEqual({
      url: undefined,
      expired: true,
    });
  });

  test("http(s) 原样保留且不标记", () => {
    expect(sanitizeAttachmentUrl("https://example.com/a.png")).toEqual({
      url: "https://example.com/a.png",
      expired: false,
    });
  });

  test("无 url 不标记", () => {
    expect(sanitizeAttachmentUrl(undefined)).toEqual({ url: undefined, expired: false });
  });
});

describe("ai-session / sanitizeMessageForStorage", () => {
  test("剥掉 interrupt（审批挂起点是运行时状态）", () => {
    const source = msg({
      status: "streaming",
      interrupt: { toolCallId: "t1", toolName: "search" },
    });
    const cleaned = sanitizeMessageForStorage(source);
    expect(cleaned.interrupt).toBeUndefined();
    expect("interrupt" in cleaned).toBe(false);
  });

  test.each([["pending"], ["streaming"]] as const)(
    "%s 落成 aborted（流已断，恢复后不可能继续）",
    (status) => {
      expect(sanitizeMessageForStorage(msg({ status })).status).toBe("aborted");
    },
  );

  test.each([["complete"], ["error"], ["aborted"]] as const)("终态 %s 保持不变", (status) => {
    expect(sanitizeMessageForStorage(msg({ status })).status).toBe(status);
  });

  test("不修改入参（纯函数）", () => {
    const source = msg({ status: "streaming", interrupt: { toolCallId: "t", toolName: "x" } });
    sanitizeMessageForStorage(source);
    expect(source.status).toBe("streaming");
    expect(source.interrupt).toEqual({ toolCallId: "t", toolName: "x" });
  });

  test("content 里的 image 分片：blob 保留 url 并标记", () => {
    const cleaned = sanitizeMessageForStorage(
      msg({ content: [{ type: "image", url: "blob:http://x/1" }] }),
    );
    expect(cleaned.content).toEqual([{ type: "image", url: "blob:http://x/1", expired: true }]);
  });

  test("content 里的 image 分片：data 落成空串（url 是必填字段）", () => {
    const cleaned = sanitizeMessageForStorage(
      msg({ content: [{ type: "image", url: "data:image/png;base64,AAAA" }] }),
    );
    expect(cleaned.content).toEqual([{ type: "image", url: "", expired: true }]);
  });

  test("content 里的 file 分片：blob 标记失效", () => {
    const cleaned = sanitizeMessageForStorage(
      msg({ content: [{ type: "file", name: "a.pdf", url: "blob:http://x/2" }] }),
    );
    expect(cleaned.content).toEqual([
      { type: "file", name: "a.pdf", url: "blob:http://x/2", expired: true },
    ]);
  });

  test("text 分片与服务端 url 原样保留（返回原引用，不做无谓拷贝）", () => {
    const textPart = { type: "text" as const, text: "hi" };
    const imagePart = { type: "image" as const, url: "https://x/a.png" };
    const cleaned = sanitizeMessageForStorage(msg({ content: [textPart, imagePart] }));
    const parts = cleaned.content as unknown[];
    expect(parts[0]).toBe(textPart);
    expect(parts[1]).toBe(imagePart);
  });

  test("files 派生字段同样标记失效", () => {
    const cleaned = sanitizeMessageForStorage(
      msg({ files: [{ name: "a.pdf", url: "blob:http://x/3" }, { name: "b.pdf" }] }),
    );
    expect(cleaned.files).toEqual([
      { name: "a.pdf", url: "blob:http://x/3", expired: true },
      { name: "b.pdf" },
    ]);
  });

  test("versions 里每个版本的 content / files 都要清洗", () => {
    const cleaned = sanitizeMessageForStorage(
      msg({
        content: "当前版",
        versions: [
          {
            id: "v1",
            content: [{ type: "image", url: "blob:http://x/old" }],
            files: [{ name: "old.pdf", url: "blob:http://x/old.pdf" }],
          },
          { id: "v2", content: "第二版" },
        ],
        activeVersion: 0,
      }),
    );
    expect(cleaned.versions?.[0]?.content).toEqual([
      { type: "image", url: "blob:http://x/old", expired: true },
    ]);
    expect(cleaned.versions?.[0]?.files).toEqual([
      { name: "old.pdf", url: "blob:http://x/old.pdf", expired: true },
    ]);
    expect(cleaned.versions?.[1]?.content).toBe("第二版");
  });

  test("没有 versions / files 时不凭空造出字段", () => {
    const cleaned = sanitizeMessageForStorage(msg());
    expect(cleaned.versions).toBeUndefined();
    expect(cleaned.files).toBeUndefined();
  });
});

describe("ai-session / sanitizeSessionForStorage", () => {
  test("逐条消息清洗且保留会话元信息", () => {
    const session = createChatSession({
      id: "s1",
      title: "标题",
      createdAt: 10,
      updatedAt: 20,
      messages: [msg({ id: "a", status: "streaming" }), msg({ id: "b", status: "complete" })],
    });
    const cleaned = sanitizeSessionForStorage(session);
    expect(cleaned.id).toBe("s1");
    expect(cleaned.title).toBe("标题");
    expect(cleaned.createdAt).toBe(10);
    expect(cleaned.messages.map((m) => m.status)).toEqual(["aborted", "complete"]);
  });
});

describe("ai-session / serializeChatSessions ↔ parseChatSessions 往返", () => {
  const session = createChatSession({
    id: "s1",
    title: "会话",
    createdAt: 1,
    updatedAt: 2,
    messages: [
      msg({ id: "m1", content: "问题" }),
      msg({ id: "m2", role: "assistant", content: "回答" }),
    ],
  });

  test("往返后会话内容一致", () => {
    const result = parseChatSessions(serializeChatSessions([session], 123));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sessions).toHaveLength(1);
    expect(result.sessions[0]).toEqual(session);
  });

  test("导出文件带格式标识 / 版本 / 导出时刻", () => {
    const parsed = JSON.parse(serializeChatSessions([session], 456)) as Record<string, unknown>;
    expect(parsed.format).toBe(AI_CHAT_SESSION_FORMAT);
    expect(parsed.version).toBe(AI_CHAT_SESSION_VERSION);
    expect(parsed.exportedAt).toBe(456);
  });

  test("导出前会清洗：运行时状态不进文件", () => {
    const dirty = createChatSession({
      id: "dirty",
      messages: [msg({ status: "streaming", interrupt: { toolCallId: "t", toolName: "x" } })],
    });
    const result = parseChatSessions(serializeChatSessions([dirty]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sessions[0]?.messages[0]?.status).toBe("aborted");
    expect(result.sessions[0]?.messages[0]?.interrupt).toBeUndefined();
  });

  test("空会话列表往返为空数组", () => {
    const result = parseChatSessions(serializeChatSessions([]));
    expect(result).toEqual({ ok: true, sessions: [] });
  });
});

describe("ai-session / parseChatSessions 容错", () => {
  test("非法 JSON → invalid-json", () => {
    expect(parseChatSessions("{不是 json")).toEqual({ ok: false, error: "invalid-json" });
  });

  test("非对象（数组 / 字面量）→ invalid-shape", () => {
    expect(parseChatSessions("[1,2]")).toEqual({ ok: false, error: "invalid-shape" });
    expect(parseChatSessions("42")).toEqual({ ok: false, error: "invalid-shape" });
    expect(parseChatSessions("null")).toEqual({ ok: false, error: "invalid-shape" });
  });

  test("format 不符 → format-mismatch（防止把任意 JSON 当会话吞下）", () => {
    const payload = JSON.stringify({ format: "other", version: 1, sessions: [] });
    expect(parseChatSessions(payload)).toEqual({ ok: false, error: "format-mismatch" });
  });

  test("缺 format → format-mismatch", () => {
    expect(parseChatSessions(JSON.stringify({ version: 1, sessions: [] }))).toEqual({
      ok: false,
      error: "format-mismatch",
    });
  });

  test("版本比当前新 → version-unsupported（新客户端写的数据不敢读）", () => {
    const payload = JSON.stringify({
      format: AI_CHAT_SESSION_FORMAT,
      version: AI_CHAT_SESSION_VERSION + 1,
      sessions: [],
    });
    expect(parseChatSessions(payload)).toEqual({ ok: false, error: "version-unsupported" });
  });

  test("版本缺失 / 非数字 → version-unsupported", () => {
    const base = { format: AI_CHAT_SESSION_FORMAT, sessions: [] };
    expect(parseChatSessions(JSON.stringify(base))).toEqual({
      ok: false,
      error: "version-unsupported",
    });
    expect(parseChatSessions(JSON.stringify({ ...base, version: "1" }))).toEqual({
      ok: false,
      error: "version-unsupported",
    });
  });

  test("更低版本被接受（逐字段兜底补齐）", () => {
    const payload = JSON.stringify({
      format: AI_CHAT_SESSION_FORMAT,
      version: AI_CHAT_SESSION_VERSION - 1,
      sessions: [{ id: "s1", messages: [] }],
    });
    const result = parseChatSessions(payload);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sessions[0]?.title).toBe("");
    expect(typeof result.sessions[0]?.createdAt).toBe("number");
  });

  test("sessions 不是数组 → invalid-shape", () => {
    const payload = JSON.stringify({
      format: AI_CHAT_SESSION_FORMAT,
      version: AI_CHAT_SESSION_VERSION,
      sessions: "nope",
    });
    expect(parseChatSessions(payload)).toEqual({ ok: false, error: "invalid-shape" });
  });

  test("缺 id 的会话被丢弃，其余保留", () => {
    const payload = JSON.stringify({
      format: AI_CHAT_SESSION_FORMAT,
      version: AI_CHAT_SESSION_VERSION,
      sessions: [{ title: "没有 id" }, { id: "keep", title: "保留" }],
    });
    const result = parseChatSessions(payload);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sessions.map((s) => s.id)).toEqual(["keep"]);
  });

  test("会话缺元信息字段时补默认值（不整条丢弃）", () => {
    const payload = JSON.stringify({
      format: AI_CHAT_SESSION_FORMAT,
      version: AI_CHAT_SESSION_VERSION,
      sessions: [{ id: "s1" }],
    });
    const result = parseChatSessions(payload);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const session = result.sessions[0];
    expect(session?.messages).toEqual([]);
    expect(session?.title).toBe("");
    expect(typeof session?.updatedAt).toBe("number");
  });

  test("messages 里不合格的条目被过滤", () => {
    const payload = JSON.stringify({
      format: AI_CHAT_SESSION_FORMAT,
      version: AI_CHAT_SESSION_VERSION,
      sessions: [
        {
          id: "s1",
          messages: [
            { id: "ok", role: "user", content: "hi" },
            { role: "user", content: "缺 id" },
            { id: "bad-role", role: "wizard", content: "x" },
            "字符串不是消息",
            null,
          ],
        },
      ],
    });
    const result = parseChatSessions(payload);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sessions[0]?.messages.map((m) => m.id)).toEqual(["ok"]);
  });

  test("messages 不是数组时落成空数组", () => {
    const payload = JSON.stringify({
      format: AI_CHAT_SESSION_FORMAT,
      version: AI_CHAT_SESSION_VERSION,
      sessions: [{ id: "s1", messages: "nope" }],
    });
    const result = parseChatSessions(payload);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sessions[0]?.messages).toEqual([]);
  });

  test("直接传对象也可（导入路径传字符串，恢复路径传对象）", () => {
    const result = parseChatSessions({
      format: AI_CHAT_SESSION_FORMAT,
      version: AI_CHAT_SESSION_VERSION,
      sessions: [{ id: "s1", messages: [] }],
    });
    expect(result.ok).toBe(true);
  });
});

describe("ai-session / 快照（serializeChatSnapshot ↔ parseChatSnapshot）", () => {
  const sessions = [createChatSession({ id: "s1", title: "A" }), createChatSession({ id: "s2" })];

  test("往返保留 activeId", () => {
    const result = parseChatSnapshot(serializeChatSnapshot(sessions, "s2", 999));
    expect(result).toEqual({ ok: true, sessions, activeId: "s2" });
  });

  test("activeId 缺失时落成空串", () => {
    const payload = JSON.stringify({
      format: AI_CHAT_SESSION_FORMAT,
      version: AI_CHAT_SESSION_VERSION,
      sessions: [],
    });
    const result = parseChatSnapshot(payload);
    expect(result).toEqual({ ok: true, sessions: [], activeId: "" });
  });

  test("快照解析失败的原因码与导出文件一致", () => {
    expect(parseChatSnapshot("{")).toEqual({ ok: false, error: "invalid-json" });
    expect(parseChatSnapshot(JSON.stringify({ format: "x" }))).toEqual({
      ok: false,
      error: "format-mismatch",
    });
  });

  test("持久化路径：直接传对象（secure-storage 解密后就是对象）", () => {
    const snapshot = {
      format: AI_CHAT_SESSION_FORMAT,
      version: AI_CHAT_SESSION_VERSION,
      exportedAt: 1,
      activeId: "s1",
      sessions: [{ id: "s1", messages: [] }],
    };
    const result = parseChatSnapshot(snapshot);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.activeId).toBe("s1");
  });
});
