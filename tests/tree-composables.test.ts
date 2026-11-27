/**
 * Tree composables 单元测试 — use-tree-check, use-tree-virtual, use-tree-drag
 */
import { expect, test, describe, vi, afterEach } from "vite-plus/test";
import { defineComponent, h, nextTick, ref, shallowRef } from "vue";
import { mount } from "@vue/test-utils";
import type { TreeNodeType } from "../src/components/data-display/tree/tree-node";
import { useTreeCheck } from "../src/components/data-display/tree/use-tree-check";
import { useTreeVirtual } from "../src/components/data-display/tree/use-tree-virtual";
import { useTreeDrag } from "../src/components/data-display/tree/use-tree-drag";

/** 在组件 setup 内运行 composable 并返回其返回值 */
function withSetup(factory: () => any) {
  let result: any;
  const Comp = defineComponent({
    setup() {
      result = factory();
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { api: result, wrapper };
}

// ─── Test Data ───────────────────────────────────────────────────────────

const sampleTree: TreeNodeType[] = [
  {
    key: "1",
    title: "Parent 1",
    children: [
      {
        key: "1-1",
        title: "Child 1-1",
        children: [
          { key: "1-1-1", title: "Grandchild 1-1-1" },
          { key: "1-1-2", title: "Grandchild 1-1-2" },
        ],
      },
      { key: "1-2", title: "Child 1-2" },
    ],
  },
  {
    key: "2",
    title: "Parent 2",
    children: [{ key: "2-1", title: "Child 2-1" }],
  },
];

function buildNodeMap(nodes: TreeNodeType[]): Map<string, TreeNodeType> {
  const map = new Map<string, TreeNodeType>();
  const stack = [...nodes];
  while (stack.length > 0) {
    const node = stack.pop()!;
    map.set(node.key, node);
    if (node.children) stack.push(...node.children);
  }
  return map;
}

function buildParentMap(nodes: TreeNodeType[]): Map<string, string | null> {
  const map = new Map<string, string | null>();
  const stack: { node: TreeNodeType; parent: string | null }[] = nodes.map((n) => ({
    node: n,
    parent: null,
  }));
  while (stack.length > 0) {
    const { node, parent } = stack.pop()!;
    map.set(node.key, parent);
    if (node.children) {
      for (const child of node.children) {
        stack.push({ node: child, parent: node.key });
      }
    }
  }
  return map;
}

// ─── useTreeCheck ────────────────────────────────────────────────────────

describe("useTreeCheck", () => {
  test("handleCheck toggles checked state", () => {
    const nodeMap = buildNodeMap(sampleTree);
    const parentMap = buildParentMap(sampleTree);
    const checked: string[] = [];
    const { api } = withSetup(() =>
      useTreeCheck({
        nodeMap: () => nodeMap,
        parentMap: () => parentMap,
        checkStrictly: () => false,
        onCheckChange: (keys) => {
          checked.length = 0;
          checked.push(...keys);
        },
      }),
    );

    api.handleCheck("1-1-1", true);
    expect(api.checkedKeys.value).toContain("1-1-1");
    expect(checked).toContain("1-1-1");
  });

  test("handleCheck with strict mode does not propagate", () => {
    const nodeMap = buildNodeMap(sampleTree);
    const parentMap = buildParentMap(sampleTree);
    const { api } = withSetup(() =>
      useTreeCheck({
        nodeMap: () => nodeMap,
        parentMap: () => parentMap,
        checkStrictly: () => true,
        onCheckChange: () => {},
      }),
    );

    api.handleCheck("1", true);
    expect(api.checkedKeys.value).toContain("1");
    // Strict mode: children NOT auto-checked
    expect(api.checkedKeys.value).not.toContain("1-1");
    expect(api.checkedKeys.value).not.toContain("1-2");
  });

  test("handleCheck propagates to children in non-strict mode", () => {
    const nodeMap = buildNodeMap(sampleTree);
    const parentMap = buildParentMap(sampleTree);
    const { api } = withSetup(() =>
      useTreeCheck({
        nodeMap: () => nodeMap,
        parentMap: () => parentMap,
        checkStrictly: () => false,
        onCheckChange: () => {},
      }),
    );

    api.handleCheck("1", true);
    expect(api.checkedKeys.value).toContain("1");
    expect(api.checkedKeys.value).toContain("1-1");
    expect(api.checkedKeys.value).toContain("1-1-1");
    expect(api.checkedKeys.value).toContain("1-1-2");
    expect(api.checkedKeys.value).toContain("1-2");
  });

  test("handleCheck updates parent indeterminate state", () => {
    const nodeMap = buildNodeMap(sampleTree);
    const parentMap = buildParentMap(sampleTree);
    const { api } = withSetup(() =>
      useTreeCheck({
        nodeMap: () => nodeMap,
        parentMap: () => parentMap,
        checkStrictly: () => false,
        onCheckChange: () => {},
      }),
    );

    // Check only one child of Parent 1
    api.handleCheck("1-1", true);
    // Parent 1 should be indeterminate (not all children checked)
    expect(api.indeterminateKeys.value).toContain("1");
    expect(api.checkedKeys.value).not.toContain("1");
  });

  test("setCheckedKeys sets initial state and computes indeterminate", () => {
    const nodeMap = buildNodeMap(sampleTree);
    const parentMap = buildParentMap(sampleTree);
    const { api } = withSetup(() =>
      useTreeCheck({
        nodeMap: () => nodeMap,
        parentMap: () => parentMap,
        checkStrictly: () => false,
        onCheckChange: () => {},
      }),
    );

    // 与点击路径同一套级联：子孙全勾 ⇒ 祖先补进 checkedKeys
    api.setCheckedKeys(["1-1-1", "1-1-2"]);
    expect(api.checkedKeys.value).toEqual(["1-1-1", "1-1-2", "1-1"]);
    // "1-1" 的子节点全勾 ⇒ 自身已勾选，不再算半选；"1" 只有 1-1 被勾 ⇒ 半选
    expect(api.indeterminateKeys.value).toEqual(["1"]);
  });

  test("handleCheck uncheck removes all descendants", () => {
    const nodeMap = buildNodeMap(sampleTree);
    const parentMap = buildParentMap(sampleTree);
    const { api } = withSetup(() =>
      useTreeCheck({
        nodeMap: () => nodeMap,
        parentMap: () => parentMap,
        checkStrictly: () => false,
        onCheckChange: () => {},
      }),
    );

    // First check all
    api.handleCheck("1", true);
    expect(api.checkedKeys.value).toContain("1-1-1");

    // Now uncheck
    api.handleCheck("1", false);
    expect(api.checkedKeys.value).not.toContain("1");
    expect(api.checkedKeys.value).not.toContain("1-1");
    expect(api.checkedKeys.value).not.toContain("1-1-1");
  });
});

// ─── useTreeVirtual ──────────────────────────────────────────────────────

describe("useTreeVirtual", () => {
  test("flatNodes returns expanded nodes in DFS order", () => {
    const dataRef = ref(sampleTree);
    const expandedKeys = ref(new Set(["1"]));
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);

    const { api } = withSetup(() =>
      useTreeVirtual({
        data: () => dataRef.value,
        expandedKeySet: () => expandedKeys.value,
        virtualConfig: () => undefined,
        nodeMap: () => buildNodeMap(dataRef.value),
        scrollContainer,
      }),
    );

    // Expanded: 1 (root), children 1-1, 1-2 not expanded yet
    const keys = api.flatNodes.value.map((n) => n.key);
    expect(keys).toEqual(["1", "1-1", "1-2", "2"]);
  });

  test("flatNodes expands nested nodes", () => {
    const dataRef = ref(sampleTree);
    const expandedKeys = ref(new Set(["1", "1-1"]));
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);

    const { api } = withSetup(() =>
      useTreeVirtual({
        data: () => dataRef.value,
        expandedKeySet: () => expandedKeys.value,
        virtualConfig: () => undefined,
        nodeMap: () => buildNodeMap(dataRef.value),
        scrollContainer,
      }),
    );

    const keys = api.flatNodes.value.map((n) => n.key);
    expect(keys).toEqual(["1", "1-1", "1-1-1", "1-1-2", "1-2", "2"]);
  });

  test("flatNodes assigns correct levels", () => {
    const dataRef = ref(sampleTree);
    const expandedKeys = ref(new Set(["1", "1-1"]));
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);

    const { api } = withSetup(() =>
      useTreeVirtual({
        data: () => dataRef.value,
        expandedKeySet: () => expandedKeys.value,
        virtualConfig: () => undefined,
        nodeMap: () => buildNodeMap(dataRef.value),
        scrollContainer,
      }),
    );

    const levels = api.flatNodes.value.map((n) => ({ key: n.key, level: n.level }));
    expect(levels).toEqual([
      { key: "1", level: 0 },
      { key: "1-1", level: 1 },
      { key: "1-1-1", level: 2 },
      { key: "1-1-2", level: 2 },
      { key: "1-2", level: 1 },
      { key: "2", level: 0 },
    ]);
  });

  test("flatNodeIndexMap provides O(1) key lookup", () => {
    const dataRef = ref(sampleTree);
    const expandedKeys = ref(new Set(["1"]));
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);

    const { api } = withSetup(() =>
      useTreeVirtual({
        data: () => dataRef.value,
        expandedKeySet: () => expandedKeys.value,
        virtualConfig: () => undefined,
        nodeMap: () => buildNodeMap(dataRef.value),
        scrollContainer,
      }),
    );

    expect(api.flatNodeIndexMap.value.get("1")).toBe(0);
    expect(api.flatNodeIndexMap.value.get("1-1")).toBe(1);
    expect(api.flatNodeIndexMap.value.get("2")).toBe(3);
  });

  test("totalHeight computes correctly", () => {
    const dataRef = ref(sampleTree);
    const expandedKeys = ref(new Set(["1", "1-1"]));
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);

    const { api } = withSetup(() =>
      useTreeVirtual({
        data: () => dataRef.value,
        expandedKeySet: () => expandedKeys.value,
        virtualConfig: () => ({ enabled: false, rowHeight: 32 }),
        nodeMap: () => buildNodeMap(dataRef.value),
        scrollContainer,
      }),
    );

    // 6 nodes × 32px = 192
    expect(api.totalHeight.value).toBe(192);
    expect(api.rowHeight.value).toBe(32);
  });

  test("flatNodes patches cached list on single expand", () => {
    const dataRef = ref(sampleTree);
    const expandedKeys = ref(new Set(["1"]));
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);

    const { api } = withSetup(() =>
      useTreeVirtual({
        data: () => dataRef.value,
        expandedKeySet: () => expandedKeys.value,
        virtualConfig: () => undefined,
        nodeMap: () => buildNodeMap(dataRef.value),
        scrollContainer,
      }),
    );

    expect(api.flatNodes.value.map((n) => n.key)).toEqual(["1", "1-1", "1-2", "2"]);

    expandedKeys.value = new Set(["1", "1-1"]);
    expect(api.flatNodes.value.map((n) => n.key)).toEqual([
      "1",
      "1-1",
      "1-1-1",
      "1-1-2",
      "1-2",
      "2",
    ]);

    expandedKeys.value = new Set(["1"]);
    expect(api.flatNodes.value.map((n) => n.key)).toEqual(["1", "1-1", "1-2", "2"]);
  });

  test("flatNodes re-flattens when more than two keys change", () => {
    const dataRef = ref(sampleTree);
    const expandedKeys = ref(new Set(["1", "1-1"]));
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);

    const { api } = withSetup(() =>
      useTreeVirtual({
        data: () => dataRef.value,
        expandedKeySet: () => expandedKeys.value,
        virtualConfig: () => undefined,
        nodeMap: () => buildNodeMap(dataRef.value),
        scrollContainer,
      }),
    );

    expect(api.flatNodes.value).toHaveLength(6);

    expandedKeys.value = new Set(["1", "1-1", "2", "2-1"]);
    expect(api.flatNodes.value.map((n) => n.key)).toEqual([
      "1",
      "1-1",
      "1-1-1",
      "1-1-2",
      "1-2",
      "2",
      "2-1",
    ]);
  });

  test("virtual scroll parameters from config", () => {
    const dataRef = ref(flatRoots(50));
    const expandedKeys = ref(new Set<string>());
    const configRef = ref({ enabled: true, rowHeight: 40, overscan: 2, height: 200 });
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);

    const { api } = withSetup(() =>
      useTreeVirtual({
        data: () => dataRef.value,
        expandedKeySet: () => expandedKeys.value,
        virtualConfig: () => configRef.value,
        nodeMap: () => buildNodeMap(dataRef.value),
        scrollContainer,
      }),
    );

    expect(api.rowHeight.value).toBe(40);
    expect(api.virtualScrollContainerHeight.value).toBe(200);
    expect(api.totalHeight.value).toBe(50 * 40);
    expect(api.startIndex.value).toBe(0);
    expect(api.visibleCount.value).toBe(Math.ceil(200 / 40) + 2 * 2);

    api.scrollTop.value = 300;
    expect(api.startIndex.value).toBe(5);
    const visible = api.visibleNodes.value;
    expect(visible).toHaveLength(9);
    expect(visible[0]!.key).toBe("r5");
    expect(visible[8]!.key).toBe("r13");
  });

  test("virtualScrollContainerHeight parses number and digit strings only", () => {
    const dataRef = ref(flatRoots(3));
    const expandedKeys = ref(new Set<string>());
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);

    for (const [height, expected] of [
      [undefined, 400],
      [300, 300],
      ["800", 800],
      ["50%", 400],
    ] as const) {
      const { api } = withSetup(() =>
        useTreeVirtual({
          data: () => dataRef.value,
          expandedKeySet: () => expandedKeys.value,
          virtualConfig: () => ({ enabled: true, height }),
          nodeMap: () => buildNodeMap(dataRef.value),
          scrollContainer,
        }),
      );
      expect(api.virtualScrollContainerHeight.value).toBe(expected);
    }
  });

  test("visibleCount uses container clientHeight when available", () => {
    const dataRef = ref(flatRoots(50));
    const expandedKeys = ref(new Set<string>());
    const configRef = ref({ enabled: true, rowHeight: 40, overscan: 2 });
    const scrollContainer = shallowRef<HTMLElement | undefined>({
      clientHeight: 100,
    } as HTMLElement);

    const { api } = withSetup(() =>
      useTreeVirtual({
        data: () => dataRef.value,
        expandedKeySet: () => expandedKeys.value,
        virtualConfig: () => configRef.value,
        nodeMap: () => buildNodeMap(dataRef.value),
        scrollContainer,
      }),
    );

    expect(api.visibleCount.value).toBe(Math.ceil(100 / 40) + 4);
  });

  test("chunked rendering grows render limit and resets on shrink", async () => {
    vi.useFakeTimers();
    try {
      const dataRef = ref(flatRoots(50));
      const expandedKeys = ref(new Set<string>());
      const configRef = ref({ enabled: true, chunkSize: 10 });
      const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);

      const { api } = withSetup(() =>
        useTreeVirtual({
          data: () => dataRef.value,
          expandedKeySet: () => expandedKeys.value,
          virtualConfig: () => configRef.value,
          nodeMap: () => buildNodeMap(dataRef.value),
          scrollContainer,
        }),
      );

      expect(api.chunkRenderLimit.value).toBe(0);
      // Virtual mode active: slice is ceil(400/32) + 2*5 = 23
      expect(api.visibleNodes.value).toHaveLength(23);

      configRef.value = { enabled: false, chunkSize: 10 };
      await nextTick();
      expect(api.chunkRenderLimit.value).toBe(10);
      expect(api.visibleNodes.value).toHaveLength(10);

      vi.advanceTimersByTime(16);
      expect(api.chunkRenderLimit.value).toBe(20);
      vi.advanceTimersByTime(16);
      expect(api.chunkRenderLimit.value).toBe(30);
      vi.advanceTimersByTime(16 * 3);
      expect(api.chunkRenderLimit.value).toBe(50);
      expect(api.visibleNodes.value).toHaveLength(50);

      dataRef.value = flatRoots(10);
      await nextTick();
      expect(api.chunkRenderLimit.value).toBe(0);
      expect(api.visibleNodes.value).toHaveLength(10);
    } finally {
      vi.useRealTimers();
    }
  });

  test("visibleNodes caches chunked slices across reads", () => {
    const dataRef = ref(flatRoots(50));
    const expandedKeys = ref(new Set<string>());
    const configRef = ref({ enabled: false, chunkSize: 10 });
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);

    const { api } = withSetup(() =>
      useTreeVirtual({
        data: () => dataRef.value,
        expandedKeySet: () => expandedKeys.value,
        virtualConfig: () => configRef.value,
        nodeMap: () => buildNodeMap(dataRef.value),
        scrollContainer,
      }),
    );

    // enabled false at setup → immediate watch sets limit = min(10, 50) = 10
    expect(api.chunkRenderLimit.value).toBe(10);
    const first = api.visibleNodes.value;
    expect(first).toHaveLength(10);
    expect(api.visibleNodes.value).toBe(first);
  });

  test("handleScroll reads scrollTop through rAF", () => {
    let rafCb: ((t: number) => void) | null = null;
    vi.stubGlobal("requestAnimationFrame", (cb: (t: number) => void) => {
      rafCb = cb;
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());

    const dataRef = ref(sampleTree);
    const expandedKeys = ref(new Set(["1"]));
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);

    const { api } = withSetup(() =>
      useTreeVirtual({
        data: () => dataRef.value,
        expandedKeySet: () => expandedKeys.value,
        virtualConfig: () => undefined,
        nodeMap: () => buildNodeMap(dataRef.value),
        scrollContainer,
      }),
    );

    scrollContainer.value = { scrollTop: 42 } as HTMLElement;
    api.handleScroll();
    expect(api.scrollTop.value).toBe(0);
    rafCb!(0);
    expect(api.scrollTop.value).toBe(42);

    api.handleScroll();
    api.handleScroll();
    rafCb!(0);
    expect(api.scrollTop.value).toBe(42);
  });

  test("cleanup cancels pending chunk and scroll frames", async () => {
    vi.useFakeTimers();
    let rafCb: ((t: number) => void) | null = null;
    vi.stubGlobal("requestAnimationFrame", (cb: (t: number) => void) => {
      rafCb = cb;
      return 1;
    });
    const cancel = vi.fn();
    vi.stubGlobal("cancelAnimationFrame", cancel);

    const dataRef = ref(flatRoots(50));
    const expandedKeys = ref(new Set<string>());
    const configRef = ref({ enabled: true, chunkSize: 10 });
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);

    const { api } = withSetup(() =>
      useTreeVirtual({
        data: () => dataRef.value,
        expandedKeySet: () => expandedKeys.value,
        virtualConfig: () => configRef.value,
        nodeMap: () => buildNodeMap(dataRef.value),
        scrollContainer,
      }),
    );

    configRef.value = { enabled: false, chunkSize: 10 };
    await nextTick();
    expect(api.chunkRenderLimit.value).toBe(10);

    api.handleScroll();
    expect(rafCb).not.toBeNull();

    api.cleanup();
    expect(cancel).toHaveBeenCalled();
    vi.useRealTimers();
  });

  test("flatNodes 在 data 被原地深层修改后重新展开（不命中过期缓存）", async () => {
    const seedTree: TreeNodeType[] = [
      { key: "p", title: "P", children: [{ key: "c", title: "C" }] },
    ];
    const dataRef = ref(seedTree);
    const expandedKeys = ref(new Set(["p"]));
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);

    const { api } = withSetup(() =>
      useTreeVirtual({
        data: () => dataRef.value,
        expandedKeySet: () => expandedKeys.value,
        virtualConfig: () => ({ enabled: true }),
        nodeMap: () => buildNodeMap(dataRef.value),
        scrollContainer,
        flatModeActive: () => true,
      }),
    );

    expect(api.flatNodes.value.map((n) => n.key)).toEqual(["p", "c"]);

    // ① 原地改标题：flatNodes 里必须出现新标题
    dataRef.value[0]!.children[0]!.title = "C-mutated";
    await nextTick();
    const mutated = api.flatNodes.value.find((n) => n.key === "c");
    expect(mutated?.title).toBe("C-mutated");

    // ② 原地 push 新子节点：必须进入扁平列表
    dataRef.value[0]!.children.push({ key: "d", title: "D" });
    await nextTick();
    expect(api.flatNodes.value.map((n) => n.key)).toEqual(["p", "c", "d"]);
  });
});

function flatRoots(n: number): TreeNodeType[] {
  return Array.from({ length: n }, (_, i) => ({ key: `r${i}`, title: `R${i}` }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

// ─── useTreeDrag ─────────────────────────────────────────────────────────

describe("useTreeDrag", () => {
  test("handleDragStart sets dragNode", () => {
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);
    let capturedNode: any = null;
    const { api } = withSetup(() =>
      useTreeDrag({
        virtualEnabled: () => false,
        onDragStart: (node) => {
          capturedNode = node;
        },
        onDragOver: () => {},
        onDragEnd: () => {},
        onDrop: () => {},
        scrollContainer,
      }),
    );

    const node = sampleTree[0]!;
    api.handleDragStart(node);
    expect(api.dragNode.value).toEqual(node);
    expect(capturedNode).toEqual(node);
  });

  test("handleDragOver sets dragOverNode", () => {
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);
    const { api } = withSetup(() =>
      useTreeDrag({
        virtualEnabled: () => false,
        onDragStart: () => {},
        onDragOver: () => {},
        onDragEnd: () => {},
        onDrop: () => {},
        scrollContainer,
      }),
    );

    const dragOverTarget = sampleTree[1]!;
    api.handleDragOver(dragOverTarget);
    expect(api.dragOverNode.value).toEqual(dragOverTarget);
  });

  test("handleDragEnd clears state", () => {
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);
    const { api } = withSetup(() =>
      useTreeDrag({
        virtualEnabled: () => false,
        onDragStart: () => {},
        onDragOver: () => {},
        onDragEnd: () => {},
        onDrop: () => {},
        scrollContainer,
      }),
    );

    api.handleDragStart(sampleTree[0]!);
    api.handleDragOver(sampleTree[1]!);
    api.handleDragEnd();
    expect(api.dragNode.value).toBeNull();
    expect(api.dragOverNode.value).toBeNull();
  });

  test("handleDrop calls onDrop with correct args", () => {
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);
    let dropArgs: any = null;
    const { api } = withSetup(() =>
      useTreeDrag({
        virtualEnabled: () => false,
        onDragStart: () => {},
        onDragOver: () => {},
        onDragEnd: () => {},
        onDrop: (drag, target, type) => {
          dropArgs = { drag, target, type };
        },
        scrollContainer,
      }),
    );

    api.handleDragStart(sampleTree[0]!);
    api.handleDrop(sampleTree[1]!, "after");
    expect(dropArgs).not.toBeNull();
    expect(dropArgs.drag.key).toBe("1");
    expect(dropArgs.target.key).toBe("2");
    expect(dropArgs.type).toBe("after");
    expect(api.dragNode.value).toBeNull();
  });

  test("handleDrop ignores self-drop", () => {
    const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);
    let dropCalled = false;
    const { api } = withSetup(() =>
      useTreeDrag({
        virtualEnabled: () => false,
        onDragStart: () => {},
        onDragOver: () => {},
        onDragEnd: () => {},
        onDrop: () => {
          dropCalled = true;
        },
        scrollContainer,
      }),
    );

    const node = sampleTree[0]!;
    api.handleDragStart(node);
    api.handleDrop(node, "inner");
    expect(dropCalled).toBe(false);
  });
});
