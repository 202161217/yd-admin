import { getCurrentInstance, onUnmounted, ref } from "vue";
import type { AiToolCall } from "./use-chat";

/**
 * MCP 工具调用组合式。
 *
 * 通过轻量 `McpTransport` 抽象接入任意 MCP 服务端（默认提供基于
 * JSON-RPC 2.0 的 `fetch` transport，不捆绑官方 SDK；允许外部传入 client）。
 * 产出 `AiToolCall` 结构与 `use-chat` 兼容，可直接并入消息的工具调用列表。
 */
export interface McpTool {
  name: string;
  description?: string;
  /**
   * 工具入参的 JSON Schema
   *
   * @remarks **数据形状字段，不是配置开关** —— 由 MCP 服务端在 `tools/list` 里下发，
   * 内置 UI 不消费它，但删掉会让类型与真实载荷不符（消费者读 `tool.inputSchema` 会报错）。
   * 同类「外部协议载荷字段」是本守卫的已知例外，故留在基线里（`McpTool.inputSchema`）。
   */
  inputSchema?: unknown;
}

export interface McpTransport {
  connect(): Promise<void>;
  listTools(): Promise<McpTool[]>;
  callTool(name: string, args: Record<string, unknown>): Promise<unknown>;
  disconnect(): void;
}

export interface FetchMcpTransportOptions {
  url: string;
  headers?: Record<string, string>;
}

/** 默认 transport：基于 fetch 的 JSON-RPC 2.0（兼容 MCP HTTP 协议）。 */
export function createFetchMcpTransport(opts: FetchMcpTransportOptions): McpTransport {
  /**
   * 发一次 JSON-RPC 请求。
   *
   * `result` 的形状由 `method` 决定（`tools/list` 返回 `{ tools }`、
   * `tools/call` 返回 `{ content }`），故用泛型由调用点声明，
   * **不用 `any`** —— `any` 会让 `.tools` / `.content` 的拼写错误静默通过。
   */
  // JSON-RPC 请求 id 自增（此前恒为 1——每次调用独立 fetch 不会错配，
  // 但不符合 JSON-RPC 2.0 规范，调试工具也无法按 id 关联请求/响应）
  let nextRequestId = 1;

  async function rpc<T = unknown>(method: string, params?: unknown): Promise<T> {
    const res = await fetch(opts.url, {
      method: "POST",
      headers: { "content-type": "application/json", ...opts.headers },
      body: JSON.stringify({ jsonrpc: "2.0", id: nextRequestId++, method, params }),
    });
    const data = (await res.json()) as { result?: T; error?: { message?: string } };
    if (data.error) throw new Error(String(data.error.message ?? "mcp_error"));
    return data.result as T;
  }
  return {
    connect: async () => {},
    listTools: async () => (await rpc<{ tools?: McpTool[] }>("tools/list", {})).tools ?? [],
    callTool: async (name, args) =>
      (await rpc<{ content?: unknown }>("tools/call", { name, arguments: args })).content,
    disconnect: () => {},
  };
}

export interface UseMcpOptions {
  transport?: McpTransport;
}

export interface UseMcpReturn {
  status: ReturnType<typeof ref<"disconnected" | "connecting" | "connected" | "error">>;
  tools: ReturnType<typeof ref<McpTool[]>>;
  error: ReturnType<typeof ref<string | null>>;
  transport: ReturnType<typeof ref<McpTransport | null>>;
  connect: (t?: McpTransport) => Promise<void>;
  callTool: (name: string, args: Record<string, unknown>) => Promise<AiToolCall>;
  disconnect: () => void;
}

export function useMcp(options: UseMcpOptions = {}): UseMcpReturn {
  const status = ref<"disconnected" | "connecting" | "connected" | "error">("disconnected");
  const tools = ref<McpTool[]>([]);
  const error = ref<string | null>(null);
  const transport = ref<McpTransport | null>(options.transport ?? null);

  async function connect(t?: McpTransport) {
    const tp = t ?? transport.value;
    if (!tp) {
      error.value = "no_transport";
      status.value = "error";
      return;
    }
    transport.value = tp;
    status.value = "connecting";
    try {
      await tp.connect();
      tools.value = await tp.listTools();
      status.value = "connected";
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e);
      status.value = "error";
    }
  }

  async function callTool(name: string, args: Record<string, unknown>): Promise<AiToolCall> {
    const tp = transport.value;
    if (!tp) return { name, arguments: args, status: "error", output: "no_transport" };
    try {
      const output = await tp.callTool(name, args);
      return { name, arguments: args, output, status: "success" };
    } catch (e) {
      return {
        name,
        arguments: args,
        status: "error",
        output: e instanceof Error ? e.message : String(e),
      };
    }
  }

  function disconnect() {
    transport.value?.disconnect();
    status.value = "disconnected";
  }

  if (getCurrentInstance()) {
    onUnmounted(() => disconnect());
  }

  return { status, tools, error, transport, connect, callTool, disconnect };
}
