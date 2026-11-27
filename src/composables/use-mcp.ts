import { getCurrentInstance, onUnmounted, ref, type Ref } from "vue";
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

/**
 * ⚠️ 四个 ref 字段必须写成显式 `Ref<T>`，不能用 `ReturnType<typeof ref<T>>`：
 * `ref` 是重载函数，`ReturnType` 只取到**最后一个**重载
 * （`ref<T = any>(): Ref<T | undefined>`），于是每个字段都凭空多出 `undefined`
 * —— `tools.value` 变成 `McpTool[] | undefined`，消费者被迫写 `?.length`。
 * 同库 `use-voice.ts` 的头注记录过同一条坑。
 */
export interface UseMcpReturn {
  status: Ref<"disconnected" | "connecting" | "connected" | "error">;
  tools: Ref<McpTool[]>;
  error: Ref<string | null>;
  transport: Ref<McpTransport | null>;
  connect: (t?: McpTransport) => Promise<void>;
  callTool: (name: string, args: Record<string, unknown>) => Promise<AiToolCall>;
  disconnect: () => void;
}

export function useMcp(options: UseMcpOptions = {}): UseMcpReturn {
  const status = ref<"disconnected" | "connecting" | "connected" | "error">("disconnected");
  const tools = ref<McpTool[]>([]);
  const error = ref<string | null>(null);
  const transport = ref<McpTransport | null>(options.transport ?? null);

  /**
   * 连接代次 —— `connect()` / `disconnect()` 每次调用都自增。
   *
   * ⚠️ 没有它时实测两处静默错误：① 用户在 `connecting` 期间调 `disconnect()`，
   * 早已在飞的 `connect()` 仍会写回 `status = "connected"` —— **断开后自己复活**，
   * `tools` 也被填上；② 连续两次 `connect()`，慢的那次（旧 transport）后返回会
   * 覆盖快的那次的 `tools`，而 `status` 两次都写 `connected`，看不出错。
   * 消费侧典型触发：切换 MCP 服务器地址、在连接中转去点「断开」。
   */
  let connectSeq = 0;

  async function connect(t?: McpTransport) {
    const tp = t ?? transport.value;
    if (!tp) {
      error.value = "no_transport";
      status.value = "error";
      return;
    }
    const seq = ++connectSeq;
    transport.value = tp;
    status.value = "connecting";
    try {
      await tp.connect();
      const list = await tp.listTools();
      // 期间被 disconnect / 更晚的 connect 取代 ⇒ 结果作废，不写任何状态
      if (seq !== connectSeq) return;
      tools.value = list;
      status.value = "connected";
    } catch (e) {
      if (seq !== connectSeq) return;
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
    // 代次自增：在飞的 connect 结果一律作废（否则断开后会被写回 connected）
    connectSeq++;
    transport.value?.disconnect();
    status.value = "disconnected";
  }

  if (getCurrentInstance()) {
    onUnmounted(() => disconnect());
  }

  return { status, tools, error, transport, connect, callTool, disconnect };
}
