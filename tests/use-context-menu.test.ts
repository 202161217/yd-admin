/**
 * Context Menu 单元测试 — readonly guard, menu item merging, handleSelect dispatch
 */
import { expect, test, describe, vi } from "vite-plus/test";
import { ref, defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";
import {
  useContextMenu,
  type ContextMenuCallbacks,
} from "../src/components/data-display/flow-chart/use-context-menu";

/** Mount a component to run composable inside setup() context */
function withSetup<T>(factory: () => T): { api: T } {
  let result: T;
  const Comp = defineComponent({
    setup() {
      result = factory();
      return () => h("div");
    },
  });
  mount(Comp);
  return { api: result! };
}

// ─── Test Data ────────────────────────────────────────────────────────

function makeNodes(count: number): FlowNode[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `node-${i}`,
    type: "rect" as const,
    x: i * 200,
    y: 0,
    width: 120,
    height: 60,
    label: `Node ${i}`,
  }));
}

// ─── Readonly guard ──────────────────────────────────────────────────

describe("readonly guard", () => {
  test("showNodeMenu does nothing in readonly mode", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef, { readonly: true }));

    api.showNodeMenu("node-0", 100, 200);
    expect(api.state.value.visible).toBe(false);
  });

  test("showConnectionMenu does nothing in readonly mode", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef, { readonly: true }));

    api.showConnectionMenu("conn-1", 100, 200);
    expect(api.state.value.visible).toBe(false);
  });

  test("showCanvasMenu does nothing in readonly mode", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef, { readonly: true }));

    api.showCanvasMenu(100, 200);
    expect(api.state.value.visible).toBe(false);
  });

  test("showNodeMenu works in non-readonly mode", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef, { readonly: false }));

    api.showNodeMenu("node-0", 100, 200);
    expect(api.state.value.visible).toBe(true);
    expect(api.state.value.targetType).toBe("node");
    expect(api.state.value.targetId).toBe("node-0");
  });
});

// ─── Menu items ──────────────────────────────────────────────────────

describe("menu items", () => {
  test("node menu has default items", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef));

    api.showNodeMenu("node-0", 0, 0);
    const keys = api.state.value.items.filter((i) => i.key).map((i) => i.key);
    expect(keys).toContain("copy");
    expect(keys).toContain("paste");
    expect(keys).toContain("delete");
    expect(keys).toContain("bringToFront");
    expect(keys).toContain("sendToBack");
  });

  test("connection menu has default items", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef));

    api.showConnectionMenu("conn-1", 0, 0);
    const keys = api.state.value.items.filter((i) => i.key).map((i) => i.key);
    expect(keys).toContain("editLabel");
    expect(keys).toContain("delete");
  });

  test("canvas menu has default items", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef));

    api.showCanvasMenu(0, 0);
    const keys = api.state.value.items.filter((i) => i.key).map((i) => i.key);
    expect(keys).toContain("selectAll");
    expect(keys).toContain("fitView");
    expect(keys).toContain("zoomIn");
    expect(keys).toContain("zoomOut");
    expect(keys).toContain("resetZoom");
  });

  test("custom items are merged after defaults", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);

    const customItems = [{ key: "customAction", label: "Custom", icon: "star" }];

    const { api } = withSetup(() =>
      useContextMenu(nodesRef, connsRef, { nodeMenuItems: customItems }),
    );

    api.showNodeMenu("node-0", 0, 0);
    const keys = api.state.value.items.filter((i) => i.key).map((i) => i.key);
    expect(keys).toContain("customAction");
    // Custom item comes after defaults (with separator)
    const customIdx = keys.indexOf("customAction");
    const deleteIdx = keys.indexOf("delete");
    expect(customIdx).toBeGreaterThan(deleteIdx);
  });

  test("delete is disabled when only one node exists", () => {
    const nodesRef = ref(makeNodes(1));
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef));

    api.showNodeMenu("node-0", 0, 0);
    const deleteItem = api.state.value.items.find((i) => i.key === "delete");
    expect(deleteItem?.disabled).toBe(true);
  });
});

// ─── hideMenu ────────────────────────────────────────────────────────

describe("hideMenu", () => {
  test("hides visible menu", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef));

    api.showNodeMenu("node-0", 100, 200);
    expect(api.state.value.visible).toBe(true);

    api.hideMenu();
    expect(api.state.value.visible).toBe(false);
  });
});

// ─── handleSelect dispatch ──────────────────────────────────────────

describe("handleSelect", () => {
  test("dispatches copy callback", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);
    const callbacks: ContextMenuCallbacks = { onCopy: vi.fn() };

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef, { callbacks }));

    api.showNodeMenu("node-0", 0, 0);
    api.handleSelect({ key: "copy", label: "Copy" });

    expect(callbacks.onCopy).toHaveBeenCalledWith("node-0");
    expect(api.state.value.visible).toBe(false);
  });

  test("dispatches delete callback with targetType", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);
    const callbacks: ContextMenuCallbacks = { onDelete: vi.fn() };

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef, { callbacks }));

    api.showNodeMenu("node-1", 0, 0);
    api.handleSelect({ key: "delete", label: "Delete" });

    expect(callbacks.onDelete).toHaveBeenCalledWith("node", "node-1");
  });

  test("dispatches selectAll callback for canvas menu", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);
    const callbacks: ContextMenuCallbacks = { onSelectAll: vi.fn() };

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef, { callbacks }));

    api.showCanvasMenu(0, 0);
    api.handleSelect({ key: "selectAll", label: "Select All" });

    expect(callbacks.onSelectAll).toHaveBeenCalled();
  });

  test("dispatches fitView callback", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);
    const callbacks: ContextMenuCallbacks = { onFitView: vi.fn() };

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef, { callbacks }));

    api.showCanvasMenu(0, 0);
    api.handleSelect({ key: "fitView", label: "Fit View" });

    expect(callbacks.onFitView).toHaveBeenCalled();
  });

  test("does nothing for separator items (no key)", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);
    const callbacks: ContextMenuCallbacks = { onCopy: vi.fn() };

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef, { callbacks }));

    api.showNodeMenu("node-0", 0, 0);
    api.handleSelect({ separator: true, label: "" });

    expect(callbacks.onCopy).not.toHaveBeenCalled();
    expect(api.state.value.visible).toBe(true);
  });
});

// ─── State ───────────────────────────────────────────────────────────

describe("state", () => {
  test("initial state is hidden", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef));

    expect(api.state.value.visible).toBe(false);
    expect(api.state.value.targetType).toBe("canvas");
    expect(api.state.value.targetId).toBeNull();
  });

  test("state updates on showCanvasMenu", () => {
    const nodesRef = ref(makeNodes(3));
    const connsRef = ref<FlowConnection[]>([]);

    const { api } = withSetup(() => useContextMenu(nodesRef, connsRef));

    api.showCanvasMenu(150, 250);
    expect(api.state.value.x).toBe(150);
    expect(api.state.value.y).toBe(250);
    expect(api.state.value.targetType).toBe("canvas");
    expect(api.state.value.targetId).toBeNull();
  });
});
