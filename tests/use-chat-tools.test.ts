/**
 * useChatTools 工具调用生命周期接线测试（I4 / W4-4）。
 *
 * 用假 chat 切片驱动：approve/reject 记录调用入参，pendingInterrupt 手动置位。
 * MCP 桥接场景 = registerTool(name, mcp.callTool) 的等价形态。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";
import { useChatTools } from "../src/composables/use-chat-tools";
import type { AiMessageInterrupt } from "../src/types/ai-message";

function makeChat() {
  const pendingInterrupt = ref<AiMessageInterrupt | null>(null);
  const approved = vi.fn<(id?: string, result?: unknown) => void>();
  const rejected = vi.fn<(id?: string, reason?: string) => void>();
  return {
    pendingInterrupt,
    approved,
    rejected,
    approve: (id?: string, result?: unknown) => {
      approved(id, result);
      pendingInterrupt.value = null;
    },
    reject: (id?: string, reason?: string) => {
      rejected(id, reason);
      pendingInterrupt.value = null;
    },
  };
}

const PENDING: AiMessageInterrupt = {
  toolCallId: "tc-1",
  toolName: "search",
  arguments: { q: "vue" },
};

describe("useChatTools", () => {
  test("无挂起审批时 approve/reject 均为 no-op", async () => {
    const chat = makeChat();
    const tools = useChatTools({ chat });
    await tools.approve();
    tools.reject("nope");
    expect(chat.approved).not.toHaveBeenCalled();
    expect(chat.rejected).not.toHaveBeenCalled();
  });

  test("已注册执行器：approve 先执行并把结果回灌 result", async () => {
    const chat = makeChat();
    chat.pendingInterrupt.value = PENDING;
    const executor = vi.fn(() => "3 results");
    const tools = useChatTools({ chat });
    tools.registerTool("search", executor);

    await tools.approve();
    expect(executor).toHaveBeenCalledWith({ q: "vue" });
    expect(chat.approved).toHaveBeenCalledWith("tc-1", "3 results");
    expect(chat.rejected).not.toHaveBeenCalled();
  });

  test("执行器抛错：回灌 { error } 而不是中断回合", async () => {
    const chat = makeChat();
    chat.pendingInterrupt.value = PENDING;
    const tools = useChatTools({ chat });
    tools.registerTool("search", () => {
      throw new Error("mcp transport down");
    });

    await tools.approve();
    expect(chat.approved).toHaveBeenCalledWith("tc-1", {
      error: "mcp transport down",
    });
  });

  test("未注册执行器的工具：approve 原样透传（服务端执行路径）", async () => {
    const chat = makeChat();
    chat.pendingInterrupt.value = PENDING;
    const tools = useChatTools({ chat });
    tools.registerTool("other", () => "x");

    await tools.approve();
    expect(chat.approved).toHaveBeenCalledWith("tc-1", undefined);
  });

  test("reject 透传 toolCallId 与 reason", () => {
    const chat = makeChat();
    chat.pendingInterrupt.value = PENDING;
    const tools = useChatTools({ chat });
    tools.reject("不合规");
    expect(chat.rejected).toHaveBeenCalledWith("tc-1", "不合规");
  });

  test("注册表响应式：toolNames 随 register/unregister 更新", () => {
    const chat = makeChat();
    const tools = useChatTools({ chat });
    expect(tools.toolNames.value).toEqual([]);
    tools.registerTool("search", () => 1);
    expect(tools.toolNames.value).toEqual(["search"]);
    expect(tools.hasTool("search")).toBe(true);
    tools.unregisterTool("search");
    expect(tools.hasTool("search")).toBe(false);
    expect(tools.toolNames.value).toEqual([]);
  });

  test("MCP 桥接形态：registerTool(name, callTool) 端到端", async () => {
    const chat = makeChat();
    chat.pendingInterrupt.value = {
      toolCallId: "tc-2",
      toolName: "mcp__fs__read",
      arguments: { path: "/a.ts" },
    };
    // useMcp.callTool 的等价桩：异步返回 MCP content
    const callTool = vi.fn(async (name: string, args: unknown) => ({
      tool: name,
      content: [{ type: "text", text: `read ${JSON.stringify(args)}` }],
    }));
    const tools = useChatTools({ chat });
    tools.registerTool("mcp__fs__read", (args) => callTool("fs_read", args));

    await tools.approve();
    expect(callTool).toHaveBeenCalledWith("fs_read", { path: "/a.ts" });
    expect(chat.approved).toHaveBeenCalledWith("tc-2", {
      tool: "fs_read",
      content: [{ type: "text", text: 'read {"path":"/a.ts"}' }],
    });
  });
});
