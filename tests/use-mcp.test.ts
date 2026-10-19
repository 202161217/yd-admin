/**
 * useMcp 表征测试 — 验证 transport 抽象、连接状态、工具调用产出 AiToolCall。
 */
import { expect, test, describe, vi, afterEach } from "vite-plus/test";
import { useMcp, createFetchMcpTransport, type McpTransport } from "../src/composables/use-mcp";
import type { McpTool } from "../src/composables/use-mcp";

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

  /**
   * `McpTool.inputSchema` 是 `config-consumers` 基线里**有意保留**的例外
   * （判据：它是「外部协议载荷」，不是「我们承诺的行为」）。
   *
   * 本组用例给这条论证补上**实证**：字段来自 wire（`tools/list` 的响应体），
   * 且 transport 原样搬运、不被剥离 ⇒ 删掉它会让类型与真实载荷不符。
   */
  describe("McpTool.inputSchema（基线例外项的实证）", () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    /** 造一个返回固定 `tools/list` 响应的 fetch */
    function stubToolsList(tools: McpTool[]): void {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => ({
          json: async () => ({ jsonrpc: "2.0", id: 1, result: { tools } }),
        })),
      );
    }

    test("wire 下发的 inputSchema 原样保留到 McpTool", async () => {
      const schema = { type: "object", properties: { q: { type: "string" } } };
      stubToolsList([{ name: "search", description: "search docs", inputSchema: schema }]);

      const transport = createFetchMcpTransport({ url: "https://mcp.example.com" });
      const tools = await transport.listTools();

      expect(tools).toHaveLength(1);
      // 关键断言：字段既没被剥离、也没被改写
      expect(tools[0]!.inputSchema).toEqual(schema);
    });

    test("服务端不下发时该字段为 undefined（可选字段，不是我们编造的）", async () => {
      stubToolsList([{ name: "ping" }]);
      const tools = await createFetchMcpTransport({ url: "https://mcp.example.com" }).listTools();
      expect(tools[0]!.inputSchema).toBeUndefined();
    });

    test("经 useMcp 暴露给消费者后仍可读（删字段会破坏下游）", async () => {
      stubToolsList([{ name: "run", inputSchema: { type: "object" } }]);
      const mcp = useMcp({
        transport: createFetchMcpTransport({ url: "https://mcp.example.com" }),
      });
      await mcp.connect();
      expect(mcp.tools.value[0]!.inputSchema).toEqual({ type: "object" });
    });
  });
});
