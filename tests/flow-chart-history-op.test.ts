/**
 * flow-chart history 增量 op 栈行为回归（C2/B3）。
 *
 * useHistory 已从全量快照改为增量 op 栈（内存随变更项而非图规模线性增长）。
 * 本文件验证 op 语义的关键行为：仅变更项入栈、无操作不落栈、增删节点往返、
 * maxDepth 裁剪与新 push 清空 redo 栈。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref, nextTick } from "vue";
import { useHistory } from "../src/components/data-display/flow-chart/use-history";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

function makeGraph(nodeCount: number) {
  const nodes: FlowNode[] = Array.from({ length: nodeCount }, (_, i) => ({
    id: `n${i}`,
    label: `N${i}`,
    type: "rect",
    x: i * 150,
    y: 0,
    width: 120,
    height: 60,
  }));
  const connections: FlowConnection[] = [];
  return { nodes, connections };
}

describe("useHistory — incremental op stack", () => {
  test("records one op per transition regardless of graph size", async () => {
    const { nodes, connections } = makeGraph(50);
    const nodesRef = ref(nodes);
    const connsRef = ref(connections);
    const history = useHistory(nodesRef, connsRef);

    history.pushState();
    nodesRef.value = nodesRef.value.map((n) => (n.id === "n7" ? { ...n, x: 9999 } : n));
    await nextTick();
    // op 在下一次 push/undo 时 flush 落栈：一次变更即一个 op（增量，与 50 节点规模无关）
    history.pushState();
    expect(history.historyLength.value).toBe(1);

    const snapshot = history.undo();
    expect(snapshot).not.toBeNull();
    const restored = snapshot!.nodes.find((n) => n.id === "n7")!;
    expect(restored.x).toBe(7 * 150);
    // 其余节点保持原位
    expect(snapshot!.nodes.find((n) => n.id === "n0")!.x).toBe(0);
    expect(snapshot!.nodes).toHaveLength(50);
    expect(history.canRedo.value).toBe(true);
  });

  test("no-op transition does not enter the stack", async () => {
    const { nodes, connections } = makeGraph(3);
    const nodesRef = ref(nodes);
    const connsRef = ref(connections);
    const history = useHistory(nodesRef, connsRef);

    history.pushState();
    await nextTick();
    history.pushState(); // 两次 push 之间无任何变更 → 第一个 pending flush 时被丢弃
    expect(history.historyLength.value).toBe(0);

    // 只产生一次真实变更（label 修改）
    nodesRef.value = nodesRef.value.map((n) => ({ ...n, label: `${n.label}!` }));
    await nextTick();
    const undone = history.undo(); // flush pending（label 变更）并反转
    expect(undone).not.toBeNull();
    nodesRef.value = undone!.nodes; // 调用方负责把快照回写到图

    expect(history.historyLength.value).toBe(0);
    expect(nodesRef.value[0]!.label).toBe("N0");
    expect(history.canRedo.value).toBe(true);
    // 没有多余的 op：再 undo 应为空
    expect(history.undo()).toBeNull();
  });

  test("add / remove node roundtrip preserves order", async () => {
    const { nodes, connections } = makeGraph(3);
    const nodesRef = ref(nodes);
    const connsRef = ref(connections);
    const history = useHistory(nodesRef, connsRef);

    history.pushState();
    const added: FlowNode = { id: "n-new", label: "NEW", type: "rect", x: 0, y: 999 };
    nodesRef.value = [...nodesRef.value, added];
    await nextTick();

    const undone = history.undo()!;
    expect(undone.nodes.some((n) => n.id === "n-new")).toBe(false);

    nodesRef.value = undone.nodes;
    connsRef.value = undone.connections;
    const redone = history.redo()!;
    expect(redone.nodes[redone.nodes.length - 1]!.id).toBe("n-new");
  });

  test("removing a connection then undo restores it", async () => {
    const { nodes } = makeGraph(2);
    const connections: FlowConnection[] = [{ id: "c1", from: "n0", to: "n1" }];
    const nodesRef = ref(nodes);
    const connsRef = ref(connections);
    const history = useHistory(nodesRef, connsRef);

    history.pushState();
    connsRef.value = [];
    await nextTick();
    const snapshot = history.undo()!;
    expect(snapshot.connections).toHaveLength(1);
    expect(snapshot.connections[0]!.id).toBe("c1");
  });

  test("maxDepth trims the oldest ops", async () => {
    const { nodes, connections } = makeGraph(1);
    const nodesRef = ref(nodes);
    const connsRef = ref(connections);
    const history = useHistory(nodesRef, connsRef, { maxDepth: 3 });

    for (let i = 0; i < 6; i++) {
      history.pushState();
      nodesRef.value = [{ ...nodesRef.value[0]!, x: i * 10 }];
      await nextTick();
    }
    expect(history.historyLength.value).toBe(3);
  });

  test("new push after undo clears the redo stack", async () => {
    const { nodes, connections } = makeGraph(1);
    const nodesRef = ref(nodes);
    const connsRef = ref(connections);
    const history = useHistory(nodesRef, connsRef);

    history.pushState();
    nodesRef.value = [{ ...nodesRef.value[0]!, x: 100 }];
    await nextTick();
    history.undo();
    expect(history.canRedo.value).toBe(true);

    history.pushState();
    nodesRef.value = [{ ...nodesRef.value[0]!, x: 200 }];
    await nextTick();
    expect(history.canRedo.value).toBe(false);
  });
});

describe("useHistory — maxDepth normalization", () => {
  async function recordOps(maxDepth: number, steps: number) {
    const { nodes, connections } = makeGraph(1);
    const nodesRef = ref(nodes);
    const history = useHistory(nodesRef, ref(connections), { maxDepth });
    for (let i = 0; i < steps; i++) {
      history.pushState();
      nodesRef.value = [{ ...nodesRef.value[0]!, x: i * 10 }];
      await nextTick();
    }
    history.pushState(); // flush the last op
    return history.historyLength.value;
  }

  test("maxDepth = 1 keeps exactly one op", async () => {
    // 旧实现用 slice(-(maxDepth - 1)) === slice(-0)，负数取整等于 slice(0)，完全无界。
    expect(await recordOps(1, 10)).toBe(1);
  });

  for (const invalid of [0, -5, NaN, Infinity]) {
    test(`invalid maxDepth (${invalid}) falls back to 50`, async () => {
      expect(await recordOps(invalid, 60)).toBe(50);
    });
  }

  test("maxDepth = 50 keeps the most recent 50 ops", async () => {
    expect(await recordOps(50, 60)).toBe(50);
  });
});

describe("useHistory — z-order changes enter the stack", () => {
  const mk = (id: string, x = 0): FlowNode =>
    ({ id, x, y: 0, width: 120, height: 60, type: "rect" }) as FlowNode;

  test("pure reorder is recorded and undo restores the original order", async () => {
    const nodesRef = ref<FlowNode[]>([mk("a"), mk("b"), mk("c")]);
    const history = useHistory(nodesRef, ref([]));

    history.pushState();
    // bring "a" to front: move it to the end of the array
    const idx = nodesRef.value.findIndex((n) => n.id === "a");
    nodesRef.value = [
      ...nodesRef.value.slice(0, idx),
      ...nodesRef.value.slice(idx + 1),
      nodesRef.value[idx]!,
    ];
    await nextTick();
    history.pushState(); // flush

    expect(history.historyLength.value).toBe(1);
    const undone = history.undo()!;
    expect(undone.nodes.map((n) => n.id)).toEqual(["a", "b", "c"]);
  });

  test("reorder combined with a content change restores both", async () => {
    const nodesRef = ref<FlowNode[]>([mk("a"), mk("b"), mk("c")]);
    const history = useHistory(nodesRef, ref([]));

    history.pushState();
    const idx = nodesRef.value.findIndex((n) => n.id === "a");
    const moved = { ...nodesRef.value[idx]!, x: 999 };
    nodesRef.value = [...nodesRef.value.slice(0, idx), ...nodesRef.value.slice(idx + 1), moved];
    await nextTick();

    const undone = history.undo()!;
    expect(undone.nodes.map((n) => n.id)).toEqual(["a", "b", "c"]);
    expect(undone.nodes[0]!.x).toBe(0);
  });

  test("redo re-applies the reordered sequence", async () => {
    const nodesRef = ref<FlowNode[]>([mk("a"), mk("b"), mk("c")]);
    const history = useHistory(nodesRef, ref([]));

    history.pushState();
    const idx = nodesRef.value.findIndex((n) => n.id === "a");
    nodesRef.value = [
      ...nodesRef.value.slice(0, idx),
      ...nodesRef.value.slice(idx + 1),
      nodesRef.value[idx]!,
    ];
    await nextTick();

    const undone = history.undo()!;
    nodesRef.value = undone.nodes;
    const redone = history.redo()!;
    expect(redone.nodes.map((n) => n.id)).toEqual(["b", "c", "a"]);
  });

  test("no-op reorder of the last node is not recorded", async () => {
    const nodesRef = ref<FlowNode[]>([mk("a"), mk("b"), mk("c")]);
    const history = useHistory(nodesRef, ref([]));

    history.pushState();
    // move "c" (already last) to the end: array identity changes, content does not
    nodesRef.value = [nodesRef.value[0]!, nodesRef.value[1]!, nodesRef.value[2]!];
    await nextTick();
    history.pushState();

    expect(history.historyLength.value).toBe(0);
  });
});
