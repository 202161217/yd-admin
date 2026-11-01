/**
 * branch-push-5 — Cover remaining uncovered branches in non-.vue composable/utility files.
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { ref, nextTick, shallowRef, computed } from "vue";

vi.mock("../src/utils/sanitize-html.js", () => ({ sanitizeHtml: (s: string) => s }));

afterEach(() => {
  document.body.innerHTML = "";
});

import { useOrthogonalRoute } from "../src/components/data-display/flow-chart/use-orthogonal-route";
import { useDataValidation } from "../src/components/data-display/flow-chart/use-data-validation";
import { useTreeVirtual } from "../src/components/data-display/tree/use-tree-virtual";
import { useMarkdownEditor } from "../src/components/base/markdown/use-markdown-editor";
import { useMinimap } from "../src/components/data-display/flow-chart/use-minimap";
import { useTabBarDrag } from "../src/composables/use-tab-bar-drag";
import { createWatermark, removeWatermark } from "../src/composables/use-watermark";
import * as keyResolver from "../src/utils/secure-storage/key-resolver";
import { YdTreeNode } from "../src/components/data-display/tree/tree-node";
import { useLoginForm } from "../src/composables/use-login-form";
import {
  useConnectionRender,
  gatewaySymbolPath,
} from "../src/components/data-display/flow-chart/use-connection-render";
import { useDragResize } from "../src/components/data-display/flow-chart/use-drag-resize";
import * as menuMod from "../src/composables/use-menu";
import * as localeMod from "../src/locales/index";
import { useChart } from "../src/components/data-display/chart/composables/use-chart";
import { useFlowAnimation } from "../src/components/data-display/flow-chart/use-flow-animation";
import { useChat } from "../src/composables/use-chat";
import { useCircularLayout } from "../src/components/data-display/flow-chart/use-circular-layout";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

// ═══════════════════════════════════════════════════════════════════════
// 1. use-orthogonal-route.ts
// ═══════════════════════════════════════════════════════════════════════
describe("use-orthogonal-route branch coverage", () => {
  const n1: FlowNode = { id: "a", label: "A", type: "rect", x: 0, y: 0, width: 120, height: 60 };
  const n2: FlowNode = { id: "b", label: "B", type: "rect", x: 300, y: 0, width: 120, height: 60 };
  const n3: FlowNode = {
    id: "c",
    label: "C",
    type: "rect",
    x: 300,
    y: 200,
    width: 120,
    height: 60,
  };

  test("missing from/to bounds returns empty path", () => {
    const route = useOrthogonalRoute(ref([n1]), ref([{ id: "c1", from: "a", to: "z" }]));
    expect(route.routeData.value[0].path).toBe("");
    expect(route.routeData.value[0].segments).toEqual([]);
  });

  test("straight style produces L path", () => {
    const route = useOrthogonalRoute(
      ref([n1, n2]),
      ref([{ id: "c1", from: "a", to: "b", style: "straight" }]),
    );
    expect(route.routeData.value[0].path).toContain("M ");
    expect(route.routeData.value[0].path).toContain("L ");
    expect(route.routeData.value[0].segments.length).toBe(1);
  });

  test("bezier style with vertical direction produces cubic path", () => {
    const a: FlowNode = { id: "a", label: "A", type: "rect", x: 0, y: 0 };
    const b: FlowNode = { id: "b", label: "B", type: "rect", x: 0, y: 200 };
    const route = useOrthogonalRoute(
      ref([a, b]),
      ref([{ id: "c1", from: "a", to: "b", style: "bezier" }]),
    );
    expect(route.routeData.value[0].path).toContain("C ");
  });

  test("orthogonal style with obstacle avoidance", () => {
    const obs: FlowNode = {
      id: "o",
      label: "O",
      type: "rect",
      x: 150,
      y: -20,
      width: 20,
      height: 100,
    };
    const route = useOrthogonalRoute(
      ref([n1, n2, obs]),
      ref([{ id: "c1", from: "a", to: "b", style: "orthogonal" }]),
    );
    expect(route.routeData.value[0].segments.length).toBeGreaterThan(0);
  });

  test("getConnectionRoute returns undefined for missing id", () => {
    const route = useOrthogonalRoute(ref([n1, n2]), ref([{ id: "c1", from: "a", to: "b" }]));
    expect(route.getConnectionRoute("nonexistent")).toBeUndefined();
  });

  test("findConnectionAtPoint with threshold", () => {
    const route = useOrthogonalRoute(ref([n1, n2]), ref([{ id: "c1", from: "a", to: "b" }]));
    const result = route.findConnectionAtPoint(240, 30, 50);
    expect(result).toBe("c1");
    expect(route.findConnectionAtPoint(999, 999, 1)).toBeNull();
  });

  test("connectionHasCollision checks segments", () => {
    const route = useOrthogonalRoute(ref([n1, n2]), ref([{ id: "c1", from: "a", to: "b" }]));
    expect(typeof route.connectionHasCollision("c1")).toBe("boolean");
  });

  test("getCollidingConnections returns array", () => {
    const route = useOrthogonalRoute(ref([n1, n2]), ref([{ id: "c1", from: "a", to: "b" }]));
    expect(Array.isArray(route.getCollidingConnections())).toBe(true);
  });

  test("generatePath with manhattan style falls back", () => {
    const route = useOrthogonalRoute(ref([n1, n2]), ref([]));
    const result = route.generatePath(n1, n2, "manhattan");
    expect(result.path).toBeDefined();
  });

  test("multiple connections alternate direction", () => {
    const route = useOrthogonalRoute(
      ref([n1, n2, n3]),
      ref([
        { id: "c1", from: "a", to: "b" },
        { id: "c2", from: "a", to: "c" },
      ]),
    );
    expect(route.routeData.value.length).toBe(2);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 2. use-data-validation.ts
// ═══════════════════════════════════════════════════════════════════════
describe("use-data-validation branch coverage", () => {
  test("empty label triggers required-label error", () => {
    const nodes = [{ id: "a", label: "", x: 0, y: 0 }];
    const rules = [
      {
        id: "r1",
        name: "RL",
        target: "node" as const,
        ruleType: "required-label" as const,
        severity: "error" as const,
      },
    ];
    const { validationResult } = useDataValidation(ref(nodes), ref([]), { rules: ref(rules) });
    expect(validationResult.value.errorCount).toBe(1);
  });

  test("valid-position catches out-of-bounds node", () => {
    const nodes = [{ id: "a", label: "A", x: 99999, y: 0 }];
    const rules = [
      {
        id: "r1",
        name: "VP",
        target: "node" as const,
        ruleType: "valid-position" as const,
        severity: "error" as const,
      },
    ];
    const { validationResult } = useDataValidation(ref(nodes), ref([]), { rules: ref(rules) });
    expect(validationResult.value.errorCount).toBe(1);
  });

  test("valid-size catches invalid circle radius", () => {
    const nodes = [{ id: "a", label: "A", type: "circle" as const, x: 0, y: 0, radius: -5 }];
    const rules = [
      {
        id: "r1",
        name: "VS",
        target: "node" as const,
        ruleType: "valid-size" as const,
        severity: "warning" as const,
      },
    ];
    const { validationResult } = useDataValidation(ref(nodes), ref([]), { rules: ref(rules) });
    expect(validationResult.value.warningCount).toBe(1);
  });

  test("valid-size catches invalid width", () => {
    const nodes = [
      { id: "a", label: "A", type: "rect" as const, x: 0, y: 0, width: -1, height: 10 },
    ];
    const rules = [
      {
        id: "r1",
        name: "VS",
        target: "node" as const,
        ruleType: "valid-size" as const,
        severity: "warning" as const,
      },
    ];
    const { validationResult } = useDataValidation(ref(nodes), ref([]), { rules: ref(rules) });
    expect(validationResult.value.warningCount).toBe(1);
  });

  test("no-self-connection catches self-loop", () => {
    const conns = [{ id: "c1", from: "a", to: "a" }];
    const rules = [
      {
        id: "r1",
        name: "SC",
        target: "connection" as const,
        ruleType: "no-self-connection" as const,
        severity: "error" as const,
      },
    ];
    const { validationResult } = useDataValidation(ref([]), ref(conns), { rules: ref(rules) });
    expect(validationResult.value.errorCount).toBe(1);
  });

  test("no-duplicate catches duplicate connections", () => {
    const conns = [
      { id: "c1", from: "a", to: "b", fromPort: "p1", toPort: "p2" },
      { id: "c2", from: "a", to: "b", fromPort: "p1", toPort: "p2" },
    ];
    const rules = [
      {
        id: "r1",
        name: "ND",
        target: "connection" as const,
        ruleType: "no-duplicate" as const,
        severity: "warning" as const,
      },
    ];
    const { validationResult } = useDataValidation(ref([]), ref(conns), { rules: ref(rules) });
    expect(validationResult.value.warningCount).toBeGreaterThanOrEqual(1);
  });

  test("no-orphan-nodes catches disconnected nodes", () => {
    const nodes = [
      { id: "a", label: "A", x: 0, y: 0 },
      { id: "b", label: "B", x: 100, y: 0 },
    ];
    const rules = [
      {
        id: "r1",
        name: "OR",
        target: "graph" as const,
        ruleType: "no-orphan-nodes" as const,
        severity: "warning" as const,
      },
    ];
    const { validationResult } = useDataValidation(ref(nodes), ref([]), { rules: ref(rules) });
    expect(validationResult.value.warningCount).toBeGreaterThanOrEqual(1);
  });

  test("no-cycles catches cycle", () => {
    const nodes = [
      { id: "a", label: "A", x: 0, y: 0 },
      { id: "b", label: "B", x: 100, y: 0 },
    ];
    const conns = [
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "b", to: "a" },
    ];
    const rules = [
      {
        id: "r1",
        name: "CY",
        target: "graph" as const,
        ruleType: "no-cycles" as const,
        severity: "error" as const,
      },
    ];
    const { validationResult } = useDataValidation(ref(nodes), ref(conns), { rules: ref(rules) });
    expect(validationResult.value.errorCount).toBe(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 3. use-tree-virtual.ts
// ═══════════════════════════════════════════════════════════════════════
describe("use-tree-virtual branch coverage", () => {
  const makeTree = () => [
    {
      key: "1",
      title: "Root1",
      children: [
        { key: "1-1", title: "Child1" },
        { key: "1-2", title: "Child2", children: [{ key: "1-2-1", title: "Grandchild" }] },
      ],
    },
    { key: "2", title: "Root2" },
  ];

  test("flatNodes flattens tree without expansion", () => {
    const expanded = ref(new Set<string>());
    const vConfig = ref({ enabled: false });
    const container = shallowRef<HTMLElement | undefined>(undefined);
    const { flatNodes } = useTreeVirtual({
      data: () => makeTree(),
      expandedKeySet: () => expanded.value,
      virtualConfig: () => vConfig.value,
      nodeMap: () => new Map(),
      scrollContainer: container,
    });
    expect(flatNodes.value.length).toBe(2);
  });

  test("flatNodes expands children when expanded", () => {
    const expanded = ref(new Set(["1"]));
    const vConfig = ref({ enabled: false });
    const container = shallowRef<HTMLElement | undefined>(undefined);
    const { flatNodes } = useTreeVirtual({
      data: () => makeTree(),
      expandedKeySet: () => expanded.value,
      virtualConfig: () => vConfig.value,
      nodeMap: () => new Map(),
      scrollContainer: container,
    });
    expect(flatNodes.value.length).toBeGreaterThan(2);
  });

  test("virtual scroll startIndex returns 0 when disabled", () => {
    const expanded = ref(new Set<string>());
    const vConfig = ref({ enabled: false });
    const container = shallowRef<HTMLElement | undefined>(undefined);
    const { startIndex } = useTreeVirtual({
      data: () => makeTree(),
      expandedKeySet: () => expanded.value,
      virtualConfig: () => vConfig.value,
      nodeMap: () => new Map(),
      scrollContainer: container,
    });
    expect(startIndex.value).toBe(0);
  });

  test("virtual scroll with enabled config", () => {
    const expanded = ref(new Set(["1"]));
    const vConfig = ref({ enabled: true, height: 200, rowHeight: 32, overscan: 5 });
    const container = shallowRef<HTMLElement | undefined>(undefined);
    const { startIndex, visibleCount, totalHeight } = useTreeVirtual({
      data: () => makeTree(),
      expandedKeySet: () => expanded.value,
      virtualConfig: () => vConfig.value,
      nodeMap: () => new Map(),
      scrollContainer: container,
    });
    expect(totalHeight.value).toBeGreaterThan(0);
    expect(visibleCount.value).toBeGreaterThan(0);
    expect(startIndex.value).toBeGreaterThanOrEqual(0);
  });

  test("virtualScrollContainerHeight parses string number", () => {
    const expanded = ref(new Set<string>());
    const vConfig = ref({ enabled: true, height: "300" });
    const container = shallowRef<HTMLElement | undefined>(undefined);
    const { virtualScrollContainerHeight } = useTreeVirtual({
      data: () => makeTree(),
      expandedKeySet: () => expanded.value,
      virtualConfig: () => vConfig.value,
      nodeMap: () => new Map(),
      scrollContainer: container,
    });
    expect(virtualScrollContainerHeight.value).toBe(300);
  });

  test("virtualScrollContainerHeight defaults to 400", () => {
    const expanded = ref(new Set<string>());
    const vConfig = ref({ enabled: true });
    const container = shallowRef<HTMLElement | undefined>(undefined);
    const { virtualScrollContainerHeight } = useTreeVirtual({
      data: () => makeTree(),
      expandedKeySet: () => expanded.value,
      virtualConfig: () => vConfig.value,
      nodeMap: () => new Map(),
      scrollContainer: container,
    });
    expect(virtualScrollContainerHeight.value).toBe(400);
  });

  test("handleScroll updates scrollTop", () => {
    const expanded = ref(new Set<string>());
    const vConfig = ref({ enabled: false });
    const container = shallowRef<HTMLElement | undefined>(undefined);
    const { handleScroll, scrollTop } = useTreeVirtual({
      data: () => makeTree(),
      expandedKeySet: () => expanded.value,
      virtualConfig: () => vConfig.value,
      nodeMap: () => new Map(),
      scrollContainer: container,
    });
    const el = document.createElement("div");
    Object.defineProperty(el, "scrollTop", { value: 100, writable: true });
    container.value = el;
    handleScroll();
    expect(typeof scrollTop.value).toBe("number");
  });

  test("cleanup cancels pending animation frames", () => {
    const expanded = ref(new Set<string>());
    const vConfig = ref({ enabled: false });
    const container = shallowRef<HTMLElement | undefined>(undefined);
    const { cleanup } = useTreeVirtual({
      data: () => makeTree(),
      expandedKeySet: () => expanded.value,
      virtualConfig: () => vConfig.value,
      nodeMap: () => new Map(),
      scrollContainer: container,
    });
    expect(() => cleanup()).not.toThrow();
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 4. use-markdown-editor.ts
// ═══════════════════════════════════════════════════════════════════════
describe("use-markdown-editor branch coverage", () => {
  function setup(val = "hello", maxHistory = 10) {
    const value = ref(val);
    const onUpdate = vi.fn((v: string) => {
      value.value = v;
    });
    const textareaRef = ref(null);
    return {
      api: useMarkdownEditor({ value, onUpdate, textareaRef, maxHistory }),
      value,
      onUpdate,
      textareaRef,
    };
  }

  test("pushHistory batches rapid changes", async () => {
    vi.useFakeTimers();
    const { api, value } = setup("init");
    await nextTick();
    // First change after delay creates a new history entry
    vi.advanceTimersByTime(400);
    value.value = "a";
    await nextTick();
    // Second rapid change batches into same entry
    value.value = "b";
    await nextTick();
    expect(api.canUndo.value).toBe(true);
    vi.useRealTimers();
  });

  test("undo when at start is no-op", async () => {
    const { api } = setup("x");
    await nextTick();
    api.undo();
    expect(api.canUndo.value).toBe(false);
  });

  test("redo when at end is no-op", async () => {
    const { api } = setup("x");
    await nextTick();
    api.redo();
    expect(api.canRedo.value).toBe(false);
  });

  test("insertText with textareaRef set", async () => {
    const { api, textareaRef, value } = setup("");
    const ta = document.createElement("textarea");
    textareaRef.value = ta;
    ta.selectionStart = 0;
    ta.selectionEnd = 0;
    api.insertText("world");
    await nextTick();
    expect(value.value).toBe("world");
  });

  test("insertText with invalid selection returns early", () => {
    const { api, textareaRef } = setup("test");
    const ta = document.createElement("textarea");
    textareaRef.value = ta;
    ta.selectionStart = -1;
    ta.selectionEnd = -1;
    expect(() => api.insertText("x")).not.toThrow();
  });

  test("findPrev wraps to end when no match before pos", () => {
    const { api } = setup("abc abc");
    const result = api.findPrev("abc", 0);
    expect(result).not.toBeNull();
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 5. use-minimap.ts
// ═══════════════════════════════════════════════════════════════════════
describe("use-minimap branch coverage", () => {
  test("empty nodes returns default bounds", () => {
    const viewport = ref({ panX: 0, panY: 0, zoom: 1, containerWidth: 800, containerHeight: 600 });
    const { contentBounds, scale } = useMinimap(ref([]), ref([]), viewport);
    expect(contentBounds.value.maxX).toBe(800);
    expect(scale.value).toBeGreaterThan(0);
  });

  test("minimapNodes scales correctly", () => {
    const nodes: FlowNode[] = [{ id: "a", label: "A", x: 100, y: 100, width: 120, height: 60 }];
    const viewport = ref({ panX: 0, panY: 0, zoom: 1, containerWidth: 800, containerHeight: 600 });
    const { minimapNodes } = useMinimap(ref(nodes), ref([]), viewport);
    expect(minimapNodes.value.length).toBe(1);
    expect(minimapNodes.value[0].width).toBeGreaterThanOrEqual(4);
  });

  test("handleMinimapClick returns pan values", () => {
    const nodes: FlowNode[] = [{ id: "a", label: "A", x: 0, y: 0, width: 120, height: 60 }];
    const viewport = ref({ panX: 0, panY: 0, zoom: 1, containerWidth: 800, containerHeight: 600 });
    const { handleMinimapClick } = useMinimap(ref(nodes), ref([]), viewport);
    const result = handleMinimapClick(60, 45);
    expect(typeof result.panX).toBe("number");
    expect(typeof result.panY).toBe("number");
  });

  test("handleMinimapDrag returns delta pan", () => {
    const nodes: FlowNode[] = [{ id: "a", label: "A", x: 0, y: 0, width: 120, height: 60 }];
    const viewport = ref({ panX: 0, panY: 0, zoom: 1, containerWidth: 800, containerHeight: 600 });
    const { handleMinimapDrag } = useMinimap(ref(nodes), ref([]), viewport);
    const result = handleMinimapDrag(0, 0, 10, 10);
    expect(typeof result.panX).toBe("number");
    expect(typeof result.panY).toBe("number");
  });

  test("minimapViewport in autoFit mode", () => {
    const nodes: FlowNode[] = [{ id: "a", label: "A", x: 0, y: 0, width: 120, height: 60 }];
    const viewport = ref({
      panX: 0,
      panY: 0,
      zoom: 1,
      containerWidth: 800,
      containerHeight: 600,
      autoFit: true,
      contentBBox: { x: 0, y: 0, width: 800, height: 600 },
    });
    const { minimapViewport } = useMinimap(ref(nodes), ref([]), viewport);
    expect(minimapViewport.value.width).toBeGreaterThan(0);
  });

  test("minimapConnections with missing node", () => {
    const nodes: FlowNode[] = [{ id: "a", label: "A", x: 0, y: 0, width: 120, height: 60 }];
    const conns: FlowConnection[] = [{ id: "c1", from: "a", to: "z" }];
    const viewport = ref({ panX: 0, panY: 0, zoom: 1, containerWidth: 800, containerHeight: 600 });
    const { minimapConnections } = useMinimap(ref(nodes), ref(conns), viewport);
    expect(minimapConnections.value[0].path).toBe("");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 6. use-tab-bar-drag.ts
// ═══════════════════════════════════════════════════════════════════════
describe("use-tab-bar-drag branch coverage", () => {
  function setupDrag() {
    const headerRef = shallowRef<HTMLElement | undefined>(document.createElement("div"));
    const navRef = shallowRef<HTMLElement | undefined>(document.createElement("div"));
    const tabs = ref([
      { key: "1", label: "Tab 1" },
      { key: "2", label: "Tab 2" },
      { key: "3", label: "Tab 3" },
    ]);
    const emit = vi.fn();
    const api = useTabBarDrag(headerRef, navRef, tabs, emit);
    return { api, headerRef, navRef, tabs, emit };
  }

  test("handleDragStart sets dragIndex and emits", () => {
    const { api } = setupDrag();
    const dt = { effectAllowed: "", setData: vi.fn() };
    const el = document.createElement("div");
    const event = new DragEvent("dragstart", { bubbles: true, dataTransfer: dt });
    Object.defineProperty(event, "target", { value: el, writable: false });
    api.handleDragStart(0, event);
    expect(api.dragIndex.value).toBe(0);
  });

  test("handleDragEnd resets state", () => {
    const { api } = setupDrag();
    api.handleDragEnd();
    expect(api.dragIndex.value).toBeNull();
    expect(api.showInsertIndicator.value).toBe(false);
  });

  test("handleDrop same index returns early", () => {
    const { api, emit } = setupDrag();
    api.dragIndex.value = 0;
    api.handleDrop(0);
    expect(emit).not.toHaveBeenCalledWith("reorder", expect.anything());
  });

  test("checkTouchAutoScroll with headerRef undefined does not throw", () => {
    const headerRef = shallowRef<HTMLElement | undefined>(undefined);
    const navRef = shallowRef<HTMLElement | undefined>(undefined);
    const tabs = ref([]);
    const emit = vi.fn();
    const api = useTabBarDrag(headerRef, navRef, tabs, emit);
    expect(() => api.stopAutoScroll()).not.toThrow();
  });

  test("handleTouchStart with no touch", () => {
    const { api } = setupDrag();
    const event = new Event("touchstart") as any;
    event.touches = [];
    api.handleTouchStart(event, 0);
    expect(api.touchDragState.value.isDragging).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 7. use-watermark.ts
// ═══════════════════════════════════════════════════════════════════════
describe("use-watermark branch coverage", () => {
  test("createWatermark with missing container returns no-op", () => {
    const result = createWatermark("#nonexistent");
    expect(result.update).toBeInstanceOf(Function);
    expect(result.remove).toBeInstanceOf(Function);
  });

  test("createWatermark creates tiled watermark on element", () => {
    const el = document.createElement("div");
    document.body.appendChild(el);
    const result = createWatermark(el, { content: "Test", mode: "tiled" });
    expect(el.querySelector(".yd-watermark-global")).not.toBeNull();
    result.cleanup();
  });

  test("createWatermark creates single mode", () => {
    const el = document.createElement("div");
    document.body.appendChild(el);
    const result = createWatermark(el, { content: "Single", mode: "single", position: "center" });
    expect(el.querySelector(".yd-watermark-global")).not.toBeNull();
    result.cleanup();
  });

  test("removeWatermark removes element", () => {
    const el = document.createElement("div");
    document.body.appendChild(el);
    createWatermark(el, { content: "X" });
    removeWatermark(el);
    expect(el.querySelector(".yd-watermark-global")).toBeNull();
  });

  test("update recreates watermark", () => {
    const el = document.createElement("div");
    document.body.appendChild(el);
    const result = createWatermark(el, { content: "A" });
    result.update();
    expect(el.querySelector(".yd-watermark-global")).not.toBeNull();
    result.cleanup();
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 8. key-resolver.ts
// ═══════════════════════════════════════════════════════════════════════
describe("key-resolver branch coverage", () => {
  test("setStorageEncryptionKey updates source to runtime", () => {
    keyResolver.setStorageEncryptionKey("testkey");
    expect(keyResolver.globalLocalStorageKey).toBe("testkey");
    expect(keyResolver.getKeySource("local")).toBe("runtime");
  });

  test("setSessionStorageEncryptionKey updates source to runtime", () => {
    keyResolver.setSessionStorageEncryptionKey("sesskey");
    expect(keyResolver.globalSessionStorageKey).toBe("sesskey");
    expect(keyResolver.getKeySource("session")).toBe("runtime");
  });

  test("resetStorageKey clears keys", () => {
    keyResolver.setStorageEncryptionKey("tmp");
    keyResolver.resetStorageKey("local");
    expect(keyResolver.globalLocalStorageKey).toBeNull();
    expect(keyResolver.getKeySource("local")).toBe("dynamic");
  });

  test("isStorageReady returns false when no keys", () => {
    keyResolver.resetStorageKey("local");
    keyResolver.resetStorageKey("session");
    expect(keyResolver.isStorageReady()).toBe(false);
  });

  test("markReady resolves storageReady promise", async () => {
    // 契约：markReady() 负责 resolve 模块级 storageReady，且只 resolve 一次
    // （内部把 resolver 置 null）。断言 promise 真的 settle 且值为 undefined。
    const ready = keyResolver.storageReady;
    keyResolver.markReady();
    await expect(ready).resolves.toBeUndefined();
    // 幂等：resolver 已为 null，再次调用是空操作 —— 不抛错、也不替换 promise 实例
    expect(() => keyResolver.markReady()).not.toThrow();
    expect(keyResolver.storageReady).toBe(ready);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 9. tree-node.ts — exported component definition
// ═══════════════════════════════════════════════════════════════════════
describe("tree-node branch coverage", () => {
  test("YdTreeNode is exported and is a component", () => {
    expect(YdTreeNode).toBeDefined();
    expect(YdTreeNode.name).toBe("YdTreeNode");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 10. use-login-form.ts
// ═══════════════════════════════════════════════════════════════════════
describe("use-login-form branch coverage", () => {
  test("default form with account tab", () => {
    const { formData, activeTab } = useLoginForm();
    expect(formData.username).toBe("");
    expect(activeTab.value).toBe("account");
  });

  test("phone tab validates invalid phone", () => {
    const form = useLoginForm({ defaultTab: "phone" });
    form.formData.phone = "123";
    const result = form.handleSubmit();
    expect(result).toBe(false);
    expect(form.errorMsg.value).not.toBe("");
  });

  test("toggle showPassword", () => {
    const { showPassword } = useLoginForm();
    showPassword.value = true;
    expect(showPassword.value).toBe(true);
  });

  test("resetForm clears state", () => {
    const form = useLoginForm();
    form.formData.username = "admin";
    form.formData.password = "pass";
    form.resetForm();
    expect(form.formData.username).toBe("");
    expect(form.showPassword.value).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 11. use-connection-render.ts
// ═══════════════════════════════════════════════════════════════════════
describe("use-connection-render branch coverage", () => {
  function setupRender(nodes: FlowNode[], conns: FlowConnection[], style = "bezier") {
    const displayNodes = computed(() => nodes);
    const displayConnections = computed(() => conns);
    const connectionsRef = ref(conns);
    const activeRoutingStyle = ref(style);
    const bezierRouteData = computed(() =>
      conns.map(() => ({ path: "M 0 0 L 100 100", labelX: 50, labelY: 40, exitX: 0, exitY: 0 })),
    );
    return useConnectionRender(displayNodes, displayConnections, connectionsRef, conns, {
      activeRoutingStyle,
      bezierRouteData,
    });
  }

  test("gatewaySymbolPath for xor", () => {
    const path = gatewaySymbolPath("xor", 60, 60);
    expect(path).toContain("M ");
  });

  test("gatewaySymbolPath for and", () => {
    const path = gatewaySymbolPath("and", 60, 60);
    expect(path).toContain("L ");
  });

  test("gatewaySymbolPath for or", () => {
    const path = gatewaySymbolPath("or", 60, 60);
    expect(path).toContain("A ");
  });

  test("straight routing style", () => {
    const nodes: FlowNode[] = [
      { id: "a", label: "A", x: 0, y: 0, width: 120, height: 60 },
      { id: "b", label: "B", x: 300, y: 0, width: 120, height: 60 },
    ];
    const conns: FlowConnection[] = [{ id: "c1", from: "a", to: "b" }];
    const { connectionRenderData } = setupRender(nodes, conns, "straight");
    expect(connectionRenderData.value[0].path).toContain("L ");
  });

  test("manhattan routing style", () => {
    const nodes: FlowNode[] = [
      { id: "a", label: "A", x: 0, y: 0, width: 120, height: 60 },
      { id: "b", label: "B", x: 300, y: 0, width: 120, height: 60 },
    ];
    const conns: FlowConnection[] = [{ id: "c1", from: "a", to: "b" }];
    const { connectionRenderData } = setupRender(nodes, conns, "manhattan");
    expect(connectionRenderData.value.length).toBe(1);
  });

  test("diamondPointsMap for diamond nodes", () => {
    const nodes: FlowNode[] = [
      { id: "d", label: "D", type: "diamond", x: 0, y: 0, width: 80, height: 80 },
      { id: "g", label: "G", type: "gateway", x: 200, y: 0, width: 60, height: 60 },
    ];
    const { diamondPointsMap } = setupRender(nodes, []);
    expect(diamondPointsMap.value["d"]).toBeDefined();
    expect(diamondPointsMap.value["g"]).toBeDefined();
  });

  test("branchFromNodes detects multi-outgoing", () => {
    const nodes: FlowNode[] = [
      { id: "a", label: "A", x: 0, y: 0 },
      { id: "b", label: "B", x: 200, y: 0 },
      { id: "c", label: "C", x: 200, y: 200 },
    ];
    const conns: FlowConnection[] = [
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "a", to: "c" },
    ];
    const { branchFromNodes } = setupRender(nodes, conns);
    expect(branchFromNodes.value.has("a")).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 12. use-drag-resize.ts
// ═══════════════════════════════════════════════════════════════════════
describe("use-drag-resize branch coverage", () => {
  /**
   * 装配 drag-resize，并把全部回调暴露出来。
   * 「without active drag does nothing」类用例必须能断言**没有副作用**，
   * 因此每个副作用通道（位置更新 / 拖拽起止 / snapline 清理 / 连线创建）都要可见。
   */
  function setupDrag(opts: Record<string, unknown> = {}) {
    const nodes = ref<FlowNode[]>(
      (opts.nodes as FlowNode[]) ?? [
        { id: "a", label: "A", x: 0, y: 0, width: 120, height: 60 },
        { id: "b", label: "B", x: 300, y: 0, width: 120, height: 60 },
      ],
    );
    const svgRef = shallowRef(null);
    const spies = {
      selectNode: vi.fn(),
      snapNodePosition: vi.fn((x: number, y: number) => ({
        x: Math.round(x / 10) * 10,
        y: Math.round(y / 10) * 10,
      })),
      computeSnapLines: vi.fn(() => ({ dx: 0, dy: 0 })),
      clearSnapLines: vi.fn(),
      updateCreatePosition: vi.fn(),
      completeCreate: vi.fn(),
      onPushHistory: vi.fn(),
      onPositionChange: vi.fn(),
      onRotationChange: vi.fn(),
      onNodeDragStart: vi.fn(),
      onNodeDragEnd: vi.fn(),
    };
    const api = useDragResize({
      svgRef,
      displayNodes: computed(() => nodes.value),
      propsNodes: nodes.value,
      readonly: (opts.readonly as boolean) ?? false,
      editable: (opts.editable as boolean) ?? true,
      autoFit: (opts.autoFit as boolean) ?? false,
      connectionTargetNodeId: ref(null),
      selection: {
        selectedNodeIds: ref(new Set()),
        selectNode: spies.selectNode,
      },
      gridSnap: {
        enabled: ref(false),
        snapNodePosition: spies.snapNodePosition,
      },
      isGridSnapEnabled: ref(false),
      snapline: {
        computeSnapLines: spies.computeSnapLines,
        clearSnapLines: spies.clearSnapLines,
      },
      isSnaplineEnabled: ref(false),
      createConnection: {
        state: ref({ active: false, fromNodeId: null }),
        updateCreatePosition: spies.updateCreatePosition,
        completeCreate: spies.completeCreate,
      },
      onPushHistory: spies.onPushHistory,
      onPositionChange: spies.onPositionChange,
      onRotationChange: spies.onRotationChange,
      onNodeDragStart: spies.onNodeDragStart,
      onNodeDragEnd: spies.onNodeDragEnd,
    });
    return { ...api, spies, nodes };
  }

  test("handleNodeMouseDown with readonly returns early", () => {
    const { handleNodeMouseDown, spies } = setupDrag({ readonly: true });
    const node = { id: "a", x: 0, y: 0 } as FlowNode;
    const event = { clientX: 0, clientY: 0, stopPropagation: vi.fn() } as any;
    handleNodeMouseDown(event, node);
    expect(event.stopPropagation).not.toHaveBeenCalled();
    expect(spies.onPushHistory).not.toHaveBeenCalled();
    expect(spies.onNodeDragStart).not.toHaveBeenCalled();
    expect(spies.selectNode).not.toHaveBeenCalled();
  });

  test("handleGlobalMouseMove without active drag does nothing", () => {
    const { handleGlobalMouseMove, spies } = setupDrag();
    handleGlobalMouseMove({ clientX: 100, clientY: 100 } as any);
    // 无副作用：不移动节点、不碰 snapline、不更新连线预览
    expect(spies.onPositionChange).not.toHaveBeenCalled();
    expect(spies.computeSnapLines).not.toHaveBeenCalled();
    expect(spies.updateCreatePosition).not.toHaveBeenCalled();
    expect(spies.onRotationChange).not.toHaveBeenCalled();
    expect(spies.onNodeDragEnd).not.toHaveBeenCalled();
  });

  test("handleGlobalMouseUp without active drag does nothing", () => {
    const { handleGlobalMouseUp, spies } = setupDrag();
    handleGlobalMouseUp({ clientX: 100, clientY: 100 } as any);
    // 无副作用：不结束拖拽、不清 snapline、不完成连线
    expect(spies.onNodeDragEnd).not.toHaveBeenCalled();
    expect(spies.clearSnapLines).not.toHaveBeenCalled();
    expect(spies.completeCreate).not.toHaveBeenCalled();
    expect(spies.onPositionChange).not.toHaveBeenCalled();
  });

  test("handleResizeMouseDown with readonly returns early", () => {
    const { handleResizeMouseDown, spies } = setupDrag({ readonly: true });
    const node = { id: "a", x: 0, y: 0, width: 120, height: 60 } as FlowNode;
    const event = {
      clientX: 0,
      clientY: 0,
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
    } as any;
    handleResizeMouseDown(event, node, "se");
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(spies.onPushHistory).not.toHaveBeenCalled();
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 13. use-menu.ts
// ═══════════════════════════════════════════════════════════════════════
describe("use-menu branch coverage", () => {
  test("filterMenuItems skips hidden items", () => {
    const items = [
      { key: "1", label: "Visible" },
      { key: "2", label: "Hidden", hidden: true },
    ];
    const result = menuMod.filterMenuItems(items);
    expect(result.length).toBe(1);
    expect(result[0].key).toBe("1");
  });

  test("filterMenuItems with no permissions returns all", () => {
    const items = [
      { key: "1", label: "A" },
      { key: "2", label: "B" },
    ];
    const result = menuMod.filterMenuItems(items);
    expect(result.length).toBe(2);
  });

  test("filterMenuItems with permission filters correctly", () => {
    const items = [
      { key: "1", label: "A", permission: "admin" },
      { key: "2", label: "B", permission: "user" },
    ];
    const perms = { permissions: ["admin"], roles: [] };
    const result = menuMod.filterMenuItems(items, perms);
    expect(result.length).toBe(1);
  });

  test("menuToRoutes generates routes", () => {
    const items = [{ key: "home", label: "Home", path: "/home" }];
    const routes = menuMod.menuToRoutes(items);
    expect(routes.length).toBe(1);
    expect(routes[0].path).toBe("/home");
  });

  test("searchMenuItems matches by label", () => {
    const items = [
      { key: "1", label: "Dashboard" },
      { key: "2", label: "Settings" },
    ];
    const result = menuMod.searchMenuItems(items, "dash");
    expect(result.length).toBe(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 14. locales/index.ts
// ═══════════════════════════════════════════════════════════════════════
describe("locales/index branch coverage", () => {
  test("t returns key fallback when no i18n", () => {
    const result = localeMod.t("nonexistent.key");
    expect(typeof result).toBe("string");
  });

  test("resolveNestedKey handles dot path", () => {
    const obj = { a: { b: "nested" } };
    expect(localeMod.resolveNestedKey(obj, "a.b")).toBe("nested");
  });

  test("resolveNestedKey handles missing path", () => {
    const obj = { a: 1 };
    expect(localeMod.resolveNestedKey(obj, "x.y")).toBeUndefined();
  });

  test("supportedLocales has zh-CN / zh-Hant / en-US", () => {
    expect(localeMod.supportedLocales.length).toBe(3);
    expect(localeMod.supportedLocales.map((l) => l.value)).toEqual(["zh-CN", "zh-Hant", "en-US"]);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 15. use-chart.ts
// ═══════════════════════════════════════════════════════════════════════
describe("use-chart branch coverage", () => {
  function setupChart(opts?: Parameters<typeof useChart>[2]) {
    const svgRef = shallowRef(null);
    const tooltipRef = shallowRef(null);
    return useChart(svgRef, tooltipRef, opts);
  }

  test("createScale with empty data returns default", () => {
    const chart = setupChart();
    const scale = chart.createScale([], [0, 100]);
    expect(scale.domain).toEqual([0, 1]);
  });

  test("createXScale with string data returns band scale", () => {
    const chart = setupChart();
    const scale = chart.createXScale(["a", "b", "c"]);
    expect(scale.bandwidth).toBeGreaterThan(0);
  });

  test("createXScale with numeric data returns linear scale", () => {
    const chart = setupChart();
    const scale = chart.createXScale([1, 2, 3]);
    expect(scale.domain).toBeDefined();
  });

  test("destroy cleans up observers", () => {
    const chart = setupChart();
    expect(() => chart.destroy()).not.toThrow();
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 16. use-flow-animation.ts
// ═══════════════════════════════════════════════════════════════════════
describe("use-flow-animation branch coverage", () => {
  test("particles enabled spawns particles for animated connections", () => {
    const conns = [
      { id: "c1", from: "a", to: "b", animated: true },
      { id: "c2", from: "b", to: "c", animated: false },
    ];
    const paths = ["M 0 0 L 100 100", "M 100 100 L 200 200"];
    const anim = useFlowAnimation(ref(conns), ref(paths), { particle: true });
    // onMounted doesn't fire outside component context, call reset() to spawn
    anim.reset();
    expect(anim.particlePositions.value.length).toBeGreaterThanOrEqual(2);
    expect(anim.isAnimating.value).toBe(true);
  });

  test("computeDrawClips returns map with dashoffsets", () => {
    const conns = [{ id: "c1", from: "a", to: "b" }];
    const paths = ["M 0 0 L 100 100"];
    const { computeDrawClips } = useFlowAnimation(ref(conns), ref(paths));
    const clips = computeDrawClips(250);
    expect(clips.get("c1")).toBeDefined();
  });

  test("reset with no particles stops animation", () => {
    const { reset, isAnimating } = useFlowAnimation(ref([]), ref([]));
    reset();
    expect(isAnimating.value).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 17. use-chat.ts
// ═══════════════════════════════════════════════════════════════════════
describe("use-chat branch coverage", () => {
  function setupChat(requestFn = vi.fn()) {
    return useChat({ request: requestFn });
  }

  test("send with empty text does nothing", async () => {
    const chat = setupChat();
    chat.input.value = "";
    await chat.send();
    expect(chat.messages.value.length).toBe(0);
  });

  test("send adds user message", async () => {
    const chat = setupChat();
    await chat.send("Hello");
    expect(chat.messages.value.length).toBe(2);
    expect(chat.messages.value[0].role).toBe("user");
  });

  test("clearConversation empties messages", async () => {
    const chat = setupChat();
    await chat.send("Hi");
    chat.clearConversation();
    expect(chat.messages.value.length).toBe(0);
  });

  test("stop sets streaming to false", async () => {
    const chat = setupChat();
    chat.stop();
    expect(chat.isStreaming.value).toBe(false);
  });

  test("removeMessage removes by id", async () => {
    const chat = setupChat();
    await chat.send("test");
    const id = chat.messages.value[0].id;
    chat.removeMessage(id);
    expect(chat.messages.value.find((m) => m.id === id)).toBeUndefined();
  });

  test("regenerate on empty list is no-op", () => {
    const chat = setupChat();
    chat.regenerate();
    expect(chat.messages.value.length).toBe(0);
  });

  test("lastMessage computed", async () => {
    const chat = setupChat();
    await chat.send("msg");
    expect(chat.lastMessage.value).toBeDefined();
  });

  test("setMessages replaces all", async () => {
    const chat = setupChat();
    chat.setMessages([{ id: "x", role: "user", content: "hi" }]);
    expect(chat.messages.value.length).toBe(1);
  });

  test("pushMessage appends", async () => {
    const chat = setupChat();
    chat.pushMessage({ id: "y", role: "assistant", content: "bye" });
    expect(chat.messages.value.length).toBe(1);
  });

  test("send with files attaches", async () => {
    const chat = setupChat();
    await chat.send("with files", { files: [{ name: "test.txt" }] });
    expect(chat.messages.value[0].files).toBeDefined();
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 18. use-circular-layout.ts
// ═══════════════════════════════════════════════════════════════════════
describe("use-circular-layout branch coverage", () => {
  test("empty nodes returns empty array", () => {
    const { runCircularLayout, positionedNodes } = useCircularLayout(ref([]), ref([]));
    const result = runCircularLayout();
    expect(result).toEqual([]);
    expect(positionedNodes.value).toEqual([]);
  });

  test("single node at center", () => {
    const nodes: FlowNode[] = [{ id: "a", label: "A", x: 0, y: 0, width: 120, height: 60 }];
    const { runCircularLayout } = useCircularLayout(ref(nodes), ref([]));
    const result = runCircularLayout();
    expect(result.length).toBe(1);
    expect(result[0].x).toBeCloseTo(400 - 60, 0);
  });

  test("custom radius", () => {
    const nodes: FlowNode[] = [
      { id: "a", label: "A", x: 0, y: 0 },
      { id: "b", label: "B", x: 0, y: 0 },
    ];
    const conns: FlowConnection[] = [{ id: "c1", from: "a", to: "b" }];
    const { runCircularLayout } = useCircularLayout(ref(nodes), ref(conns), { radius: 200 });
    const result = runCircularLayout();
    expect(result.length).toBe(2);
  });

  test("cycle falls back to first node as root", () => {
    const nodes: FlowNode[] = [
      { id: "a", label: "A", x: 0, y: 0 },
      { id: "b", label: "B", x: 0, y: 0 },
    ];
    const conns: FlowConnection[] = [
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "b", to: "a" },
    ];
    const { runCircularLayout } = useCircularLayout(ref(nodes), ref(conns));
    const result = runCircularLayout();
    expect(result.length).toBe(2);
  });

  test("applyLayout updates nodes ref", () => {
    const nodes: FlowNode[] = [{ id: "a", label: "A", x: 0, y: 0 }];
    const nodesRef = ref(nodes);
    const { applyLayout } = useCircularLayout(nodesRef, ref([]));
    // 前置：布局前节点还在原点（`ref` 会包一层 proxy，比内容不比身份）
    expect(nodesRef.value).toHaveLength(1);
    expect(nodesRef.value[0]!.x).toBe(0);
    expect(nodesRef.value[0]!.y).toBe(0);

    applyLayout();

    // applyLayout 把 runCircularLayout 的结果写回 nodes ref
    expect(nodesRef.value.length).toBe(1);
    // 单节点 + 单环 ⇒ r = 0，落在画布中心 (400, 300)；rect 默认 120×60 居中
    expect(nodesRef.value[0]!.x).toBeCloseTo(400 - 60, 5);
    expect(nodesRef.value[0]!.y).toBeCloseTo(300 - 30, 5);
    // 原数组保持不动（布局产物是新对象，不是原地改）
    expect(nodes[0]!.x).toBe(0);
    expect(nodes[0]!.y).toBe(0);
  });
});
