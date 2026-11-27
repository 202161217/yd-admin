/**
 * useChatTools —— 工具调用生命周期接线层（I4 / W4-4）。
 *
 * 背景：use-chat 的 R14 审批协议（流内 tool_call → suspendForApproval →
 * approve/reject 决议 → resume 回灌）与 use-mcp 的本地工具调用（callTool）
 * 此前完全平行，消费方要手工桥接。本 composable 把「发现 → 调用 → 审批 →
 * 回灌」收拢为一个协议层：
 *
 * 1. `registerTool(name, executor)` 注册**本地执行器**（MCP 桥接即
 *    `registerTool(name, (args) => mcp.callTool(name, args))`；任何客户端
 *    侧工具同理）。
 * 2. `approve()` 批准当前挂起审批：若该工具名有本地执行器，先执行并把结果
 *    经 `chat.approve(toolCallId, result)` 回灌（use-chat 的 `result` 形参
 *    正是工具输出通道）；执行失败回灌 `{ error: message }`，让模型侧看到
 *    工具错误而非中断回合。无执行器则原样透传（服务端执行的常规路径）。
 * 3. `reject(reason)` 透传拒绝。
 *
 * 设计约束：只依赖 `UseChatReturn` 的三个成员（approve/reject/pendingInterrupt），
 * 不持有 use-chat 内部状态；执行器映射在 composable 实例内（每会话一份）。
 */
import { computed, ref, type ComputedRef } from "vue";
import type { UseChatReturn } from "./use-chat";

// 返回 `unknown` 即可覆盖同步值与 Promise（`unknown` 吸收 `Promise<unknown>`，
// 写成联合类型会被 lint 判为冗余）；调用侧一律 `await`，两种形态同一处理。
export type ChatToolExecutor = (args: Record<string, unknown> | string | undefined) => unknown;

export interface UseChatToolsOptions {
  /** useChat 返回值的审批相关切片 */
  chat: Pick<UseChatReturn, "approve" | "reject" | "pendingInterrupt">;
}

export interface UseChatToolsReturn {
  /** 注册本地工具执行器（同名覆盖） */
  registerTool: (name: string, executor: ChatToolExecutor) => void;
  unregisterTool: (name: string) => void;
  hasTool: (name: string) => boolean;
  /** 已注册工具名清单（MCP 面板等 UI 消费） */
  toolNames: ComputedRef<string[]>;
  /**
   * 批准当前挂起审批。有本地执行器时先执行（结果回灌 `result`，失败回灌
   * `{ error }`）；无执行器直接透传。无挂起审批时为 no-op。
   */
  approve: () => Promise<void>;
  /** 拒绝当前挂起审批（透传 reason）；无挂起时 no-op */
  reject: (reason?: string) => void;
  /** 当前挂起审批（透传自 use-chat，供审批 UI 直接消费） */
  pendingInterrupt: UseChatReturn["pendingInterrupt"];
}

export function useChatTools(options: UseChatToolsOptions): UseChatToolsReturn {
  const { chat } = options;
  const executors = new Map<string, ChatToolExecutor>();
  /** 响应式版本号：驱动 toolNames 重算（Map 本身非响应式） */
  const registryVersion = ref(0);

  function registerTool(name: string, executor: ChatToolExecutor): void {
    executors.set(name, executor);
    registryVersion.value += 1;
  }

  function unregisterTool(name: string): void {
    executors.delete(name);
    registryVersion.value += 1;
  }

  function hasTool(name: string): boolean {
    return executors.has(name);
  }

  const toolNames = computed(() => {
    void registryVersion.value;
    return [...executors.keys()];
  });

  /**
   * 正在执行中的 `toolCallId`。
   *
   * ⚠️ `pendingInterrupt` 在执行器跑完之前**一直是挂起的**（只有 `chat.approve()`
   * 才会清它），所以「按钮是否可点」在执行期间照旧为真。实测连点两次：
   * `executor` 调用 **2 次**、`chat.approve` 回灌 **2 次** —— 对 MCP 写操作
   * （发信、下单、删文件）就是**同一动作执行两遍**，消费者完全没有防护。
   * 失败路径同理：连点会回灌两条 `{ error }`。
   *
   * 用 toolCallId 而不是布尔值：执行期间若挂起项被换成下一条审批，新的审批
   * 仍应能正常批准（按 id 比对，不误伤）。
   */
  const approvingIds = new Set<string>();

  async function approve(): Promise<void> {
    const pending = chat.pendingInterrupt.value;
    if (!pending) return;
    // 同一条审批已在执行 ⇒ 忽略重复点击（见 approvingIds 注释）
    if (approvingIds.has(pending.toolCallId)) return;
    const executor = executors.get(pending.toolName);
    if (!executor) {
      chat.approve(pending.toolCallId);
      return;
    }
    approvingIds.add(pending.toolCallId);
    let result: unknown;
    try {
      result = await executor(pending.arguments);
    } catch (err) {
      // 工具执行失败作为工具输出回灌（模型可见的错误语义），而不是中断回合
      result = { error: err instanceof Error ? err.message : String(err) };
    } finally {
      approvingIds.delete(pending.toolCallId);
    }
    chat.approve(pending.toolCallId, result);
  }

  function reject(reason?: string): void {
    const pending = chat.pendingInterrupt.value;
    if (!pending) return;
    chat.reject(pending.toolCallId, reason);
  }

  return {
    registerTool,
    unregisterTool,
    hasTool,
    toolNames,
    approve,
    reject,
    pendingInterrupt: chat.pendingInterrupt,
  };
}
