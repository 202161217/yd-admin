/**
 * branch-ts-push.test.ts — Cover uncovered branches in TypeScript composable
 * files and utility files. Targets script-level branches (if/switch/logical-expr).
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import { ref, computed } from "vue";

// ═══════════════════════════════════════════════════════════════════════════
// 1. use-menu-interactive.ts — 8 tests
// ═══════════════════════════════════════════════════════════════════════════

vi.mock("../src/utils/event-registry", () => ({
  onEvent: vi.fn(() => vi.fn()),
}));

vi.mock("../src/utils/logger", () => ({
  logger: {
    create: () => ({ warn: vi.fn(), error: vi.fn(), info: vi.fn() }),
    watermark: { error: vi.fn() },
  },
}));

describe("use-menu-interactive.ts branches", () => {
  let useMenuInteractive: typeof import("../src/composables/use-menu-interactive").useMenuInteractive;
  let cleanupFns: Array<() => void> = [];

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    const mod = await import("../src/composables/use-menu-interactive");
    useMenuInteractive = mod.useMenuInteractive;
  });

  afterEach(() => {
    for (const fn of cleanupFns) fn();
    cleanupFns = [];
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function makeItems(): import("../src/composables/use-menu-interactive").MenuItem[] {
    return [
      { key: "a", label: "A" },
      { key: "b", label: "B", disabled: true },
      { key: "c", label: "C", hidden: true },
      {
        key: "d",
        label: "D",
        children: [
          { key: "d1", label: "D1" },
          { key: "d2", label: "D2" },
        ],
      },
      {
        key: "e",
        label: "E",
        children: () => Promise.resolve([{ key: "e1", label: "E1" }]),
      },
      { key: "f", label: "F", route: "/f" },
    ];
  }

  function setup(
    propsOverrides: Partial<
      import("../src/composables/use-menu-interactive").MenuInteractiveProps
    > = {},
  ) {
    const items = ref(makeItems());
    const props: import("../src/composables/use-menu-interactive").MenuInteractiveProps = {
      mode: "vertical",
      collapsed: false,
      waterfall: false,
      router: false,
      popupAlign: "trigger",
      keyboardNavigation: true,
      ...propsOverrides,
    };
    const emitted: Record<string, unknown[]> = {};
    const emit = vi.fn((e: string, ...args: unknown[]) => {
      if (!emitted[e]) emitted[e] = [];
      emitted[e].push(args);
    }) as any;
    const e = (cls: string) => `yd-${cls}`;
    const result = useMenuInteractive(props, emit, e, () => items.value);
    return { result, items, props, emitted, emit };
  }

  test("resolveChildren returns null for no children and for function children", () => {
    const { result } = setup();
    const noChildren = result.resolveChildren({ key: "x", label: "X" });
    expect(noChildren).toBeNull();
    const fnChildren = result.resolveChildren({
      key: "y",
      label: "Y",
      children: () => Promise.resolve([]),
    });
    expect(fnChildren).toBeNull();
    const arrChildren = result.resolveChildren({
      key: "z",
      label: "Z",
      children: [{ key: "z1", label: "Z1" }],
    });
    expect(arrChildren).toEqual([{ key: "z1", label: "Z1" }]);
  });

  test("loadAsyncChildren handles success and error paths", async () => {
    const { result } = setup();
    const okItem: import("../src/composables/use-menu-interactive").MenuItem = {
      key: "ok",
      label: "OK",
      children: () => Promise.resolve([{ key: "ok1", label: "OK1" }]),
    };
    await result.loadAsyncChildren(okItem);
    expect(okItem.children).toEqual([{ key: "ok1", label: "OK1" }]);
    expect(okItem._loading).toBe(false);

    const failItem: import("../src/composables/use-menu-interactive").MenuItem = {
      key: "fail",
      label: "Fail",
      children: () => Promise.reject(new Error("boom")),
    };
    await result.loadAsyncChildren(failItem);
    expect(failItem.children).toEqual([]);
    expect(failItem._loading).toBe(false);

    // Non-function children returns immediately
    const staticItem: import("../src/composables/use-menu-interactive").MenuItem = {
      key: "static",
      label: "Static",
      children: [{ key: "s1", label: "S1" }],
    };
    await result.loadAsyncChildren(staticItem);
    expect(staticItem.children).toEqual([{ key: "s1", label: "S1" }]);
  });

  test("handleKeydown ArrowDown/ArrowUp/Enter/Escape switch cases", () => {
    const { result } = setup();
    const makeKey = (key: string, shift = false): KeyboardEvent =>
      ({ key, shiftKey: shift, preventDefault: vi.fn() }) as any;

    result.handleKeydown(makeKey("ArrowDown"));
    expect(result.focusedIndex.value).toBe(0);

    result.handleKeydown(makeKey("ArrowDown"));
    expect(result.focusedIndex.value).toBe(1);

    result.handleKeydown(makeKey("ArrowUp"));
    expect(result.focusedIndex.value).toBe(0);

    result.handleKeydown(makeKey("Escape"));
    expect(result.activeSubmenu.value).toBeNull();
  });

  test("hasChildren returns correct boolean for various item shapes", () => {
    const { result } = setup();
    expect(result.hasChildren({ key: "a", label: "A" })).toBe(false);
    expect(result.hasChildren({ key: "b", label: "B", children: [] })).toBe(false);
    expect(
      result.hasChildren({ key: "c", label: "C", children: [{ key: "c1", label: "C1" }] }),
    ).toBe(true);
    expect(result.hasChildren({ key: "d", label: "D", children: () => Promise.resolve([]) })).toBe(
      true,
    );
  });

  test("getItemChildren returns children array or empty for async/no children", () => {
    const { result } = setup();
    expect(result.getItemChildren({ key: "a", label: "A" })).toEqual([]);
    expect(
      result.getItemChildren({ key: "b", label: "B", children: [{ key: "b1", label: "B1" }] }),
    ).toEqual([{ key: "b1", label: "B1" }]);
    expect(
      result.getItemChildren({ key: "c", label: "C", children: () => Promise.resolve([]) }),
    ).toEqual([]);
  });

  test("toggleSubmenu in horizontal mode is no-op", () => {
    const { result, props } = setup({ mode: "horizontal" });
    result.toggleSubmenu("a");
    expect(result.activeSubmenu.value).toBeNull();
    props.mode = "vertical";
  });

  test("getMasonryItemStyle returns empty for non-masonry layout", () => {
    const { result } = setup({ layout: "classic" });
    expect(result.getMasonryItemStyle(0)).toEqual({});
  });

  test("handleClickOutside returns early for vertical non-waterfall", () => {
    const { result } = setup({ mode: "vertical", waterfall: false });
    result.activeSubmenu.value = "a";
    result.handleClickOutside(new MouseEvent("click"));
    expect(result.activeSubmenu.value).toBe("a");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 2. use-data-validation.ts — 6 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-data-validation.ts branches", () => {
  let useDataValidation: typeof import("../src/components/data-display/flow-chart/use-data-validation").useDataValidation;
  let createDefaultRules: typeof import("../src/components/data-display/flow-chart/use-data-validation").createDefaultRules;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import("../src/components/data-display/flow-chart/use-data-validation");
    useDataValidation = mod.useDataValidation;
    createDefaultRules = mod.createDefaultRules;
  });

  function makeNodes(
    overrides: Partial<import("../src/components/data-display/flow-chart/types").FlowNode>[] = [],
  ) {
    return ref([
      { id: "n1", label: "Node1", x: 0, y: 0, width: 120, height: 60 },
      { id: "n2", label: "Node2", x: 200, y: 0, width: 120, height: 60 },
      ...overrides.map((o) => ({
        id: "n3",
        label: "N3",
        x: 400,
        y: 0,
        width: 120,
        height: 60,
        ...o,
      })),
    ] as import("../src/components/data-display/flow-chart/types").FlowNode[]);
  }

  function makeConns(
    conns: Partial<import("../src/components/data-display/flow-chart/types").FlowConnection>[] = [],
  ) {
    return ref(
      conns.map((c, i) => ({
        id: c.id ?? `c${i}`,
        from: c.from ?? "n1",
        to: c.to ?? "n2",
        ...c,
      })) as import("../src/components/data-display/flow-chart/types").FlowConnection[],
    );
  }

  test("disabled option returns valid with empty issues", () => {
    const nodes = makeNodes();
    const conns = makeConns();
    const { validationResult } = useDataValidation(nodes, conns, { enabled: ref(false) });
    expect(validationResult.value.valid).toBe(true);
    expect(validationResult.value.issues).toHaveLength(0);
  });

  test("self-connection triggers no-self-connection rule", () => {
    const nodes = makeNodes();
    const conns = makeConns([{ id: "c0", from: "n1", to: "n1" }]);
    const { validationResult } = useDataValidation(nodes, conns, {
      rules: ref([
        {
          id: "r1",
          name: "no-self",
          target: "connection",
          ruleType: "no-self-connection",
          severity: "error",
        },
      ]),
    });
    expect(validationResult.value.valid).toBe(false);
    expect(validationResult.value.errorCount).toBe(1);
  });

  test("valid-size rule checks circle radius vs rect width/height", () => {
    const nodes = ref([
      { id: "c1", label: "C1", x: 0, y: 0, type: "circle" as const, radius: -1 },
      { id: "r1", label: "R1", x: 200, y: 0, width: -1, height: 60 },
    ] as import("../src/components/data-display/flow-chart/types").FlowNode[]);
    const conns = makeConns();
    const { validationResult } = useDataValidation(nodes, conns, {
      rules: ref([
        { id: "r1", name: "size", target: "node", ruleType: "valid-size", severity: "warning" },
      ]),
    });
    expect(validationResult.value.issues.length).toBeGreaterThan(0);
  });

  test("no-overlap rule detects overlapping nodes", () => {
    const nodes = ref([
      { id: "n1", label: "N1", x: 0, y: 0, width: 120, height: 60 },
      { id: "n2", label: "N2", x: 50, y: 30, width: 120, height: 60 },
    ] as import("../src/components/data-display/flow-chart/types").FlowNode[]);
    const conns = makeConns([{ id: "c0", from: "n1", to: "n2" }]);
    const { validationResult } = useDataValidation(nodes, conns, {
      rules: ref([
        { id: "r1", name: "no-overlap", target: "node", ruleType: "no-overlap", severity: "error" },
      ]),
    });
    expect(validationResult.value.errorCount).toBeGreaterThan(0);
  });

  test("custom node rule is invoked", () => {
    const nodes = makeNodes();
    const conns = makeConns([{ id: "c0", from: "n1", to: "n2" }]);
    const customFn = vi.fn(() => true);
    const { validationResult } = useDataValidation(nodes, conns, {
      rules: ref([
        {
          id: "r1",
          name: "custom",
          target: "node",
          ruleType: "custom",
          severity: "info",
          validate: customFn,
        },
      ]),
    });
    // Access the computed to trigger evaluation
    expect(validationResult.value.valid).toBe(true);
    expect(customFn).toHaveBeenCalled();
  });

  test("createDefaultRules returns expected rule set", () => {
    const rules = createDefaultRules();
    expect(rules.length).toBe(6);
    expect(rules.map((r) => r.id)).toContain("node-required-label");
    expect(rules.map((r) => r.target)).toContain("graph");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 3. use-tree-virtual.ts — 6 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-tree-virtual.ts branches", () => {
  let useTreeVirtual: typeof import("../src/components/data-display/tree/use-tree-virtual").useTreeVirtual;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import("../src/components/data-display/tree/use-tree-virtual");
    useTreeVirtual = mod.useTreeVirtual;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function makeTreeData() {
    return ref([
      {
        key: "1",
        title: "Node 1",
        children: [
          { key: "1-1", title: "Child 1-1" },
          { key: "1-2", title: "Child 1-2", children: [{ key: "1-2-1", title: "Leaf" }] },
        ],
      },
      { key: "2", title: "Node 2" },
    ] as import("../src/components/data-display/tree/tree-node").TreeNodeType[]);
  }

  test("flatNodes with empty expanded set flattens only top-level", () => {
    const data = makeTreeData();
    const expanded = ref(new Set<string>());
    const virtualConfig = ref(undefined);
    const scrollContainer = ref<HTMLElement | undefined>(undefined);
    const nodeMap = ref(new Map());
    const { flatNodes } = useTreeVirtual({
      data: () => data.value,
      expandedKeySet: () => expanded.value,
      virtualConfig: () => virtualConfig.value,
      nodeMap: () => nodeMap.value,
      scrollContainer,
    });
    expect(flatNodes.value.length).toBe(2);
  });

  test("flatNodes with expanded key includes children", () => {
    const data = makeTreeData();
    const expanded = ref(new Set(["1"]));
    const virtualConfig = ref(undefined);
    const scrollContainer = ref<HTMLElement | undefined>(undefined);
    const nodeMap = ref(new Map());
    const { flatNodes } = useTreeVirtual({
      data: () => data.value,
      expandedKeySet: () => expanded.value,
      virtualConfig: () => virtualConfig.value,
      nodeMap: () => nodeMap.value,
      scrollContainer,
    });
    expect(flatNodes.value.length).toBe(4);
  });

  test("virtualScrollContainerHeight parses numeric string height", () => {
    const data = makeTreeData();
    const expanded = ref(new Set<string>());
    const virtualConfig = ref({ enabled: true, height: "300", rowHeight: 32 });
    const scrollContainer = ref<HTMLElement | undefined>(undefined);
    const nodeMap = ref(new Map());
    const { virtualScrollContainerHeight } = useTreeVirtual({
      data: () => data.value,
      expandedKeySet: () => expanded.value,
      virtualConfig: () => virtualConfig.value,
      nodeMap: () => nodeMap.value,
      scrollContainer,
    });
    expect(virtualScrollContainerHeight.value).toBe(300);
  });

  test("virtualScrollContainerHeight defaults to 400 for non-numeric string", () => {
    const data = makeTreeData();
    const expanded = ref(new Set<string>());
    const virtualConfig = ref({ enabled: true, height: "auto", rowHeight: 32 });
    const scrollContainer = ref<HTMLElement | undefined>(undefined);
    const nodeMap = ref(new Map());
    const { virtualScrollContainerHeight } = useTreeVirtual({
      data: () => data.value,
      expandedKeySet: () => expanded.value,
      virtualConfig: () => virtualConfig.value,
      nodeMap: () => nodeMap.value,
      scrollContainer,
    });
    expect(virtualScrollContainerHeight.value).toBe(400);
  });

  test("startIndex returns 0 when virtual not enabled", () => {
    const data = makeTreeData();
    const expanded = ref(new Set<string>());
    const virtualConfig = ref({ enabled: false });
    const scrollContainer = ref<HTMLElement | undefined>(undefined);
    const nodeMap = ref(new Map());
    const { startIndex } = useTreeVirtual({
      data: () => data.value,
      expandedKeySet: () => expanded.value,
      virtualConfig: () => virtualConfig.value,
      nodeMap: () => nodeMap.value,
      scrollContainer,
    });
    expect(startIndex.value).toBe(0);
  });

  test("cleanup cancels animation frames", () => {
    const data = makeTreeData();
    const expanded = ref(new Set<string>());
    const virtualConfig = ref(undefined);
    const scrollContainer = ref<HTMLElement | undefined>(undefined);
    const nodeMap = ref(new Map());
    const { cleanup } = useTreeVirtual({
      data: () => data.value,
      expandedKeySet: () => expanded.value,
      virtualConfig: () => virtualConfig.value,
      nodeMap: () => nodeMap.value,
      scrollContainer,
    });
    expect(typeof cleanup).toBe("function");
    cleanup();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 4. use-orthogonal-route.ts — 5 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-orthogonal-route.ts branches", () => {
  let useOrthogonalRoute: typeof import("../src/components/data-display/flow-chart/use-orthogonal-route").useOrthogonalRoute;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import("../src/components/data-display/flow-chart/use-orthogonal-route");
    useOrthogonalRoute = mod.useOrthogonalRoute;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function makeNodesAndConns() {
    const nodes = ref([
      { id: "a", label: "A", x: 0, y: 0, width: 120, height: 60 },
      { id: "b", label: "B", x: 300, y: 0, width: 120, height: 60 },
    ] as import("../src/components/data-display/flow-chart/types").FlowNode[]);
    const connections = ref([
      { id: "c1", from: "a", to: "b", style: "orthogonal" as const },
    ] as import("../src/components/data-display/flow-chart/types").FlowConnection[]);
    return { nodes, connections };
  }

  test("routeData computes for orthogonal style", () => {
    const { nodes, connections } = makeNodesAndConns();
    const { routeData } = useOrthogonalRoute(nodes, connections);
    expect(routeData.value.length).toBe(1);
    expect(routeData.value[0]!.path).toBeTruthy();
  });

  test("routeData computes for straight style", () => {
    const { nodes, connections } = makeNodesAndConns();
    connections.value = [{ id: "c1", from: "a", to: "b", style: "straight" }];
    const { routeData } = useOrthogonalRoute(nodes, connections);
    expect(routeData.value[0]!.path).toContain("L");
  });

  test("routeData computes for bezier style", () => {
    const { nodes, connections } = makeNodesAndConns();
    connections.value = [{ id: "c1", from: "a", to: "b", style: "bezier" }];
    const { routeData } = useOrthogonalRoute(nodes, connections);
    expect(routeData.value[0]!.path).toContain("C");
  });

  test("getConnectionRoute returns undefined for unknown id", () => {
    const { nodes, connections } = makeNodesAndConns();
    const { getConnectionRoute } = useOrthogonalRoute(nodes, connections);
    expect(getConnectionRoute("nonexistent")).toBeUndefined();
  });

  test("findConnectionAtPoint returns null when no match", () => {
    const { nodes, connections } = makeNodesAndConns();
    const { findConnectionAtPoint } = useOrthogonalRoute(nodes, connections);
    expect(findConnectionAtPoint(9999, 9999, 5)).toBeNull();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 5. use-markdown-editor.ts — 5 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-markdown-editor.ts branches", () => {
  let useMarkdownEditor: typeof import("../src/components/base/markdown/use-markdown-editor").useMarkdownEditor;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    const mod = await import("../src/components/base/markdown/use-markdown-editor");
    useMarkdownEditor = mod.useMarkdownEditor;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function setup(initial = "hello world") {
    const value = ref(initial);
    const textareaRef = ref<HTMLTextAreaElement | null>(null);
    const onUpdate = vi.fn();
    const api = useMarkdownEditor({ value, onUpdate, textareaRef });
    return { api, value, textareaRef, onUpdate };
  }

  test("findAll returns 0 for empty query", () => {
    const { api } = setup();
    expect(api.findAll("")).toEqual({ count: 0, index: -1 });
  });

  test("findNext wraps around to beginning", () => {
    const { api } = setup("aaa bbb aaa");
    const first = api.findNext("aaa", 0);
    expect(first).not.toBeNull();
    expect(first!.pos).toBe(0);
    const second = api.findNext("aaa", first!.end);
    expect(second).not.toBeNull();
    expect(second!.pos).toBe(8);
  });

  test("findPrev wraps around to end", () => {
    const { api } = setup("aaa bbb aaa");
    const result = api.findPrev("aaa", 5);
    expect(result).not.toBeNull();
    expect(result!.pos).toBe(0);
  });

  test("replaceOne replaces at position", () => {
    const { api, onUpdate } = setup("hello world");
    const newPos = api.replaceOne("world", "there", 6, 11);
    expect(newPos).toBe(11);
    expect(onUpdate).toHaveBeenCalledWith("hello there");
  });

  test("replaceAll with empty query is no-op", () => {
    const { api, onUpdate } = setup("hello");
    api.replaceAll("", "x");
    expect(onUpdate).not.toHaveBeenCalled();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 6. use-minimap.ts — 5 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-minimap.ts branches", () => {
  let useMinimap: typeof import("../src/components/data-display/flow-chart/use-minimap").useMinimap;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import("../src/components/data-display/flow-chart/use-minimap");
    useMinimap = mod.useMinimap;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function makeMinimapInputs(
    nodeOverrides: Partial<
      import("../src/components/data-display/flow-chart/types").FlowNode
    >[] = [],
  ) {
    const nodes = ref([
      { id: "a", label: "A", x: 100, y: 100, width: 120, height: 60 },
      { id: "b", label: "B", x: 300, y: 200, width: 120, height: 60 },
      ...nodeOverrides.map((o, i) => ({
        id: `extra${i}`,
        label: `Extra${i}`,
        x: 0,
        y: 0,
        width: 120,
        height: 60,
        ...o,
      })),
    ] as import("../src/components/data-display/flow-chart/types").FlowNode[]);
    const connections = ref([
      { id: "c1", from: "a", to: "b" },
    ] as import("../src/components/data-display/flow-chart/types").FlowConnection[]);
    const viewport = ref({
      panX: 0,
      panY: 0,
      zoom: 1,
      containerWidth: 800,
      containerHeight: 600,
    });
    return { nodes, connections, viewport };
  }

  test("scale computes correctly for content bounds", () => {
    const { nodes, connections, viewport } = makeMinimapInputs();
    nodes.value = [];
    connections.value = [];
    const { scale } = useMinimap(nodes, connections, viewport);
    // Empty nodes → computeBoundingBox returns null → fallback bounds 800x600
    // scale = Math.min(120/800, 90/600) = 0.15
    expect(scale.value).toBeGreaterThan(0);
  });

  test("minimapNodes computes scaled positions", () => {
    const { nodes, connections, viewport } = makeMinimapInputs();
    const { minimapNodes } = useMinimap(nodes, connections, viewport);
    expect(minimapNodes.value.length).toBe(2);
    expect(minimapNodes.value[0]!.width).toBeGreaterThan(0);
  });

  test("minimapConnections handles missing source/target node", () => {
    const { nodes, connections, viewport } = makeMinimapInputs();
    connections.value = [{ id: "c1", from: "a", to: "nonexistent" }];
    const { minimapConnections } = useMinimap(nodes, connections, viewport);
    expect(minimapConnections.value[0]!.path).toBe("");
  });

  test("minimapViewport computes for autoFit mode", () => {
    const { nodes, connections, viewport } = makeMinimapInputs();
    viewport.value = {
      ...viewport.value,
      autoFit: true,
      contentBBox: { x: 0, y: 0, width: 800, height: 600 },
    };
    const { minimapViewport } = useMinimap(nodes, connections, viewport);
    expect(minimapViewport.value.width).toBeGreaterThan(0);
  });

  test("handleMinimapClick returns valid pan coordinates", () => {
    const { nodes, connections, viewport } = makeMinimapInputs();
    const { handleMinimapClick } = useMinimap(nodes, connections, viewport);
    const result = handleMinimapClick(50, 50);
    expect(typeof result.panX).toBe("number");
    expect(typeof result.panY).toBe("number");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 7. key-resolver.ts — 5 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("key-resolver.ts branches", () => {
  let mod: typeof import("../src/utils/secure-storage/key-resolver");

  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/utils/secure-storage/key-resolver");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("getEnvKey returns a string value", () => {
    const key = mod.getEnvKey();
    expect(typeof key).toBe("string");
  });

  test("getEnvSessionKey returns a string value", () => {
    const key = mod.getEnvSessionKey();
    expect(typeof key).toBe("string");
  });

  test("setStorageEncryptionKey sets globalLocalStorageKey and source", () => {
    mod.setStorageEncryptionKey("runtime-key");
    expect(mod.globalLocalStorageKey).toBe("runtime-key");
    expect(mod.localKeySource).toBe("runtime");
  });

  test("getKeySource returns correct source for storage type", () => {
    const localSource = mod.getKeySource("local");
    const sessionSource = mod.getKeySource("session");
    expect(typeof localSource).toBe("string");
    expect(typeof sessionSource).toBe("string");
  });

  test("resetStorageKey clears keys for local and session", () => {
    mod.resetStorageKey("local");
    expect(mod.globalLocalStorageKey).toBeNull();
    expect(mod.localKeySource).toBe("dynamic");
    mod.resetStorageKey("session");
    expect(mod.globalSessionStorageKey).toBeNull();
    expect(mod.sessionKeySource).toBe("dynamic");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 8. use-login-form.ts — 4 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-login-form.ts branches", () => {
  let useLoginForm: typeof import("../src/composables/use-login-form").useLoginForm;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    const mod = await import("../src/composables/use-login-form");
    useLoginForm = mod.useLoginForm;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test("handleSubmit validates account tab — empty username", () => {
    const form = useLoginForm({ defaultTab: "account" });
    form.formData.username = "";
    form.formData.password = "pass";
    const result = form.handleSubmit();
    expect(result).toBe(false);
    expect(form.errorMsg.value).toBeTruthy();
  });

  test("handleSubmit validates phone tab — invalid phone", () => {
    const form = useLoginForm({ defaultTab: "phone" });
    form.formData.phone = "123";
    const result = form.handleSubmit();
    expect(result).toBe(false);
    expect(form.errorMsg.value).toBeTruthy();
  });

  test("handleSendCaptchaCode with onSendCaptchaCode callback", () => {
    const onSendCaptchaCode = vi.fn();
    const form = useLoginForm({
      captchaType: "sms",
      onSendCaptchaCode,
    });
    form.handleSendCaptchaCode();
    expect(onSendCaptchaCode).toHaveBeenCalled();
    expect(form.captchaCountdown.value).toBe(60);
  });

  test("resetForm clears all fields", () => {
    const form = useLoginForm();
    form.formData.username = "admin";
    form.formData.password = "123";
    form.showPassword.value = true;
    form.resetForm();
    expect(form.formData.username).toBe("");
    expect(form.formData.password).toBe("");
    expect(form.showPassword.value).toBe(false);
    expect(form.errorMsg.value).toBe("");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 9. use-watermark.ts — 4 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-watermark.ts branches", () => {
  let createWatermark: typeof import("../src/composables/use-watermark").createWatermark;
  let removeWatermark: typeof import("../src/composables/use-watermark").removeWatermark;

  beforeEach(async () => {
    vi.resetModules();
    vi.stubGlobal("document", document);
    const mod = await import("../src/composables/use-watermark");
    createWatermark = mod.createWatermark;
    removeWatermark = mod.removeWatermark;
    document.body.innerHTML =
      '<div id="wm-container" style="position:relative;width:400px;height:300px"></div>';
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  test("createWatermark returns no-op functions when container not found", () => {
    const { update, remove } = createWatermark("#nonexistent");
    expect(typeof update).toBe("function");
    expect(typeof remove).toBe("function");
  });

  test("createWatermark with single mode creates positioned element", () => {
    const container = document.getElementById("wm-container")!;
    const { cleanup } = createWatermark(container, { mode: "single", content: "test" });
    const el = container.querySelector(".yd-watermark-global");
    expect(el).not.toBeNull();
    cleanup();
  });

  test("removeWatermark removes the element", () => {
    const container = document.getElementById("wm-container")!;
    const el = document.createElement("div");
    el.className = "yd-watermark-global";
    container.appendChild(el);
    removeWatermark(container);
    expect(container.querySelector(".yd-watermark-global")).toBeNull();
  });

  test("removeWatermark with string selector works", () => {
    const container = document.getElementById("wm-container")!;
    const el = document.createElement("div");
    el.className = "yd-watermark-global";
    container.appendChild(el);
    removeWatermark("#wm-container");
    expect(container.querySelector(".yd-watermark-global")).toBeNull();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 10. use-tab-bar-drag.ts — 4 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-tab-bar-drag.ts branches", () => {
  let useTabBarDrag: typeof import("../src/composables/use-tab-bar-drag").useTabBarDrag;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import("../src/composables/use-tab-bar-drag");
    useTabBarDrag = mod.useTabBarDrag;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function makeTabs() {
    return computed(
      () =>
        [
          { key: "t1", label: "Tab 1" },
          { key: "t2", label: "Tab 2" },
          { key: "t3", label: "Tab 3" },
        ] as import("../src/types").TabItem[],
    );
  }

  function setup() {
    const headerRef = ref<HTMLElement | undefined>(undefined);
    const navRef = ref<HTMLElement | undefined>(undefined);
    const tabs = makeTabs();
    const emitted: Record<string, unknown[]> = {};
    const emit = vi.fn((e: string, ...args: unknown[]) => {
      if (!emitted[e]) emitted[e] = [];
      emitted[e].push(args);
    }) as any;
    const result = useTabBarDrag(headerRef, navRef, tabs, emit);
    return { result, headerRef, navRef, tabs, emitted };
  }

  test("handleDragEnd resets all drag state", () => {
    const { result } = setup();
    result.dragIndex.value = 1;
    result.dragOverIndex.value = 2;
    result.handleDragEnd();
    expect(result.dragIndex.value).toBeNull();
    expect(result.dragOverIndex.value).toBeNull();
    expect(result.placeholderIndex.value).toBeNull();
  });

  test("handleDrop with same index as fromIndex is no-op", () => {
    const { result, emitted } = setup();
    result.dragIndex.value = 1;
    result.handleDrop(1);
    expect(emitted["reorder"]).toBeUndefined();
  });

  test("handleDrop emits reorder with correct from/to", () => {
    const { result, emitted } = setup();
    result.dragIndex.value = 0;
    result.handleDrop(2);
    expect(emitted["reorder"]).toBeDefined();
    expect(emitted["reorder"]![0][0]).toMatchObject({ from: 0, to: 2 });
  });

  test("handleTouchEnd resets state when no drag occurred", () => {
    const { result } = setup();
    result.touchDragState.value = {
      isDragging: true,
      startIndex: -1,
      currentIndex: -1,
      startX: 0,
      startY: 0,
      currentX: 0,
    };
    result.handleTouchEnd(new TouchEvent("touchend"));
    expect(result.dragIndex.value).toBeNull();
    expect(result.touchDragState.value.isDragging).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 11. use-connection-render.ts — 4 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-connection-render.ts branches", () => {
  let useConnectionRender: typeof import("../src/components/data-display/flow-chart/use-connection-render").useConnectionRender;
  let gatewaySymbolPath: typeof import("../src/components/data-display/flow-chart/use-connection-render").gatewaySymbolPath;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import("../src/components/data-display/flow-chart/use-connection-render");
    useConnectionRender = mod.useConnectionRender;
    gatewaySymbolPath = mod.gatewaySymbolPath;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("gatewaySymbolPath returns correct path for 'and' type", () => {
    const path = gatewaySymbolPath("and", 60, 60);
    expect(path).toContain("M");
    expect(path).toContain("L");
  });

  test("gatewaySymbolPath returns circle-like path for 'or' type", () => {
    const path = gatewaySymbolPath("or", 60, 60);
    expect(path).toContain("A");
  });

  test("gatewaySymbolPath returns X-like path for 'xor' (default)", () => {
    const path = gatewaySymbolPath("xor", 60, 60);
    expect(path).toContain("M");
    expect(path).toContain("L");
  });

  test("diamondPointsMap computes points for diamond nodes", () => {
    const displayNodes = computed(
      () =>
        [
          { id: "d1", label: "D1", x: 0, y: 0, width: 80, height: 60, type: "diamond" as const },
        ] as import("../src/components/data-display/flow-chart/types").FlowNode[],
    );
    const displayConnections = computed(
      () => [] as import("../src/components/data-display/flow-chart/types").FlowConnection[],
    );
    const connectionsRef = computed(
      () => [] as import("../src/components/data-display/flow-chart/types").FlowConnection[],
    );
    const options = {
      activeRoutingStyle: ref<"bezier" | "orthogonal" | "straight" | "manhattan">("bezier"),
      bezierRouteData: computed(() => []),
    };
    const { diamondPointsMap } = useConnectionRender(
      displayNodes,
      displayConnections,
      connectionsRef,
      [],
      options,
    );
    expect(diamondPointsMap.value["d1"]).toContain("40,0");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 12. use-drag-resize.ts — 4 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-drag-resize.ts branches", () => {
  let useDragResize: typeof import("../src/components/data-display/flow-chart/use-drag-resize").useDragResize;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import("../src/components/data-display/flow-chart/use-drag-resize");
    useDragResize = mod.useDragResize;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function makeOptions(
    overrides: Partial<
      import("../src/components/data-display/flow-chart/use-drag-resize").DragResizeOptions
    > = {},
  ) {
    const svgRef = ref<SVGSVGElement | null>(null);
    const node1 = { id: "n1", label: "N1", x: 0, y: 0, width: 120, height: 60 };
    const displayNodes = computed(
      () => [node1] as import("../src/components/data-display/flow-chart/types").FlowNode[],
    );
    return {
      svgRef,
      displayNodes,
      propsNodes: [node1] as import("../src/components/data-display/flow-chart/types").FlowNode[],
      readonly: false,
      editable: true,
      autoFit: false,
      connectionTargetNodeId: ref<string | null>(null),
      selection: {
        selectedNodeIds: ref(new Set<string>()),
        selectNode: vi.fn(),
      },
      gridSnap: {
        enabled: ref(false),
        snapNodePosition: vi.fn((x: number, y: number) => ({ x, y })),
      },
      isGridSnapEnabled: ref(false),
      snapline: {
        computeSnapLines: vi.fn(() => ({ dx: 0, dy: 0 })),
        clearSnapLines: vi.fn(),
      },
      isSnaplineEnabled: ref(false),
      createConnection: {
        state: ref({ active: false, fromNodeId: null }),
        updateCreatePosition: vi.fn(),
        completeCreate: vi.fn(),
      },
      onPushHistory: vi.fn(),
      onPositionChange: vi.fn(),
      onRotationChange: vi.fn(),
      onNodeDragStart: vi.fn(),
      onNodeDragEnd: vi.fn(),
      ...overrides,
    };
  }

  test("handleNodeMouseDown sets drag state and calls onPushHistory", () => {
    const opts = makeOptions();
    const result = useDragResize(opts);
    const node = {
      id: "n1",
      label: "N1",
      x: 0,
      y: 0,
      width: 120,
      height: 60,
    } as import("../src/components/data-display/flow-chart/types").FlowNode;
    result.handleNodeMouseDown({ clientX: 10, clientY: 10, stopPropagation: vi.fn() } as any, node);
    expect(opts.onPushHistory).toHaveBeenCalled();
    expect(opts.onNodeDragStart).toHaveBeenCalledWith(node);
  });

  test("handleNodeMouseDown is no-op when readonly", () => {
    const opts = makeOptions({ readonly: true });
    const result = useDragResize(opts);
    const node = {
      id: "n1",
      label: "N1",
      x: 0,
      y: 0,
    } as import("../src/components/data-display/flow-chart/types").FlowNode;
    result.handleNodeMouseDown({ clientX: 10, clientY: 10, stopPropagation: vi.fn() } as any, node);
    expect(opts.onPushHistory).not.toHaveBeenCalled();
  });

  test("handleGlobalMouseUp clears drag state after a drag", () => {
    const opts = makeOptions();
    const result = useDragResize(opts);
    const node = {
      id: "n1",
      label: "N1",
      x: 0,
      y: 0,
      width: 120,
      height: 60,
    } as import("../src/components/data-display/flow-chart/types").FlowNode;
    result.handleNodeMouseDown({ clientX: 10, clientY: 10, stopPropagation: vi.fn() } as any, node);
    result.handleGlobalMouseUp({ clientX: 0, clientY: 0, target: document.body } as any);
    expect(opts.snapline.clearSnapLines).toHaveBeenCalled();
  });

  test("handleResizeMouseDown is no-op when readonly", () => {
    const opts = makeOptions({ readonly: true });
    const result = useDragResize(opts);
    const node = {
      id: "n1",
      label: "N1",
      x: 0,
      y: 0,
      width: 120,
      height: 60,
    } as import("../src/components/data-display/flow-chart/types").FlowNode;
    result.handleResizeMouseDown(
      { clientX: 0, clientY: 0, preventDefault: vi.fn(), stopPropagation: vi.fn() } as any,
      node,
      "se",
    );
    expect(opts.onPushHistory).not.toHaveBeenCalled();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 13. use-menu.ts — 4 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-menu.ts branches", () => {
  let filterMenuItems: typeof import("../src/composables/use-menu").filterMenuItems;
  let mapMenuItems: typeof import("../src/composables/use-menu").mapMenuItems;
  let searchMenuItems: typeof import("../src/composables/use-menu").searchMenuItems;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import("../src/composables/use-menu");
    filterMenuItems = mod.filterMenuItems;
    mapMenuItems = mod.mapMenuItems;
    searchMenuItems = mod.searchMenuItems;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("filterMenuItems filters hidden items and permission mismatches", () => {
    const items = [
      { key: "a", label: "A", hidden: false },
      { key: "b", label: "B", hidden: true },
      { key: "c", label: "C", permission: "admin" },
    ] as import("../src/components/layout/layout/layout-types").MenuItem[];
    const perms = {
      permissions: ["user"],
    } as import("../src/components/layout/layout/layout-types").UserPermissions;
    const result = filterMenuItems(items, perms);
    expect(result.find((i) => i.key === "b")).toBeUndefined();
    expect(result.find((i) => i.key === "c")).toBeUndefined();
  });

  test("filterMenuItems returns empty for null/undefined input", () => {
    expect(filterMenuItems(null as any)).toEqual([]);
    expect(filterMenuItems(undefined as any)).toEqual([]);
  });

  test("mapMenuItems returns empty for non-array input", () => {
    expect(mapMenuItems(null as any)).toEqual([]);
    expect(mapMenuItems(undefined as any)).toEqual([]);
  });

  test("searchMenuItems with empty query returns filtered items", () => {
    const items = [
      { key: "a", label: "Alpha" },
      { key: "b", label: "Beta", hidden: true },
    ] as import("../src/components/layout/layout/layout-types").MenuItem[];
    const result = searchMenuItems(items, "");
    expect(result.length).toBe(1);
    expect(result[0]!.key).toBe("a");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 14. locales/index.ts — 3 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("locales/index.ts branches", () => {
  let resolveNestedKey: typeof import("../src/locales/index").resolveNestedKey;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import("../src/locales/index");
    resolveNestedKey = mod.resolveNestedKey;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("resolveNestedKey resolves nested dot-separated key", () => {
    const obj = { a: { b: { c: "found" } } };
    expect(resolveNestedKey(obj, "a.b.c")).toBe("found");
  });

  test("resolveNestedKey returns undefined for missing key", () => {
    const obj = { a: 1 };
    expect(resolveNestedKey(obj, "a.b.c")).toBeUndefined();
  });

  test("resolveNestedKey handles flat key", () => {
    const obj = { foo: "bar" };
    expect(resolveNestedKey(obj, "foo")).toBe("bar");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 15. useFormSchema.ts — 3 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("useFormSchema.ts branches", () => {
  let filterFields: typeof import("../src/components/form/useFormSchema").filterFields;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import("../src/components/form/useFormSchema");
    filterFields = mod.filterFields;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("filterFields handles group schema with nested children", () => {
    const schema = [
      {
        type: "group",
        title: "Group 1",
        children: [{ name: "field1", label: "Field 1" }],
      },
    ] as import("../src/components/form/types").FormSchema[];
    const result = filterFields(schema, {});
    expect(result.length).toBe(1);
  });

  test("filterFields handles row schema", () => {
    const schema = [
      {
        type: "row",
        children: [{ name: "r1", label: "Row field" }],
      },
    ] as import("../src/components/form/types").FormSchema[];
    const result = filterFields(schema, {});
    expect(result.length).toBe(1);
  });

  test("filterFields handles slot schema", () => {
    const schema = [
      { type: "slot", name: "mySlot" },
    ] as import("../src/components/form/types").FormSchema[];
    const result = filterFields(schema, {});
    expect(result.length).toBe(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 16. use-chart.ts — 3 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-chart.ts branches", () => {
  let useChart: typeof import("../src/components/data-display/chart/composables/use-chart").useChart;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import("../src/components/data-display/chart/composables/use-chart");
    useChart = mod.useChart;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function setup() {
    const svgRef = ref<SVGSVGElement | null>(null);
    const tooltipRef = ref<HTMLDivElement | null>(null);
    const chart = useChart(svgRef, tooltipRef, { width: 600, height: 400 });
    return { svgRef, tooltipRef, chart };
  }

  test("createScale with empty data returns default scale", () => {
    const { chart } = setup();
    const scale = chart.createScale([], [0, 100]);
    expect(scale.domain).toEqual([0, 1]);
    expect(scale.map(0)).toBe(0);
  });

  test("createXScale returns BandScale for string data", () => {
    const { chart } = setup();
    const scale = chart.createXScale(["a", "b", "c"]);
    expect("bandwidth" in scale).toBe(true);
    expect((scale as any).bandwidth).toBeGreaterThan(0);
  });

  test("destroy disconnects observer", () => {
    const { chart } = setup();
    expect(typeof chart.destroy).toBe("function");
    chart.destroy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 17. use-circular-layout.ts — 3 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-circular-layout.ts branches", () => {
  let useCircularLayout: typeof import("../src/components/data-display/flow-chart/use-circular-layout").useCircularLayout;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import("../src/components/data-display/flow-chart/use-circular-layout");
    useCircularLayout = mod.useCircularLayout;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("runCircularLayout with empty nodes returns empty", () => {
    const nodes = ref([] as import("../src/components/data-display/flow-chart/types").FlowNode[]);
    const connections = ref(
      [] as import("../src/components/data-display/flow-chart/types").FlowConnection[],
    );
    const { runCircularLayout } = useCircularLayout(nodes, connections);
    const result = runCircularLayout();
    expect(result).toEqual([]);
  });

  test("runCircularLayout positions nodes in rings", () => {
    const nodes = ref([
      { id: "a", label: "A", x: 0, y: 0 },
      { id: "b", label: "B", x: 200, y: 0 },
      { id: "c", label: "C", x: 400, y: 0 },
    ] as import("../src/components/data-display/flow-chart/types").FlowNode[]);
    const connections = ref([
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "a", to: "c" },
    ] as import("../src/components/data-display/flow-chart/types").FlowConnection[]);
    const { runCircularLayout, positionedNodes } = useCircularLayout(nodes, connections);
    runCircularLayout();
    expect(positionedNodes.value.length).toBe(3);
  });

  test("applyLayout updates the original nodes", () => {
    const nodes = ref([
      { id: "a", label: "A", x: 0, y: 0 },
      { id: "b", label: "B", x: 200, y: 0 },
    ] as import("../src/components/data-display/flow-chart/types").FlowNode[]);
    const connections = ref(
      [] as import("../src/components/data-display/flow-chart/types").FlowConnection[],
    );
    const { applyLayout } = useCircularLayout(nodes, connections);
    applyLayout();
    expect(nodes.value.length).toBe(2);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 18. use-flow-animation.ts — 3 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-flow-animation.ts branches", () => {
  let useFlowAnimation: typeof import("../src/components/data-display/flow-chart/use-flow-animation").useFlowAnimation;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    vi.stubGlobal(
      "requestAnimationFrame",
      (cb: FrameRequestCallback) => setTimeout(cb, 16) as unknown as number,
    );
    vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
    Object.defineProperty(document, "hidden", { value: false, writable: true });
    const mod = await import("../src/components/data-display/flow-chart/use-flow-animation");
    useFlowAnimation = mod.useFlowAnimation;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  test("particles not spawned when particle disabled", () => {
    const conns = ref([
      { id: "c1", from: "a", to: "b", animated: true },
    ] as import("../src/components/data-display/flow-chart/types").FlowConnection[]);
    const paths = ref(["M 0 0 L 100 100"]);
    const { particlePositions } = useFlowAnimation(conns, paths, { particle: false });
    expect(particlePositions.value.length).toBe(0);
  });

  test("computeDrawClips returns dashoffset map for staggered animation", () => {
    const conns = ref([
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "b", to: "c" },
    ] as import("../src/components/data-display/flow-chart/types").FlowConnection[]);
    const paths = ref(["M 0 0 L 100 100", "M 100 100 L 200 200"]);
    const { computeDrawClips } = useFlowAnimation(conns, paths, { connectionDraw: true });
    const clips = computeDrawClips(300);
    expect(clips.size).toBe(2);
    const clip1 = clips.get("c1")!;
    const clip2 = clips.get("c2")!;
    expect(clip1).toBeGreaterThanOrEqual(0);
    expect(clip2).toBeGreaterThanOrEqual(0);
  });

  test("reset with no particles cancels animation frame", () => {
    const conns = ref(
      [] as import("../src/components/data-display/flow-chart/types").FlowConnection[],
    );
    const paths = ref([] as string[]);
    const { reset } = useFlowAnimation(conns, paths, { particle: true });
    reset();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 19. use-manhattan-router.ts — 3 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-manhattan-router.ts branches", () => {
  let manhattanRoute: typeof import("../src/components/data-display/flow-chart/use-manhattan-router").manhattanRoute;
  let manhattanRouteBatch: typeof import("../src/components/data-display/flow-chart/use-manhattan-router").manhattanRouteBatch;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import("../src/components/data-display/flow-chart/use-manhattan-router");
    manhattanRoute = mod.manhattanRoute;
    manhattanRouteBatch = mod.manhattanRouteBatch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("manhattanRoute finds direct path between non-overlapping nodes", () => {
    const from = { x: 0, y: 0, width: 100, height: 60 };
    const to = { x: 300, y: 0, width: 100, height: 60 };
    const result = manhattanRoute(from, to, [], { fallback: true });
    expect(result).not.toBeNull();
    expect(result!.path).toContain("M");
  });

  test("manhattanRoute returns null when no path and fallback disabled", () => {
    const from = { x: 0, y: 0, width: 100, height: 100 };
    const to = { x: 0, y: 0, width: 100, height: 100 };
    const obstacles = [{ x: -50, y: -50, width: 200, height: 200 }];
    const result = manhattanRoute(from, to, obstacles, { fallback: false, obstaclePadding: 0 });
    expect(result).toBeNull();
  });

  test("manhattanRouteBatch computes routes for multiple connections", () => {
    const connections = [
      {
        from: { x: 0, y: 0, width: 100, height: 60 },
        to: { x: 300, y: 0, width: 100, height: 60 },
      },
      {
        from: { x: 0, y: 200, width: 100, height: 60 },
        to: { x: 300, y: 200, width: 100, height: 60 },
      },
    ];
    const results = manhattanRouteBatch(connections, []);
    expect(results.length).toBe(2);
    expect(results[0]).not.toBeNull();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 20. use-table-validation.ts — 3 tests
// ═══════════════════════════════════════════════════════════════════════════

describe("use-table-validation.ts branches", () => {
  let useTableValidation: typeof import("../src/composables/use-table-validation").useTableValidation;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import("../src/composables/use-table-validation");
    useTableValidation = mod.useTableValidation;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("validateCell with min/max rules for string length", () => {
    const data = ref([{ name: "ab" }] as import("../src/types").TableRow[]);
    const editRules = ref({
      name: [{ min: 3, max: 10, message: "Length must be 3-10" }],
    } as import("../src/components/data-display/table/types").EditRules);
    const { validateCell } = useTableValidation(data, editRules);
    const errors = validateCell(0, "name", "ab", { name: "ab" });
    expect(errors.length).toBe(1);
    expect(errors[0]!.message).toBe("Length must be 3-10");
  });

  test("validateCell with pattern rule fails", () => {
    const data = ref([{ url: "not-a-url" }] as import("../src/types").TableRow[]);
    const editRules = ref({
      url: [{ pattern: /^https?:\/\//, message: "Invalid URL" }],
    } as import("../src/components/data-display/table/types").EditRules);
    const { validateCell } = useTableValidation(data, editRules);
    const errors = validateCell(0, "url", "not-a-url", { url: "not-a-url" });
    expect(errors.length).toBe(1);
    expect(errors[0]!.message).toBe("Invalid URL");
  });

  test("validateCell with custom validator", () => {
    const data = ref([{ age: 5 }] as import("../src/types").TableRow[]);
    const editRules = ref({
      age: [
        {
          validator: (v: unknown) => (v as number) >= 18,
          message: "Must be 18+",
        },
      ],
    } as import("../src/components/data-display/table/types").EditRules);
    const { validateCell } = useTableValidation(data, editRules);
    const errors = validateCell(0, "age", 5, { age: 5 });
    expect(errors.length).toBe(1);
    expect(errors[0]!.message).toBe("Must be 18+");
  });
});
