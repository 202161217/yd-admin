/**
 * `useMcp.connect()` 的并发语义。
 *
 * `connect` 是异步的（transport 自己的 `connect` + `listTools`），而 `disconnect`
 * 与再次 `connect` 都是同步可调用的。修复前实测两处静默错误：
 * 1. **断开后自己复活**：`connecting` 期间调 `disconnect()`，早已在飞的 `connect()`
 *    仍会写回 `status = "connected"` 并填上 `tools`。
 * 2. **并发 connect 互相覆盖**：慢的（旧 transport）后返回，覆盖快的那个的 `tools`，
 *    而 `status` 两次都写 `connected`，从状态上完全看不出错。
 */
import { describe, expect, test } from "vite-plus/test";
import { useMcp } from "../src/composables/use-mcp";

type Pending = { name: string; resolve: () => void };

function makeTransport(name: string, pending?: Pending[]) {
  return {
    connect: () =>
      pending ? new Promise<void>((resolve) => pending.push({ name, resolve })) : Promise.resolve(),
    listTools: async () => [{ name: `${name}-tool` }],
    callTool: async () => `${name}-result`,
    disconnect: () => {},
  };
}

describe("useMcp — connect 并发", () => {
  test("连接中 disconnect：完成后不得复活为 connected（正对照在后）", async () => {
    const pending: Pending[] = [];
    const mcp = useMcp();
    const p = mcp.connect(makeTransport("A", pending) as never);
    expect(mcp.status.value).toBe("connecting");

    mcp.disconnect();
    expect(mcp.status.value).toBe("disconnected");

    pending[0]!.resolve();
    await p;
    // 断开是用户的明确意图，不能被在飞的连接结果推翻
    expect(mcp.status.value).toBe("disconnected");
    expect(mcp.tools.value).toEqual([]);
  });

  test("连接中再次 connect：只有最后一次的结果生效", async () => {
    const pending: Pending[] = [];
    const mcp = useMcp();
    const pa = mcp.connect(makeTransport("A", pending) as never);
    const pb = mcp.connect(makeTransport("B", pending) as never);
    expect(pending.map((p) => p.name)).toEqual(["A", "B"]);

    // 正对照：B 先返回时确实写入了 B 的工具（否则后面的断言是空验证）
    pending.find((p) => p.name === "B")!.resolve();
    await pb;
    expect(mcp.status.value).toBe("connected");
    expect(mcp.tools.value).toEqual([{ name: "B-tool" }]);

    pending.find((p) => p.name === "A")!.resolve();
    await pa;
    expect(mcp.status.value).toBe("connected");
    expect(mcp.tools.value).toEqual([{ name: "B-tool" }]);
  });

  test("迟到的旧连接失败时不得把已连接状态改成 error", async () => {
    const pendings: Array<{ name: string; resolve: () => void; reject: (e: unknown) => void }> = [];
    const mk = (name: string) => ({
      connect: () =>
        new Promise<void>((resolve, reject) => {
          pendings.push({ name, resolve, reject });
        }),
      listTools: async () => [{ name: `${name}-tool` }],
      callTool: async () => "ok",
      disconnect: () => {},
    });
    const mcp = useMcp();
    const pa = mcp.connect(mk("A") as never);
    const pb = mcp.connect(mk("B") as never);

    pendings.find((p) => p.name === "B")!.resolve();
    await pb;
    expect(mcp.status.value).toBe("connected");

    pendings.find((p) => p.name === "A")!.reject(new Error("old transport failed"));
    await pa;
    expect(mcp.status.value).toBe("connected");
    expect(mcp.error.value).toBeNull();
  });

  test("单次连接成功与失败（正对照）", async () => {
    const ok = useMcp();
    await ok.connect(makeTransport("solo") as never);
    expect(ok.status.value).toBe("connected");
    expect(ok.tools.value).toEqual([{ name: "solo-tool" }]);

    const bad = useMcp();
    await bad.connect({
      connect: () => Promise.reject(new Error("refused")),
      listTools: async () => [],
      callTool: async () => "",
      disconnect: () => {},
    } as never);
    expect(bad.status.value).toBe("error");
    expect(bad.error.value).toBe("refused");
  });

  test("无 transport 时进入 error 且不写连接代次（正对照）", async () => {
    const mcp = useMcp();
    await mcp.connect();
    expect(mcp.status.value).toBe("error");
    expect(mcp.error.value).toBe("no_transport");
  });
});
