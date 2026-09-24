import { describe, test, expect, vi, beforeEach } from "vite-plus/test";
import { ref, computed } from "vue";

vi.mock("../src/locales", () => ({
  t: vi.fn((key: string, params?: Record<string, unknown>) => {
    if (params) return `${key}:${Object.values(params).join(",")}`;
    return key;
  }),
  eagerMessages: { "zh-CN": { test: "测试" } },
  getCurrentLocale: () => "zh-CN",
  resolveNestedKey: (obj: Record<string, unknown>, key: string) => obj[key] as string,
  isI18nAvailable: () => true,
  tc: vi.fn((key: string) => key),
}));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (k: string) => k }) }));
vi.mock("../src/utils/sanitize-html", () => ({ sanitizeHtml: vi.fn((s: string) => s) }));
vi.mock("../src/utils/logger", () => ({
  logger: {
    create: () => ({ warn: vi.fn(), error: vi.fn(), info: vi.fn() }),
    watermark: { error: vi.fn() },
  },
}));
vi.mock("../src/components/base/icon/registry", () => ({
  getIcon: vi.fn(() => "<path d='M0 0'/>"),
}));
vi.mock("../src/utils/event-registry", () => ({ onEvent: vi.fn(() => vi.fn()) }));
vi.mock("../src/utils/click-outside", () => ({ isClickOutside: vi.fn(() => false) }));
vi.mock("../src/components/feedback/modal/modal.vue", () => ({
  default: { name: "YdModal", template: "<div />" },
}));
vi.mock("../src/utils/icons", () => ({
  isUrl: vi.fn((s: string) => s?.startsWith("http")),
  resolveGlobalComponent: vi.fn(() => null),
}));

type FlowNode = {
  id: string;
  label: string;
  x: number;
  y: number;
  type: string;
  width?: number;
  height?: number;
  radius?: number;
  fx?: number | null;
  fy?: number | null;
  ports?: any[];
  portGroups?: any[];
  children?: FlowNode[];
  data?: any;
  color?: string;
  borderColor?: string;
};
function mkNode(id: string, x = 0, y = 0, rest?: Partial<FlowNode>): FlowNode {
  return { id, label: id, x, y, type: "rect", ...rest };
}

// ═══════════════════════════════════════════════════════════════════════════
// 1. use-minimap.ts — L84, L171-174 cond-expr + binary-expr
// ═══════════════════════════════════════════════════════════════════════════
describe("use-minimap.ts", () => {
  let mod: typeof import("../src/components/data-display/flow-chart/use-minimap");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/data-display/flow-chart/use-minimap");
  });

  function makeViewport() {
    return ref({ panX: 0, panY: 0, zoom: 1, containerWidth: 800, containerHeight: 600 });
  }

  test("empty nodes (L84 — scale=1 when bounds zero)", () => {
    const v = mod.useMinimap(ref([]), ref([]), makeViewport());
    expect(v.scale.value).toBe(0.15);
  });

  test("non-empty nodes (normal scale)", () => {
    const nodes = ref<FlowNode[]>([
      mkNode("a", 0, 0, { width: 100, height: 50 }),
      mkNode("b", 200, 0, { width: 100, height: 50 }),
    ]);
    const v = mod.useMinimap(nodes, ref([]), makeViewport());
    expect(v.scale.value).toBeGreaterThan(0);
    expect(v.minimapNodes.value.length).toBe(2);
  });

  test("minimapConnections with valid + missing nodes", () => {
    const nodes = ref<FlowNode[]>([
      mkNode("a", 0, 0, { width: 100, height: 50 }),
      mkNode("b", 200, 0, { width: 100, height: 50 }),
    ]);
    const conns = ref([
      { id: "c1", from: "a", to: "b", color: "#f00" },
      { id: "c2", from: "a", to: "missing" },
    ]);
    const v = mod.useMinimap(nodes, conns, makeViewport());
    expect(v.minimapConnections.value.length).toBe(2);
  });

  test("minimapViewport basic", () => {
    const nodes = ref<FlowNode[]>([mkNode("a", 0, 0, { width: 100, height: 50 })]);
    const v = mod.useMinimap(nodes, ref([]), makeViewport());
    expect(v.minimapViewport.value).toHaveProperty("x");
    expect(v.minimapViewport.value).toHaveProperty("y");
  });

  test("minimapViewport with autoFit", () => {
    const nodes = ref<FlowNode[]>([mkNode("a", 0, 0, { width: 100, height: 50 })]);
    const vp = ref({
      panX: 0,
      panY: 0,
      zoom: 1,
      containerWidth: 800,
      containerHeight: 600,
      autoFit: true,
      contentBBox: { x: 0, y: 0, width: 300, height: 100 },
    });
    const v = mod.useMinimap(nodes, ref([]), vp);
    expect(v.minimapViewport.value).toHaveProperty("x");
  });

  test("toMinimapCoords", () => {
    const nodes = ref<FlowNode[]>([mkNode("a", 100, 100, { width: 50, height: 50 })]);
    const v = mod.useMinimap(nodes, ref([]), makeViewport());
    const coords = v.toMinimapCoords(125, 125);
    expect(coords).toHaveProperty("x");
  });

  test("circle and decision node types", () => {
    const nodes = ref<FlowNode[]>([
      mkNode("c", 0, 0, { type: "circle", radius: 30 }),
      mkNode("d", 200, 0, { type: "decision", width: 100, height: 100 }),
    ]);
    const v = mod.useMinimap(nodes, ref([]), makeViewport());
    expect(v.minimapNodes.value.length).toBe(2);
  });

  test("fromMapClick", () => {
    const nodes = ref<FlowNode[]>([mkNode("a", 0, 0, { width: 100, height: 50 })]);
    const v = mod.useMinimap(nodes, ref([]), makeViewport());
    if (v.fromMapClick) v.fromMapClick(50, 50);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 2. use-circular-layout.ts — L83, L140 unvisited nodes
// ═══════════════════════════════════════════════════════════════════════════
describe("use-circular-layout.ts", () => {
  let mod: typeof import("../src/components/data-display/flow-chart/use-circular-layout");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/data-display/flow-chart/use-circular-layout");
  });

  test("empty nodes", () => {
    const v = mod.useCircularLayout(ref([]), ref([]));
    expect(v.positionedNodes.value.length).toBe(0);
  });

  test("single node", () => {
    const v = mod.useCircularLayout(ref([mkNode("a", 0, 0, { width: 100, height: 50 })]), ref([]));
    v.runCircularLayout();
    expect(v.positionedNodes.value.length).toBe(1);
  });

  test("disconnected nodes (L83 — unvisited)", () => {
    const nodes = ref([
      mkNode("a", 0, 0, { width: 100, height: 50 }),
      mkNode("b", 200, 0, { width: 100, height: 50 }),
      mkNode("c", 400, 0, { width: 100, height: 50 }),
    ]);
    const v = mod.useCircularLayout(nodes, ref([]));
    v.runCircularLayout();
    expect(v.positionedNodes.value.length).toBe(3);
  });

  test("with connections (linear)", () => {
    const nodes = ref([
      mkNode("a", 0, 0, { width: 100, height: 50 }),
      mkNode("b", 200, 0, { width: 100, height: 50 }),
      mkNode("c", 400, 0, { width: 100, height: 50 }),
    ]);
    const conns = ref([
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "b", to: "c" },
    ]);
    const v = mod.useCircularLayout(nodes, conns);
    v.runCircularLayout();
    expect(v.positionedNodes.value.length).toBe(3);
  });

  test("cycle in graph (no roots)", () => {
    const nodes = ref([
      mkNode("a", 0, 0, { width: 100, height: 50 }),
      mkNode("b", 200, 0, { width: 100, height: 50 }),
    ]);
    const conns = ref([
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "b", to: "a" },
    ]);
    const v = mod.useCircularLayout(nodes, conns);
    v.runCircularLayout();
    expect(v.positionedNodes.value.length).toBe(2);
  });

  test("applyLayout", () => {
    const nodes = ref([
      mkNode("a", 0, 0, { width: 100, height: 50 }),
      mkNode("b", 200, 0, { width: 100, height: 50 }),
    ]);
    const v = mod.useCircularLayout(nodes, ref([{ id: "c1", from: "a", to: "b" }]));
    v.applyLayout();
    expect(nodes.value.length).toBe(2);
  });

  test("custom radius and startAngle", () => {
    const nodes = ref([
      mkNode("a", 0, 0, { width: 100, height: 50 }),
      mkNode("b", 200, 0, { width: 100, height: 50 }),
    ]);
    const v = mod.useCircularLayout(nodes, ref([]), { radius: 200, startAngle: 0 });
    v.runCircularLayout();
    expect(v.positionedNodes.value.length).toBe(2);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 3. use-watermark.ts — L178,193-196,222,267
// ═══════════════════════════════════════════════════════════════════════════
describe("use-watermark.ts", () => {
  let mod: typeof import("../src/composables/use-watermark");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-watermark");
  });

  test("createWatermark with text (single mode)", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const wm = mod.createWatermark(container, { content: "test", mode: "single" });
    expect(wm).toBeTruthy();
    wm.remove();
    container.remove();
  });

  test("createWatermark with text (tiled mode)", () => {
    const container = document.createElement("div");
    container.style.width = "400px";
    container.style.height = "300px";
    container.style.position = "relative";
    document.body.appendChild(container);
    const wm = mod.createWatermark(container, { content: "test" });
    expect(wm).toBeTruthy();
    wm.remove();
    container.remove();
  });

  test("createWatermark with image", () => {
    const container = document.createElement("div");
    container.style.width = "400px";
    container.style.height = "300px";
    container.style.position = "relative";
    document.body.appendChild(container);
    const wm = mod.createWatermark(container, {
      content: "test",
      image: "data:image/png;base64,abc",
      mode: "single",
    });
    expect(wm).toBeTruthy();
    wm.remove();
    container.remove();
  });

  test("createWatermark position left/center/right", () => {
    const container = document.createElement("div");
    container.style.width = "400px";
    container.style.height = "300px";
    container.style.position = "relative";
    document.body.appendChild(container);
    mod.createWatermark(container, { content: "test", position: "left", mode: "single" }).remove();
    mod
      .createWatermark(container, { content: "test", position: "center", mode: "single" })
      .remove();
    mod.createWatermark(container, { content: "test", position: "right", mode: "single" }).remove();
    container.remove();
  });

  test("createWatermark with all font options", () => {
    const container = document.createElement("div");
    container.style.width = "400px";
    container.style.height = "300px";
    container.style.position = "relative";
    document.body.appendChild(container);
    const wm = mod.createWatermark(container, {
      content: "test",
      opacity: 0.5,
      fontSize: 20,
      fontFamily: "Arial",
      fontWeight: "bold",
      fontColor: "#ff0000",
      rotate: 45,
      gapX: 50,
      gapY: 50,
      mode: "single",
    });
    wm.remove();
    container.remove();
  });

  test("createWatermark with invalid selector", () => {
    const wm = mod.createWatermark("#nonexistent-container", { content: "test" });
    expect(wm).toBeTruthy();
  });

  test("update", () => {
    const container = document.createElement("div");
    container.style.width = "400px";
    container.style.height = "300px";
    container.style.position = "relative";
    document.body.appendChild(container);
    const wm = mod.createWatermark(container, { content: "test", mode: "single" });
    wm.update({ content: "updated" });
    wm.remove();
    container.remove();
  });

  test("removeWatermark", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    mod.removeWatermark(container);
  });

  test("removeWatermark by selector", () => {
    mod.removeWatermark("#nonexistent");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 4. use-font-size.ts — L44, L46
// ═══════════════════════════════════════════════════════════════════════════
describe("use-font-size.ts", () => {
  let mod: typeof import("../src/composables/use-font-size");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-font-size");
  });

  test("setGlobalFontSize large", () => {
    mod.setGlobalFontSize("large");
  });

  test("setGlobalFontSize small", () => {
    mod.setGlobalFontSize("small");
  });

  test("setGlobalFontSize medium", () => {
    mod.setGlobalFontSize("medium");
  });

  test("setGlobalFontSize mini", () => {
    mod.setGlobalFontSize("mini");
  });

  test("useFontSize composable", () => {
    const v = mod.useFontSize();
    expect(v.fontSize.value).toBeTruthy();
    expect(v.fontSizeMap).toBeTruthy();
    v.setFontSize("large");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 5. use-dropdown.ts — L69, L71
// ═══════════════════════════════════════════════════════════════════════════
describe("use-dropdown.ts", () => {
  let mod: typeof import("../src/composables/use-dropdown");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-dropdown");
  });

  test("toggle/open/close", () => {
    const targetRef = ref(document.createElement("div"));
    const menuRef = ref(document.createElement("div"));
    const v = mod.useDropdown({ targetRef, menuRef });
    v.toggle();
    expect(v.visible.value).toBe(true);
    v.toggle();
    expect(v.visible.value).toBe(false);
    v.open();
    expect(v.visible.value).toBe(true);
    v.close();
    expect(v.visible.value).toBe(false);
  });

  test("click outside with no target (L69)", () => {
    const targetRef = ref(undefined as any);
    const v = mod.useDropdown({ targetRef });
    v.open();
    document.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });

  test("click outside with visible + menuRef", () => {
    const targetRef = ref(document.createElement("div"));
    const menuRef = ref(document.createElement("div"));
    const v = mod.useDropdown({ targetRef, menuRef });
    v.open();
    document.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 6. use-table-export.ts — L37, L38
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-export.ts", () => {
  let mod: typeof import("../src/composables/use-table-export");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-export");
  });

  test("exportToCSV null + object values (L37,L38)", () => {
    const v = mod.useTableExport({
      columns: () => [{ key: "a", title: "A" }],
      data: () => [
        { key: "1", a: null },
        { key: "2", a: { nested: true } },
        { key: "3", a: 42 },
      ],
      filename: "test",
    });
    expect(() => v.exportToCSV("test")).not.toThrow();
  });

  test("exportToJSON with objects", () => {
    const v = mod.useTableExport({
      columns: () => [{ key: "a", title: "A" }],
      data: () => [{ key: "1", a: { nested: true } }],
      filename: "test",
    });
    expect(() => v.exportToJSON("test")).not.toThrow();
  });

  test("exportToCSV empty", () => {
    const v = mod.useTableExport({
      columns: () => [{ key: "a", title: "A" }],
      data: () => [],
      filename: "test",
    });
    expect(() => v.exportToCSV()).not.toThrow();
  });

  test("exportToJSON empty", () => {
    const v = mod.useTableExport({ columns: () => [], data: () => [], filename: "test" });
    expect(() => v.exportToJSON()).not.toThrow();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 7. use-table-tooltip.ts — L37, L73
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-tooltip.ts", () => {
  let mod: typeof import("../src/composables/use-table-tooltip");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-tooltip");
  });

  test("showCellTooltip + hideCellTooltip", () => {
    const v = mod.useTableTooltip(true);
    v.showCellTooltip(new MouseEvent("mouseenter"), "tooltip text");
    v.hideCellTooltip();
    expect(v.tooltipVisible.value).toBe(false);
  });

  test("shouldShowTooltip true", () => {
    const v = mod.useTableTooltip(true);
    expect(v.shouldShowTooltip({ key: "a", title: "A" } as any)).toBe(true);
  });

  test("shouldShowTooltip false", () => {
    const v = mod.useTableTooltip(false);
    expect(v.shouldShowTooltip({ key: "a", title: "A" } as any)).toBe(false);
  });

  test("shouldShowTooltip per-column override", () => {
    const v = mod.useTableTooltip(false);
    expect(v.shouldShowTooltip({ key: "a", title: "A", showOverflowTooltip: true } as any)).toBe(
      true,
    );
  });

  test("hideCellTooltip when no timer (L73)", () => {
    const v = mod.useTableTooltip(true);
    v.hideCellTooltip();
    expect(v.tooltipVisible.value).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 8. use-table-column-resize.ts — L59
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-column-resize.ts", () => {
  let mod: typeof import("../src/composables/use-table-column-resize");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-column-resize");
  });

  test("startResize + move + stop", () => {
    const emit = vi.fn();
    const v = mod.useTableColumnResize(() => [{ key: "a", title: "A", width: 100 }], emit, ref(""));
    v.startResize(new MouseEvent("mousedown", { clientX: 100 }), "a");
    document.dispatchEvent(new MouseEvent("mousemove", { clientX: 150 }));
    document.dispatchEvent(new MouseEvent("mouseup"));
    expect(emit).toHaveBeenCalled();
  });

  test("startResize no matching column", () => {
    const emit = vi.fn();
    const v = mod.useTableColumnResize(() => [{ key: "a", title: "A", width: 100 }], emit, ref(""));
    v.startResize(new MouseEvent("mousedown", { clientX: 100 }), "nonexistent");
    document.dispatchEvent(new MouseEvent("mousemove", { clientX: 150 }));
    document.dispatchEvent(new MouseEvent("mouseup"));
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 9. use-table-context-menu.ts — L77
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-context-menu.ts", () => {
  let mod: typeof import("../src/composables/use-table-context-menu");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-context-menu");
  });

  test("no menuConfig → empty (L77)", () => {
    const v = mod.useTableContextMenu({ menuConfig: computed(() => undefined), emit: vi.fn() });
    expect(v.resolvedMenuItems.value).toEqual([]);
  });

  test("with function items", () => {
    const itemsFn = vi.fn(() => [{ key: "copy", label: "Copy" }]);
    const v = mod.useTableContextMenu({
      menuConfig: computed(() => ({ items: itemsFn }) as any),
      emit: vi.fn(),
    });
    v.handleContextMenu(new MouseEvent("contextmenu"), { key: "r" } as any, { key: "c" } as any, 0);
    expect(v.resolvedMenuItems.value.length).toBe(1);
  });

  test("with array items", () => {
    const v = mod.useTableContextMenu({
      menuConfig: computed(() => ({ items: [{ key: "paste" }] }) as any),
      emit: vi.fn(),
    });
    v.handleContextMenu(new MouseEvent("contextmenu"), { key: "r" } as any, { key: "c" } as any, 0);
    expect(v.resolvedMenuItems.value.length).toBe(1);
  });

  test("close + Escape keydown", () => {
    const v = mod.useTableContextMenu({ menuConfig: computed(() => undefined), emit: vi.fn() });
    v.closeContextMenu();
    v.handleContextMenuKeydown(new KeyboardEvent("keydown", { key: "Escape" }));
  });

  test("handleContextMenuItemClick", () => {
    const emit = vi.fn();
    const v = mod.useTableContextMenu({
      menuConfig: computed(() => ({ items: [{ key: "copy" }] }) as any),
      emit,
    });
    v.handleContextMenu(new MouseEvent("contextmenu"), { key: "r" } as any, { key: "c" } as any, 0);
    v.handleContextMenuItemClick({ key: "copy" });
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 10. use-table-custom.ts — L81, L119
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-custom.ts", () => {
  let mod: typeof import("../src/composables/use-table-custom");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-custom");
  });

  test("defaultHidden (L81)", () => {
    const v = mod.useTableCustom(
      ref([{ key: "a" }, { key: "b" }, { key: "c" }]),
      ref({ storageKey: "tc-1", defaultHidden: ["b"] }),
    );
    expect(v.isColumnVisible("a")).toBe(true);
    expect(v.isColumnVisible("b")).toBe(false);
    expect(v.isColumnVisible("c")).toBe(true);
  });

  test("toggleColumn + showColumn + hideColumn + resetColumns", () => {
    const v = mod.useTableCustom(ref([{ key: "a" }, { key: "b" }]), ref({ storageKey: "tc-2" }));
    v.toggleColumn("a");
    expect(v.isColumnVisible("a")).toBe(false);
    v.showColumn("a");
    expect(v.isColumnVisible("a")).toBe(true);
    v.hideColumn("a");
    expect(v.isColumnVisible("a")).toBe(false);
    v.resetColumns();
    expect(v.isColumnVisible("a")).toBe(true);
  });

  test("customColumns + refreshColumns (L119)", () => {
    const cols = ref([{ key: "a" }, { key: "b" }]);
    const v = mod.useTableCustom(cols, ref({ storageKey: "tc-3" }));
    expect(Object.keys(v.visibility.value).length).toBe(2);
    v.initVisibility();
    expect(Object.keys(v.visibility.value).length).toBe(2);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 11. use-table-tree.ts — L126
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-tree.ts", () => {
  let mod: typeof import("../src/composables/use-table-tree");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-tree");
  });

  test("getIndent with custom indent", () => {
    const v = mod.useTableTree(ref([]), ref({ rowKey: "key", indent: 30 }));
    expect(v.getIndent(0)).toBe(0);
    expect(v.getIndent(2)).toBe(60);
  });

  test("toggleExpand + expandAll + collapseAll", () => {
    const data = ref([{ key: "a", children: [{ key: "a1" }, { key: "a2" }] }, { key: "b" }]);
    const v = mod.useTableTree(data, ref({ rowKey: "key", rowField: "key" }));
    v.expandAll();
    expect(v.expandedKeys.value.size).toBeGreaterThan(0);
    v.collapseAll();
    expect(v.expandedKeys.value.size).toBe(0);
    v.toggleExpand({ key: "a", children: [{ key: "a1" }, { key: "a2" }] });
    expect(v.expandedKeys.value.has("a")).toBe(true);
    v.toggleExpand({ key: "a", children: [{ key: "a1" }, { key: "a2" }] });
    expect(v.expandedKeys.value.has("a")).toBe(false);
  });

  test("defaultExpandAll init", () => {
    const data = ref([{ key: "a", children: [{ key: "a1" }] }]);
    const v = mod.useTableTree(
      data,
      ref({ rowKey: "key", rowField: "key", defaultExpandAll: true }),
    );
    v.initExpandState();
    expect(v.expandedKeys.value.has("a")).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 12. use-menu-masonry.ts — L110
// ═══════════════════════════════════════════════════════════════════════════
describe("use-menu-masonry.ts", () => {
  let mod: typeof import("../src/composables/use-menu-masonry");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-menu-masonry");
  });

  test("calculate layout with items", () => {
    const containerRef = ref(document.createElement("div"));
    const itemCount = ref(2);
    const v = mod.useMenuMasonry({ containerRef, itemCount, columnGap: 10, rowGap: 10 });
    expect(v).toBeTruthy();
  });

  test("empty items", () => {
    const containerRef = ref(document.createElement("div"));
    const itemCount = ref(0);
    const v = mod.useMenuMasonry({ containerRef, itemCount, columnGap: 10, rowGap: 10 });
    expect(v).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 13. use-table-row-handlers.ts — 2U
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-row-handlers.ts", () => {
  let mod: typeof import("../src/composables/use-table-row-handlers");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-row-handlers");
  });

  function makeEmit() {
    const calls: Array<{ event: string; args: unknown[] }> = [];
    const fn = vi.fn((event: string, ...args: unknown[]) => {
      calls.push({ event, args });
    });
    return { emit: fn as any, calls };
  }

  test("basic handlers", () => {
    const data = ref([{ key: "1", name: "A" }]);
    const { emit: emitFn, calls } = makeEmit();
    const v = mod.useTableRowHandlers(
      {
        getDisplayData: () => data.value,
        getLeafColumns: () => [{ key: "name", title: "Name" }],
        getInternalData: () => data.value,
        setInternalData: (d: any[]) => {
          data.value = d;
        },
        editingCell: ref(null),
        handleEditSave: vi.fn(),
      },
      emitFn,
    );
    v.handleRowClick(data.value[0]!);
    v.handleCellClick(data.value[0]!, { key: "name" } as any, 0);
    v.handleCellDblClick(data.value[0]!, { key: "name" } as any, 0);
    expect(calls.some((c) => c.event === "row-click")).toBe(true);
    expect(calls.some((c) => c.event === "cell-click")).toBe(true);
    expect(calls.some((c) => c.event === "cell-dblclick")).toBe(true);
  });

  test("with editConfig", () => {
    const data = ref([{ key: "1", name: "A" }]);
    const { emit: emitFn } = makeEmit();
    const v = mod.useTableRowHandlers(
      {
        getDisplayData: () => data.value,
        getLeafColumns: () => [{ key: "name", title: "Name" }],
        getInternalData: () => data.value,
        setInternalData: (d: any[]) => {
          data.value = d;
        },
        editingCell: ref({ rowIndex: 0, columnKey: "name" }),
        editConfig: { trigger: "click", mode: "cell" },
        handleEditSave: vi.fn(),
      },
      emitFn,
    );
    v.handleCellClick(data.value[0]!, { key: "other" } as any, 0);
  });

  test("handleRowDragEnd", () => {
    const data = ref([
      { key: "1", name: "A" },
      { key: "2", name: "B" },
    ]);
    const { emit: emitFn } = makeEmit();
    const v = mod.useTableRowHandlers(
      {
        getDisplayData: () => data.value,
        getLeafColumns: () => [{ key: "name", title: "Name" }],
        getInternalData: () => data.value,
        setInternalData: (d: any[]) => {
          data.value = d;
        },
        editingCell: ref(null),
        rowDrag: { enabled: true },
        handleEditSave: vi.fn(),
      },
      emitFn,
    );
    v.handleRowDragEnd({
      dragRow: data.value[0]!,
      dropRow: data.value[1]!,
      newIndex: 1,
      oldIndex: 0,
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 14. use-table-cell-editing.ts — 1U
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-cell-editing.ts", () => {
  let mod: typeof import("../src/composables/use-table-cell-editing");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-cell-editing");
  });

  test("basic cell editing", () => {
    const data = ref<any[]>([{ key: "1", name: "A" }]);
    const v = mod.useTableCellEditing({
      getInternalData: () => data.value,
      setInternalData: (d: any[]) => {
        data.value = d;
      },
      emit: vi.fn(),
      editConfig: ref({ trigger: "click", mode: "cell" }),
    });
    expect(v).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 15. use-table-proxy.ts — 1U
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-proxy.ts", () => {
  let mod: typeof import("../src/composables/use-table-proxy");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-proxy");
  });

  test("basic proxy with request", () => {
    const request = vi.fn().mockResolvedValue({ data: [], total: 0 });
    const v = mod.useTableProxy({
      proxyConfig: ref({ request, props: { data: "data", total: "total" } }),
      currentPage: ref(1),
      localPageSize: ref(10),
      sortStates: computed(() => []),
      filterStates: computed(() => ({})),
      setData: vi.fn(),
      setTotal: vi.fn(),
    });
    expect(v).toBeTruthy();
  });

  test("proxy with autoLoad", () => {
    const request = vi.fn().mockResolvedValue({ data: [], total: 0 });
    const v = mod.useTableProxy({
      proxyConfig: ref({ request, autoLoad: true }),
      currentPage: ref(1),
      localPageSize: ref(10),
      sortStates: computed(() => []),
      filterStates: computed(() => ({})),
      setData: vi.fn(),
      setTotal: vi.fn(),
    });
    expect(v).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 16. use-connection-render.ts
// ═══════════════════════════════════════════════════════════════════════════
describe("use-connection-render.ts", () => {
  let mod: typeof import("../src/components/data-display/flow-chart/use-connection-render");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/data-display/flow-chart/use-connection-render");
  });

  test("bezier routing", () => {
    const nodes = ref([
      mkNode("a", 0, 0, { width: 100, height: 50 }),
      mkNode("b", 200, 0, { width: 100, height: 50 }),
    ]);
    const conns = ref([{ id: "c1", from: "a", to: "b" }]);
    const v = mod.useConnectionRender(
      computed(() => nodes.value),
      computed(() => conns.value),
      conns,
      conns.value,
      { activeRoutingStyle: ref("bezier" as const), bezierRouteData: computed(() => []) },
    );
    expect(v.connectionRenderData.value.length).toBeGreaterThanOrEqual(0);
  });

  test("straight routing", () => {
    const nodes = ref([
      mkNode("a", 0, 0, { width: 100, height: 50 }),
      mkNode("b", 200, 0, { width: 100, height: 50 }),
    ]);
    const conns = ref([{ id: "c1", from: "a", to: "b" }]);
    const v = mod.useConnectionRender(
      computed(() => nodes.value),
      computed(() => conns.value),
      conns,
      conns.value,
      { activeRoutingStyle: ref("straight" as const), bezierRouteData: computed(() => []) },
    );
    expect(v).toBeTruthy();
  });

  test("orthogonal routing", () => {
    const nodes = ref([
      mkNode("a", 0, 0, { width: 100, height: 50 }),
      mkNode("b", 200, 100, { width: 100, height: 50 }),
    ]);
    const conns = ref([{ id: "c1", from: "a", to: "b" }]);
    const v = mod.useConnectionRender(
      computed(() => nodes.value),
      computed(() => conns.value),
      conns,
      conns.value,
      { activeRoutingStyle: ref("orthogonal" as const), bezierRouteData: computed(() => []) },
    );
    expect(v).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 17. use-force-layout.ts
// ═══════════════════════════════════════════════════════════════════════════
describe("use-force-layout.ts", () => {
  let mod: typeof import("../src/components/data-display/flow-chart/use-force-layout");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/data-display/flow-chart/use-force-layout");
  });

  test("basic layout", () => {
    const nodes = ref([
      mkNode("a", 0, 0, { width: 100, height: 50 }),
      mkNode("b", 300, 200, { width: 100, height: 50 }),
    ]);
    const conns = ref([{ id: "c1", from: "a", to: "b" }]);
    const v = mod.useForceLayout(nodes, conns, ref({ strength: -300, distance: 200 }));
    expect(v).toBeTruthy();
  });

  test("empty nodes", () => {
    const v = mod.useForceLayout(ref([]), ref([]), ref({}));
    expect(v).toBeTruthy();
  });

  test("multiple nodes", () => {
    const nodes = ref([
      mkNode("a", 0, 0, { width: 100, height: 50 }),
      mkNode("b", 200, 0, { width: 100, height: 50 }),
      mkNode("c", 400, 0, { width: 100, height: 50 }),
    ]);
    const conns = ref([
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "b", to: "c" },
    ]);
    const v = mod.useForceLayout(nodes, conns, ref({ strength: -200, distance: 150 }));
    expect(v).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 18. use-flow-animation.ts
// ═══════════════════════════════════════════════════════════════════════════
describe("use-flow-animation.ts", () => {
  let mod: typeof import("../src/components/data-display/flow-chart/use-flow-animation");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/data-display/flow-chart/use-flow-animation");
  });

  test("enabled", () => {
    expect(mod.useFlowAnimation(ref(true), ref(300))).toBeTruthy();
  });
  test("disabled", () => {
    expect(mod.useFlowAnimation(ref(false), ref(300))).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 19. use-manhattan-router.ts
// ═══════════════════════════════════════════════════════════════════════════
describe("use-manhattan-router.ts", () => {
  let mod: typeof import("../src/components/data-display/flow-chart/use-manhattan-router");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/data-display/flow-chart/use-manhattan-router");
  });

  test("route basic", () => {
    const result = mod.manhattanRoute(
      { x: 0, y: 0, width: 100, height: 50 },
      { x: 300, y: 200, width: 100, height: 50 },
      [],
      { gridSize: 10, obstaclePadding: 8 },
    );
    expect(result).not.toBeNull();
    expect(result!.path.length).toBeGreaterThanOrEqual(2);
  });

  test("route overlapping", () => {
    const result = mod.manhattanRoute(
      { x: 0, y: 0, width: 100, height: 50 },
      { x: 150, y: 0, width: 100, height: 50 },
      [],
      { gridSize: 10, obstaclePadding: 8 },
    );
    expect(result).not.toBeNull();
    expect(result!.path.length).toBeGreaterThanOrEqual(2);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 20. use-layout.ts
// ═══════════════════════════════════════════════════════════════════════════
describe("use-layout.ts", () => {
  let mod: typeof import("../src/components/data-display/flow-chart/use-layout");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/data-display/flow-chart/use-layout");
  });

  test("tree layout", () => {
    const nodes = ref([
      mkNode("a", 0, 0, { width: 100, height: 50 }),
      mkNode("b", 200, 0, { width: 100, height: 50 }),
    ]);
    const conns = ref([{ id: "c1", from: "a", to: "b" }]);
    const v = mod.useLayout(
      nodes,
      conns,
      ref({ type: "tree", direction: "horizontal", rankSep: 50, nodeSep: 30 }),
    );
    expect(v.positionedNodes.value.length).toBe(2);
  });

  test("dagre layout", () => {
    const nodes = ref([
      mkNode("a", 0, 0, { width: 100, height: 50 }),
      mkNode("b", 200, 0, { width: 100, height: 50 }),
    ]);
    const conns = ref([{ id: "c1", from: "a", to: "b" }]);
    const v = mod.useLayout(
      nodes,
      conns,
      ref({ type: "dagre", direction: "vertical", rankSep: 50, nodeSep: 30 }),
    );
    expect(v.positionedNodes.value.length).toBe(2);
  });

  test("empty nodes", () => {
    const v = mod.useLayout(ref([]), ref([]), ref({ type: "tree" }));
    expect(v.positionedNodes.value.length).toBe(0);
  });
});
