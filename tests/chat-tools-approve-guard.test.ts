/**
 * `useChatTools.approve()` 的重复执行防护。
 *
 * `pendingInterrupt` 在执行器跑完之前一直是挂起的（只有 `chat.approve()` 清它），
 * 所以审批按钮在执行期间照旧可点。实测缺陷版：连点两次 ⇒ `executor` 执行 **2 次**、
 * `chat.approve` 回灌 **2 次**。对 MCP 写操作（发信、下单、删文件）就是同一动作
 * 执行两遍 —— 无报错、无警告，消费者完全没有防护。
 *
 * ⚠️ 断言落在**执行器的调用次数**上，而不是「会不会抛错」或 UI 状态：
 * 缺陷版下两次调用都成功返回、都正常回灌，一切「看起来正常」。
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
  toolName: "danger",
  arguments: { amount: 100 },
};

/** 手动控制 resolve 的执行器 —— 制造「执行器在飞」的窗口 */
function deferredExecutor() {
  const resolvers: Array<(v: unknown) => void> = [];
  const rejectors: Array<(e: Error) => void> = [];
  const fn = vi.fn(
    () =>
      new Promise<unknown>((resolve, reject) => {
        resolvers.push(resolve);
        rejectors.push(reject);
      }),
  );
  return { fn, resolvers, rejectors };
}

describe("useChatTools.approve —— 重复点击防护", () => {
  test("执行器在飞时连点两次：只执行一次、只回灌一次", async () => {
    const chat = makeChat();
    chat.pendingInterrupt.value = PENDING;
    const { fn, resolvers } = deferredExecutor();
    const tools = useChatTools({ chat });
    tools.registerTool("danger", fn);

    const p1 = tools.approve();
    const p2 = tools.approve();
    expect(fn).toHaveBeenCalledTimes(1);

    resolvers.forEach((r) => r("ok"));
    await Promise.all([p1, p2]);

    expect(fn).toHaveBeenCalledTimes(1);
    expect(chat.approved).toHaveBeenCalledTimes(1);
    expect(chat.approved).toHaveBeenCalledWith("tc-1", "ok");
  });

  test("失败路径同样只回灌一条 { error }", async () => {
    const chat = makeChat();
    chat.pendingInterrupt.value = PENDING;
    const { fn, rejectors } = deferredExecutor();
    const tools = useChatTools({ chat });
    tools.registerTool("danger", fn);

    const p1 = tools.approve();
    const p2 = tools.approve();
    rejectors.forEach((r) => r(new Error("boom")));
    await Promise.all([p1, p2]);

    expect(fn).toHaveBeenCalledTimes(1);
    expect(chat.approved).toHaveBeenCalledTimes(1);
    expect(chat.approved).toHaveBeenCalledWith("tc-1", { error: "boom" });
  });

  test("执行结束后可以再次批准（防护不得变成永久锁）", async () => {
    const chat = makeChat();
    chat.pendingInterrupt.value = PENDING;
    const { fn, resolvers } = deferredExecutor();
    const tools = useChatTools({ chat });
    tools.registerTool("danger", fn);

    const p1 = tools.approve();
    resolvers[0]!("first");
    await p1;

    // 下一条审批（同 key、不同 id）必须能正常批准
    chat.pendingInterrupt.value = {
      toolCallId: "tc-2",
      toolName: "danger",
      arguments: { amount: 1 },
    };
    const p2 = tools.approve();
    await Promise.resolve();
    resolvers[1]!("second");
    await p2;

    expect(fn).toHaveBeenCalledTimes(2);
    expect(chat.approved).toHaveBeenNthCalledWith(1, "tc-1", "first");
    expect(chat.approved).toHaveBeenNthCalledWith(2, "tc-2", "second");
  });

  test("在飞期间挂起项被换成另一条审批：新审批仍可批准，不被旧 id 挡住", async () => {
    const chat = makeChat();
    chat.pendingInterrupt.value = PENDING;
    const { fn, resolvers } = deferredExecutor();
    const tools = useChatTools({ chat });
    tools.registerTool("danger", fn);

    const p1 = tools.approve(); // tc-1 在飞
    // 流继续推进，挂起项换成 tc-2
    chat.pendingInterrupt.value = {
      toolCallId: "tc-2",
      toolName: "danger",
      arguments: { amount: 999 },
    };
    const p2 = tools.approve(); // 不同 id ⇒ 应当放行
    expect(fn).toHaveBeenCalledTimes(2);

    resolvers.forEach((r) => r("done"));
    await Promise.all([p1, p2]);

    // 两个 id 各自回灌自己的结果（chat 侧按 id 定位，不会串）
    const ids = chat.approved.mock.calls.map((c) => c[0]);
    expect(ids).toEqual(["tc-1", "tc-2"]);
  });

  test("正对照：无执行器的透传路径连点两次仍各透传一次（无副作用，不做去重）", async () => {
    const chat = makeChat();
    chat.pendingInterrupt.value = PENDING;
    const tools = useChatTools({ chat });

    // 第一次透传后 pendingInterrupt 被 chat 清空 ⇒ 第二次自然 no-op
    await tools.approve();
    await tools.approve();
    expect(chat.approved).toHaveBeenCalledTimes(1);
    expect(chat.approved).toHaveBeenCalledWith("tc-1", undefined);
  });

  test("正对照：单次 approve 正常执行并回灌（防护不得吞掉唯一那次）", async () => {
    const chat = makeChat();
    chat.pendingInterrupt.value = PENDING;
    const tools = useChatTools({ chat });
    tools.registerTool("danger", () => "single");

    await tools.approve();
    expect(chat.approved).toHaveBeenCalledTimes(1);
    expect(chat.approved).toHaveBeenCalledWith("tc-1", "single");
  });
});
