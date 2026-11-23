/**
 * idle 调度器必须用**配对的**取消函数。
 *
 * `requestIdleCallback` 的返回值是 idle 回调 id，与 rAF / setTimeout 的 ID 空间不同：
 * 真机上只能用 `cancelIdleCallback`。修复前 `useTreeVirtual.cleanup()` 用
 * `cancelAnimationFrame`、`tree-select.vue` 的 unmount 用 `clearTimeout`，
 * 在支持 idle API 的浏览器（Chrome / Edge）上**都是取消不掉的** ——
 * 组件销毁后回调仍会醒来并继续自我调度。
 *
 * ⚠️ 为什么必须安装假的 idle API：happy-dom **没有** `requestIdleCallback`，
 * 两个模块因此在测试环境里都走 `setTimeout` polyfill 分支 —— 此时
 * `_cancelIdleCallback` 恰好就是 `clearTimeout`，与修复前的错误写法**行为完全一致**，
 * 不安装假 API 的测试在修复前后都是绿的（假绿）。
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import { ref, shallowRef, nextTick } from "vue";

interface FakeIdle {
  seq: number;
  pending: Map<number, () => void>;
  cancelled: number[];
  requests: number;
}

function installFakeIdle(): FakeIdle {
  const fake: FakeIdle = { seq: 0, pending: new Map(), cancelled: [], requests: 0 };
  const g = globalThis as Record<string, unknown>;
  g.requestIdleCallback = (
    cb: (d: { didTimeout: boolean; timeRemaining: () => number }) => void,
  ) => {
    fake.requests++;
    const id = ++fake.seq;
    fake.pending.set(id, () => cb({ didTimeout: false, timeRemaining: () => 16 }));
    // 用真 setTimeout 派发，让回调真的会跑到
    setTimeout(() => {
      const fn = fake.pending.get(id);
      if (fn) {
        fake.pending.delete(id);
        fn();
      }
    }, 5);
    return id;
  };
  g.cancelIdleCallback = (id: number) => {
    fake.cancelled.push(id);
    fake.pending.delete(id);
  };
  return fake;
}

let fake: FakeIdle;

beforeEach(() => {
  fake = installFakeIdle();
});

afterEach(() => {
  const g = globalThis as Record<string, unknown>;
  delete g.requestIdleCallback;
  delete g.cancelIdleCallback;
  vi.resetModules();
});

describe("useTreeVirtual — idle 调度取消配对", () => {
  test("cleanup() 走 cancelIdleCallback，而不是 rAF", async () => {
    vi.resetModules();
    const { useTreeVirtual } = await import("../src/components/data-display/tree/use-tree-virtual");

    const data = ref([{ key: "a", label: "A", children: [{ key: "b", label: "B" }] }]);
    const v = useTreeVirtual({
      data: () => data.value,
      expandedKeySet: () => new Set<string>(["a"]),
      // chunkSize 必须 < 节点总数，否则 immediate watch 一次性把 limit 补齐、
      // 根本不排 idle 回调（那样这条测试会因「没有待取消的东西」而假绿）
      virtualConfig: () => ({ enabled: false, chunkSize: 1 }) as never,
      nodeMap: () => new Map(),
      scrollContainer: shallowRef<HTMLElement | undefined>(undefined),
    });
    await nextTick();
    // 分批调度已挂起一个 idle 回调
    expect(fake.requests).toBeGreaterThan(0);
    expect(fake.pending.size).toBeGreaterThan(0);

    v.cleanup();
    expect(fake.cancelled.length).toBeGreaterThan(0);
    expect(fake.pending.size).toBe(0);
  });

  test("正向对照：不调用 cleanup 时回调正常执行并推进 limit", async () => {
    vi.resetModules();
    const { useTreeVirtual } = await import("../src/components/data-display/tree/use-tree-virtual");

    const data = ref([{ key: "a", label: "A", children: [{ key: "b", label: "B" }] }]);
    const v = useTreeVirtual({
      data: () => data.value,
      expandedKeySet: () => new Set<string>(["a"]),
      virtualConfig: () => ({ enabled: false, chunkSize: 1 }) as never,
      nodeMap: () => new Map(),
      scrollContainer: shallowRef<HTMLElement | undefined>(undefined),
    });
    await nextTick();
    await new Promise((r) => setTimeout(r, 60));
    expect(v.chunkRenderLimit.value).toBe(2);
    expect(fake.cancelled.length).toBe(0);
    v.cleanup();
  });
});
