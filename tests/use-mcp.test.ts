/**
 * useMcp 表征测试 — 验证 transport 抽象、连接状态、工具调用产出 AiToolCall。
 */
import { expect, test, describe } from "vite-plus/test";
import { useMcp, type McpTransport } from "../src/composables/use-mcp";

function fakeTransport(): McpTransport {
  return {
    connect: async () => {},
    listTools: async () => [
      { name: "search", description: "search docs" },
      { name: "run", description: "run cmd" },
    ],
    callTool: async (name, args) => ({ ok: true, name, args }),
    disconnect: () => {},
  };
}

describe("useMcp", () => {
  test("connect lists tools and flips status", async () => {
    const mcp = useMcp({ transport: fakeTransport() });
    await mcp.connect();
    expect(mcp.status.value).toBe("connected");
    expect(mcp.tools.value).toHaveLength(2);
  });

  test("callTool returns success AiToolCall", async () => {
    const mcp = useMcp({ transport: fakeTransport() });
    const call = await mcp.callTool("search", { q: "vue" });
    expect(call).toMatchObject({ name: "search", status: "success" });
    expect(call.output).toMatchObject({ name: "search", args: { q: "vue" } });
  });

  test("callTool without transport returns error call", async () => {
    const mcp = useMcp();
    const call = await mcp.callTool("x", {});
    expect(call.status).toBe("error");
  });
});
