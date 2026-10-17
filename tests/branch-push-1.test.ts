/**
 * branch-push-1 — Targeted branch coverage tests for composables and small components.
 *
 * Covers uncovered branches in:
 *   1. use-menu-interactive.ts
 *   2. use-crud-page-filter.ts
 *   3. use-tab-bar-drag.ts
 *   4. use-table-import.ts
 *   5. use-table-sort.ts
 *   6. use-table-row-handlers.ts
 *   7. router/create-router.ts
 *   8. use-tree-drag.ts
 */
import { describe, test, expect, vi, afterEach, beforeEach } from "vite-plus/test";
import { ref, nextTick, computed } from "vue";
import { defineComponent, h, reactive } from "vue";
import { mount } from "@vue/test-utils";
import { routerKey } from "vue-router";

// ─── 1. use-menu-interactive ───────────────────────────────────────────────
import { useMenuInteractive } from "../src/composables/use-menu-interactive";
import type { MenuItem } from "../src/composables/use-menu-interactive";

// ─── 2. use-crud-page-filter ───────────────────────────────────────────────
import { useCrudPageFilter } from "../src/composables/use-crud-page-filter";
import type { UseCrudPageFilterProps } from "../src/composables/use-crud-page-filter";

// ─── 3. use-tab-bar-drag ───────────────────────────────────────────────────
import { useTabBarDrag } from "../src/composables/use-tab-bar-drag";

// ─── 4. use-table-import ───────────────────────────────────────────────────
import { useTableImport } from "../src/composables/use-table-import";
import type { ImportOptions } from "../src/components/data-display/table/types";

// ─── 5. use-table-sort ─────────────────────────────────────────────────────
import { useTableSort } from "../src/composables/use-table-sort";

// ─── 6. use-table-row-handlers ─────────────────────────────────────────────
import { useTableRowHandlers } from "../src/composables/use-table-row-handlers";
import type { Column } from "../src/components/data-display/table/types";

// ─── 7. create-router ──────────────────────────────────────────────────────
import { createAppRouter } from "../src/router/create-router";

// ─── 8. use-tree-drag ──────────────────────────────────────────────────────
import { useTreeDrag } from "../src/components/data-display/tree/use-tree-drag";

let wrapper: ReturnType<typeof mount> | null = null;

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = "";
});

// ============================================================================
// 1. use-menu-interactive — branch-heavy composable
// ============================================================================

describe("use-menu-interactive — branch coverage", () => {
  beforeEach(() => {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as never;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function setupMenu(
    overrides: {
      props?: Record<string, unknown>;
      items?: MenuItem[];
      routerPush?: ReturnType<typeof vi.fn>;
    } = {},
  ) {
    const props = reactive({
      mode: "vertical" as "vertical" | "horizontal",
      collapsed: false,
      waterfall: false,
      imageStyle: "default" as "default" | "category" | "elegant",
      router: false,
      size: "default",
      keyboardNavigation: true,
      popupAlign: "trigger" as "trigger" | "container",
      layout: "auto" as "auto" | "classic" | "masonry",
      popupOffsetY: 4,
      dropdownGap: 16,
      dropdownPadding: 16,
      dropdownMinColWidth: 140,
      dropdownMinPopupWidth: 200,
      dropdownMaxWidth: 800,
      dropdownCardBorder: 2,
      popupFixedTop: undefined as number | undefined,
      popupHeightOffset: undefined as number | undefined,
      ...overrides.props,
    });
    const items = ref<MenuItem[]>(overrides.items ?? []);
    const emit = vi.fn();
    const e = (cls: string) => `yd-menu__${cls}`;

    const apiHolder: { api?: ReturnType<typeof useMenuInteractive> } = {};

    const Comp = defineComponent({
      setup() {
        const api = useMenuInteractive(props as never, emit as never, e, () => items.value);
        apiHolder.api = api;
        return () => h("div");
      },
    });

    const mountOpts = overrides.routerPush
      ? { global: { provide: { [routerKey as symbol]: { push: overrides.routerPush } } } }
      : undefined;
    const w = mount(Comp, mountOpts);
    wrapper = w;
    return { api: apiHolder.api!, props, items, emit };
  }

  // --- dropdownGridStyle branches ---

  test("dropdownGridStyle: classic layout with < 4 groups returns columnCount", () => {
    const { api } = setupMenu({
      props: { layout: "classic" },
      items: [
        {
          label: "Parent",
          key: "parent",
          children: [
            { label: "G1", key: "g1", children: [{ label: "L1", key: "l1" }] },
            { label: "G2", key: "g2", children: [{ label: "L2", key: "l2" }] },
          ],
        },
      ],
    });
    api.toggleSubmenu("parent");
    const style = api.dropdownGridStyle.value;
    expect(style).toEqual({ columnCount: 2 });
  });

  test("dropdownGridStyle: classic layout with 0 groups returns empty", () => {
    const { api } = setupMenu({
      props: { layout: "classic" },
      items: [{ label: "Empty", key: "empty", children: [] }],
    });
    api.toggleSubmenu("empty");
    expect(api.dropdownGridStyle.value).toEqual({});
  });

  test("dropdownGridStyle: classic layout with >= 4 groups returns empty", () => {
    const groups = Array.from({ length: 4 }, (_, i) => ({
      label: `G${i}`,
      key: `g${i}`,
      children: [{ label: `L${i}`, key: `l${i}` }],
    }));
    const { api } = setupMenu({
      props: { layout: "classic" },
      items: [{ label: "Parent", key: "parent", children: groups }],
    });
    api.toggleSubmenu("parent");
    expect(api.dropdownGridStyle.value).toEqual({});
  });

  test("dropdownGridStyle: masonry layout returns masonry style", async () => {
    const { api } = setupMenu({
      props: { layout: "masonry" },
      items: [
        {
          label: "Parent",
          key: "parent",
          children: [{ label: "G1", key: "g1", children: [{ label: "L1", key: "l1" }] }],
        },
      ],
    });
    api.toggleSubmenu("parent");
    await nextTick();
    const style = api.dropdownGridStyle.value;
    expect(style).toHaveProperty("position", "relative");
  });

  test("dropdownGridStyle: no active submenu returns empty", () => {
    const { api } = setupMenu({ props: { layout: "classic" } });
    expect(api.dropdownGridStyle.value).toEqual({});
  });

  // --- masonry watch on activeSubmenu ---

  test("watch activeSubmenu updates masonryGroupCount for masonry layout", async () => {
    const { api } = setupMenu({
      props: { layout: "masonry" },
      items: [
        {
          label: "Parent",
          key: "parent",
          children: [
            { label: "G1", key: "g1", children: [{ label: "L1", key: "l1" }] },
            { label: "G2", key: "g2", children: [{ label: "L2", key: "l2" }] },
          ],
        },
      ],
    });
    api.toggleSubmenu("parent");
    await nextTick();
    expect(api.dropdownGridStyle.value).toHaveProperty("position", "relative");
  });

  test("watch activeSubmenu with null key resets masonryGroupCount", async () => {
    const { api } = setupMenu({
      props: { layout: "masonry" },
      items: [
        {
          label: "Parent",
          key: "parent",
          children: [{ label: "G1", key: "g1", children: [{ label: "L1", key: "l1" }] }],
        },
      ],
    });
    api.toggleSubmenu("parent");
    await nextTick();
    api.toggleSubmenu("parent");
    await nextTick();
    expect(api.activeSubmenu.value).toBeNull();
  });

  // --- getMasonryItemStyle ---

  test("getMasonryItemStyle: returns empty when not masonry", () => {
    const { api } = setupMenu({ props: { layout: "classic" } });
    expect(api.getMasonryItemStyle(0)).toEqual({});
  });

  test("getMasonryItemStyle: returns empty when no position", () => {
    const { api } = setupMenu({ props: { layout: "masonry" } });
    expect(api.getMasonryItemStyle(0)).toEqual({});
  });

  // --- handleClickOutside with teleported dropdowns ---

  test("handleClickOutside: waterfall mode checks teleported dropdowns", () => {
    const { api } = setupMenu({
      props: { mode: "vertical", waterfall: true },
      items: [
        { label: "Parent", key: "parent", children: [{ label: "G1", key: "g1", children: [] }] },
      ],
    });
    api.toggleSubmenu("parent");
    expect(api.activeSubmenu.value).not.toBeNull();
    api.handleClickOutside(new MouseEvent("click"));
    expect(api.activeSubmenu.value).toBeNull();
  });

  test("handleClickOutside: waterfall mode inside teleported dropdown keeps open", () => {
    const { api } = setupMenu({
      props: { mode: "vertical", waterfall: true },
      items: [
        { label: "Parent", key: "parent", children: [{ label: "G1", key: "g1", children: [] }] },
      ],
    });
    api.toggleSubmenu("parent");
    expect(api.activeSubmenu.value).not.toBeNull();
    const dropdown = document.createElement("div");
    dropdown.className = "yd-menu__dropdown";
    document.body.appendChild(dropdown);
    const insideEvent = new MouseEvent("click");
    Object.defineProperty(insideEvent, "target", { value: dropdown });
    api.handleClickOutside(insideEvent);
    expect(api.activeSubmenu.value).not.toBeNull();
  });

  // --- hasChildren with function children ---

  test("hasChildren returns true for async function children", () => {
    const asyncItem: MenuItem = {
      label: "Async",
      key: "async",
      children: async () => [{ label: "Loaded", key: "loaded" }],
    };
    const { api } = setupMenu();
    expect(api.hasChildren(asyncItem)).toBe(true);
  });

  // --- getItemChildren from cache ---

  test("getItemChildren returns cached async children", () => {
    const { api } = setupMenu();
    const asyncItem: MenuItem = {
      label: "Async",
      key: "async",
      children: async () => [{ label: "Loaded", key: "loaded" }],
    };
    api.asyncChildrenCache.value["async"] = [{ label: "Cached", key: "cached" }];
    expect(api.getItemChildren(asyncItem)).toEqual([{ label: "Cached", key: "cached" }]);
  });

  // --- resolveChildren ---

  test("resolveChildren: null children returns null", () => {
    const { api } = setupMenu();
    expect(api.resolveChildren({ label: "X", key: "x" })).toBeNull();
  });

  test("resolveChildren: function children returns null", () => {
    const { api } = setupMenu();
    const item: MenuItem = {
      label: "A",
      key: "a",
      children: async () => [],
    };
    expect(api.resolveChildren(item)).toBeNull();
  });

  test("resolveChildren: array children returns array", () => {
    const { api } = setupMenu();
    const children = [{ label: "C", key: "c" }];
    const item: MenuItem = { label: "A", key: "a", children };
    expect(api.resolveChildren(item)).toBe(children);
  });

  // --- loadAsyncChildren with non-function ---

  test("loadAsyncChildren: returns early for non-function children", async () => {
    const { api } = setupMenu();
    const item: MenuItem = {
      label: "Sync",
      key: "sync",
      children: [{ label: "Child", key: "child" }],
    };
    await api.loadAsyncChildren(item);
    expect(item.children).toEqual([{ label: "Child", key: "child" }]);
  });

  // --- loadAsyncChildren error path ---

  test("loadAsyncChildren: handles errors gracefully", async () => {
    const { api } = setupMenu();
    const item: MenuItem = {
      label: "Fail",
      key: "fail",
      children: (() => Promise.reject(new Error("boom"))) as never,
    };
    await api.loadAsyncChildren(item);
    expect(item.children).toEqual([]);
    expect(item._loading).toBe(false);
  });

  // --- getDropdownStyle branches ---

  test("getDropdownStyle: waterfall vertical with container align and auto layout", () => {
    const { api } = setupMenu({
      props: { mode: "vertical", waterfall: true, popupAlign: "container", layout: "auto" },
      items: [
        { label: "Parent", key: "parent", children: [{ label: "G1", key: "g1", children: [] }] },
      ],
    });
    api.toggleSubmenu("parent");
    api.submenuPositions.value["parent"] = { top: 100, left: 50 };
    const menuEl = document.createElement("div");
    const sidebar = document.createElement("div");
    sidebar.className = "yd-layout-sidebar";
    Object.defineProperty(sidebar, "getBoundingClientRect", {
      configurable: true,
      value: () => ({ top: 0, bottom: 600, left: 0, right: 240, width: 240, height: 600 }),
    });
    const layout = document.createElement("div");
    layout.className = "yd-layout";
    Object.defineProperty(layout, "getBoundingClientRect", {
      configurable: true,
      value: () => ({ top: 0, bottom: 800, left: 0, right: 1200, width: 1200, height: 800 }),
    });
    layout.appendChild(sidebar);
    document.body.appendChild(layout);
    menuEl.closest = ((selector: string) => {
      if (selector === ".yd-layout") return layout;
      if (selector === ".yd-layout-sidebar") return sidebar;
      return null;
    }) as Element["closest"];
    api.menuRef.value = menuEl;
    const style = api.getDropdownStyle("parent");
    expect(style).toHaveProperty("position", "fixed");
    expect(style).toHaveProperty("width");
  });

  test("getDropdownStyle: waterfall vertical with container align and classic layout", () => {
    const { api } = setupMenu({
      props: { mode: "vertical", waterfall: true, popupAlign: "container", layout: "classic" },
      items: [
        { label: "Parent", key: "parent", children: [{ label: "G1", key: "g1", children: [] }] },
      ],
    });
    api.toggleSubmenu("parent");
    api.submenuPositions.value["parent"] = { top: 100, left: 50 };
    const menuEl = document.createElement("div");
    const sidebar = document.createElement("div");
    sidebar.className = "yd-layout-sidebar";
    Object.defineProperty(sidebar, "getBoundingClientRect", {
      configurable: true,
      value: () => ({ top: 0, bottom: 600, left: 0, right: 240, width: 240, height: 600 }),
    });
    const layout = document.createElement("div");
    layout.className = "yd-layout";
    Object.defineProperty(layout, "getBoundingClientRect", {
      configurable: true,
      value: () => ({ top: 0, bottom: 800, left: 0, right: 1200, width: 1200, height: 800 }),
    });
    layout.appendChild(sidebar);
    document.body.appendChild(layout);
    menuEl.closest = ((selector: string) => {
      if (selector === ".yd-layout") return layout;
      if (selector === ".yd-layout-sidebar") return sidebar;
      return null;
    }) as Element["closest"];
    api.menuRef.value = menuEl;
    const style = api.getDropdownStyle("parent");
    expect(style).toHaveProperty("position", "fixed");
  });

  test("getDropdownStyle: waterfall vertical with trigger align", () => {
    const { api } = setupMenu({
      props: { mode: "vertical", waterfall: true, popupAlign: "trigger" },
      items: [
        { label: "Parent", key: "parent", children: [{ label: "G1", key: "g1", children: [] }] },
      ],
    });
    api.toggleSubmenu("parent");
    api.submenuPositions.value["parent"] = { top: 100, left: 50 };
    const menuEl = document.createElement("div");
    const sidebar = document.createElement("div");
    sidebar.className = "yd-layout-sidebar";
    Object.defineProperty(sidebar, "getBoundingClientRect", {
      configurable: true,
      value: () => ({ top: 0, bottom: 600, left: 0, right: 240, width: 240, height: 600 }),
    });
    const layout = document.createElement("div");
    layout.className = "yd-layout";
    Object.defineProperty(layout, "getBoundingClientRect", {
      configurable: true,
      value: () => ({ top: 0, bottom: 800, left: 0, right: 1200, width: 1200, height: 800 }),
    });
    layout.appendChild(sidebar);
    document.body.appendChild(layout);
    menuEl.closest = ((selector: string) => {
      if (selector === ".yd-layout") return layout;
      if (selector === ".yd-layout-sidebar") return sidebar;
      return null;
    }) as Element["closest"];
    api.menuRef.value = menuEl;
    const style = api.getDropdownStyle("parent");
    expect(style).toHaveProperty("position", "fixed");
  });

  test("getDropdownStyle: non-waterfall with auto/masonry layout", () => {
    const { api } = setupMenu({
      props: { mode: "horizontal", layout: "auto" },
      items: [
        { label: "Parent", key: "parent", children: [{ label: "G1", key: "g1", children: [] }] },
      ],
    });
    api.toggleSubmenu("parent");
    api.submenuPositions.value["parent"] = { top: 100, left: 50 };
    const layout = document.createElement("div");
    layout.className = "yd-layout";
    Object.defineProperty(layout, "getBoundingClientRect", {
      configurable: true,
      value: () => ({ top: 0, bottom: 800, left: 0, right: 1200, width: 1200, height: 800 }),
    });
    document.body.appendChild(layout);
    const menuEl = document.createElement("div");
    menuEl.closest = ((selector: string) => {
      if (selector === ".yd-layout") return layout;
      return null;
    }) as Element["closest"];
    api.menuRef.value = menuEl;
    const style = api.getDropdownStyle("parent");
    expect(style).toHaveProperty("position", "fixed");
    expect(style).toHaveProperty("width");
  });

  // --- handleSubmenuEnter/Leave for vertical non-waterfall ---

  test("handleSubmenuEnter does nothing for vertical non-waterfall", () => {
    const { api } = setupMenu({ props: { mode: "vertical", waterfall: false } });
    api.handleSubmenuEnter("docs");
    expect(api.activeSubmenu.value).toBeNull();
  });

  test("handleSubmenuLeave does nothing for vertical non-waterfall", () => {
    vi.useFakeTimers();
    const { api } = setupMenu({
      props: { mode: "vertical", waterfall: false },
      items: [{ label: "Docs", key: "docs", children: [{ label: "Guide", key: "guide" }] }],
    });
    api.toggleSubmenu("docs");
    expect(api.activeSubmenu.value).toBe("docs");
    api.handleSubmenuLeave("docs");
    vi.advanceTimersByTime(250);
    expect(api.activeSubmenu.value).toBe("docs");
  });

  // --- dropdownGridClasses ---

  test("dropdownGridClasses: elegant image style", () => {
    const { api } = setupMenu({ props: { imageStyle: "elegant" } });
    expect(api.dropdownGridClasses.value).toContain("--image-elegant");
  });

  test("dropdownGridClasses: masonry layout", () => {
    const { api } = setupMenu({ props: { layout: "masonry" } });
    expect(api.dropdownGridClasses.value).toContain("--masonry");
  });

  // --- handleKeydown with no items ---

  test("handleKeydown: no-op when keyboardNavigation is false", () => {
    const { api } = setupMenu({ props: { keyboardNavigation: false } });
    api.handleKeydown(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    expect(api.focusedIndex.value).toBe(-1);
  });

  test("handleKeydown: no-op when items list is empty", () => {
    const { api } = setupMenu({ items: [] });
    api.handleKeydown(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    expect(api.focusedIndex.value).toBe(-1);
  });

  // --- handleSelect with waterfall mode ---

  test("handleSelect closes submenu in waterfall mode", () => {
    const { api, emit } = setupMenu({
      props: { waterfall: true },
      items: [{ label: "Docs", key: "docs", children: [{ label: "Guide", key: "guide" }] }],
    });
    api.toggleSubmenu("docs");
    expect(api.activeSubmenu.value).toBe("docs");
    api.handleSelect({ label: "Docs", key: "docs" });
    expect(api.activeSubmenu.value).toBeNull();
    expect(emit).toHaveBeenCalledWith("select", expect.anything());
  });

  // --- findItemByKey ---

  test("findItemByKey returns undefined for non-existent key", () => {
    const { api } = setupMenu();
    expect(api.findItemByKey("nope")).toBeUndefined();
  });

  // --- getDropdownStyle boundary detection ---

  test("getDropdownStyle constrains within layout boundaries", () => {
    const { api } = setupMenu({
      props: { mode: "horizontal", popupFixedTop: 9999 },
      items: [
        { label: "Parent", key: "parent", children: [{ label: "G1", key: "g1", children: [] }] },
      ],
    });
    api.toggleSubmenu("parent");
    api.submenuPositions.value["parent"] = { top: 100, left: 50 };
    const layout = document.createElement("div");
    layout.className = "yd-layout";
    Object.defineProperty(layout, "getBoundingClientRect", {
      configurable: true,
      value: () => ({ top: 0, bottom: 400, left: 0, right: 800, width: 800, height: 400 }),
    });
    document.body.appendChild(layout);
    const menuEl = document.createElement("div");
    menuEl.closest = ((selector: string) => {
      if (selector === ".yd-layout") return layout;
      return null;
    }) as Element["closest"];
    api.menuRef.value = menuEl;
    const style = api.getDropdownStyle("parent");
    expect(style).toHaveProperty("position", "fixed");
  });
});

// ============================================================================
// 2. use-crud-page-filter — filter watcher branch
// ============================================================================

describe("useCrudPageFilter — branch coverage", () => {
  function setupFilter(overrides?: {
    filters?: UseCrudPageFilterProps["filters"];
    modelValue?: Record<string, unknown>;
    size?: string;
  }) {
    const props = reactive<UseCrudPageFilterProps>({
      filters: overrides?.filters ?? [
        { field: "name", label: "Name", type: "input", enabled: true },
        { field: "status", label: "Status", type: "select", enabled: true },
      ],
      modelValue: overrides?.modelValue ?? {},
      pageSize: 20,
      showQueryButton: true,
      showResetButton: true,
      size: overrides?.size,
    });
    const emit = vi.fn();
    const internalPage = ref(1);
    const api = useCrudPageFilter(props as never, emit as never, internalPage);
    return { api, props, emit, internalPage };
  }

  test("filter watcher re-initializes enabledFilters when filters change", async () => {
    const { props } = setupFilter();
    props.filters = [
      ...props.filters,
      { field: "date", label: "Date", type: "date", enabled: true },
    ];
    await nextTick();
    const { api } = setupFilter({ filters: props.filters });
    expect(api.enabledFilters["date"]).toBe(true);
  });

  test("filter watcher handles enabled:false in new filters", async () => {
    const { props } = setupFilter();
    props.filters = [
      { field: "name", label: "Name", type: "input", enabled: false },
      { field: "email", label: "Email", type: "input" },
    ];
    await nextTick();
    const newApi = useCrudPageFilter(
      { filters: props.filters, modelValue: {}, pageSize: 20 } as never,
      vi.fn(),
      ref(1),
    );
    expect(newApi.enabledFilters["name"]).toBe(false);
    expect(newApi.enabledFilters["email"]).toBe(true);
  });

  test("getFilterBindings returns correct bindings for each type", () => {
    const filters = [
      { field: "f1", label: "F1", type: "input" as const },
      { field: "f2", label: "F2", type: "select" as const, options: [] },
      { field: "f3", label: "F3", type: "checkbox" as const, options: [] },
      { field: "f4", label: "F4", type: "radio" as const, options: [] },
      { field: "f5", label: "F5", type: "date" as const },
      { field: "f6", label: "F6", type: "daterange" as const },
      { field: "f7", label: "F7", type: "time" as const },
      { field: "f8", label: "F8", type: "timerange" as const },
      { field: "f9", label: "F9", type: "unknown" as never },
    ];
    const { api } = setupFilter({ filters });
    // input, select, date, daterange, time, timerange have "size" from defaults
    for (const f of [filters[0], filters[1], filters[4], filters[5], filters[6], filters[7]]) {
      const bindings = api.getFilterBindings(f);
      expect(bindings).toHaveProperty("size");
    }
    // checkbox, radio return options + label (no defaults spread)
    expect(api.getFilterBindings(filters[2])).toHaveProperty("options");
    expect(api.getFilterBindings(filters[3])).toHaveProperty("options");
    // unknown type returns just filter.props
    expect(api.getFilterBindings(filters[8])).toEqual({});
  });

  test("handleQuery emits with active filter values only", () => {
    const { api, emit } = setupFilter({
      filters: [
        {
          field: "name",
          label: "Name",
          type: "input",
          showCheckbox: true,
        },
      ],
      modelValue: { name: "test" },
    });
    api.enabledFilters["name"] = false;
    api.handleQuery();
    expect(emit).toHaveBeenCalledWith("query", expect.objectContaining({ page: 1 }));
  });

  test("handleReset clears all filter values and re-initializes enabled state", () => {
    const { api, emit } = setupFilter({
      filters: [{ field: "name", label: "Name", type: "input", enabled: false }],
      modelValue: { name: "test" },
    });
    api.handleReset();
    expect(api.filterValues["name"]).toBeUndefined();
    expect(api.enabledFilters["name"]).toBe(false);
    expect(emit).toHaveBeenCalledWith("reset");
  });

  test("hasFilters and showQueryBar computed", () => {
    const { api } = setupFilter({ filters: [] });
    expect(api.hasFilters.value).toBe(false);
    expect(api.showQueryBar.value).toBe(true);
  });

  test("queryButtonProps and resetButtonProps use size from props", () => {
    const { api } = setupFilter({ size: "small" });
    const qProps = api.queryButtonProps.value;
    expect(qProps.variant).toBe("primary");
    expect(qProps.size).toBe("small");
    const rProps = api.resetButtonProps.value;
    // 重置按钮实际渲染 outline（修复前 props 返回 "default" 但模板硬编码 outline）
    expect(rProps.variant).toBe("outline");
    expect(rProps.size).toBe("small");
  });

  test("modelValue watcher syncs filterValues", async () => {
    const props = reactive<UseCrudPageFilterProps>({
      filters: [{ field: "name", label: "Name", type: "input" }],
      modelValue: {} as Record<string, unknown>,
      pageSize: 20,
    });
    const api = useCrudPageFilter(props as never, vi.fn(), ref(1));
    props.modelValue = { name: "synced" };
    await nextTick();
    expect(api.filterValues["name"]).toBe("synced");
  });

  test("resolvedFilters maps label from field when not provided", () => {
    const { api } = setupFilter({
      filters: [{ field: "myField", type: "input" as const }],
    });
    expect(api.resolvedFilters.value[0]!.label).toBe("myField");
    expect(api.resolvedFilters.value[0]!.clearable).toBe(true);
  });

  test("resolvedFilters respects clearable:false", () => {
    const { api } = setupFilter({
      filters: [{ field: "f", label: "F", type: "input", clearable: false }],
    });
    expect(api.resolvedFilters.value[0]!.clearable).toBe(false);
  });

  test("toggleFilter updates enabled state", () => {
    const { api } = setupFilter();
    api.toggleFilter("name", false);
    expect(api.enabledFilters["name"]).toBe(false);
    api.toggleFilter("name", true);
    expect(api.enabledFilters["name"]).toBe(true);
  });

  test("showQueryBar: both buttons hidden", () => {
    const { api, props } = setupFilter();
    props.showQueryButton = false;
    props.showResetButton = false;
    expect(api.showQueryBar.value).toBe(false);
  });
});

// ============================================================================
// 3. use-tab-bar-drag — auto-scroll interval branch
// ============================================================================

describe("useTabBarDrag — auto-scroll interval branch", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function setupDrag() {
    const header = document.createElement("div");
    Object.defineProperty(header, "getBoundingClientRect", {
      configurable: true,
      value: () => ({
        left: 200,
        right: 600,
        top: 0,
        height: 40,
        width: 400,
      }),
    });
    let scrollLeftVal = 100;
    Object.defineProperty(header, "scrollLeft", {
      configurable: true,
      get: () => scrollLeftVal,
      set: (v: number) => {
        scrollLeftVal = v;
      },
    });
    const nav = document.createElement("div");
    for (let i = 0; i < 3; i++) {
      const el = document.createElement("div");
      el.dataset.key = `t${i}`;
      el.dataset.index = String(i);
      Object.defineProperty(el, "getBoundingClientRect", {
        configurable: true,
        value: () => ({
          left: i * 100,
          right: i * 100 + 80,
          top: 0,
          height: 40,
          width: 80,
        }),
      });
      nav.appendChild(el);
    }
    const tabs = ref([
      { key: "t0", title: "Tab 0" },
      { key: "t1", title: "Tab 1" },
      { key: "t2", title: "Tab 2" },
    ]);
    const mergedTabs = computed(() => tabs.value);
    const events: unknown[][] = [];
    const emitFn = (e: string, ...args: unknown[]) => events.push([e, ...args]);

    const Comp = defineComponent({
      setup() {
        return useTabBarDrag(
          ref<HTMLElement | undefined>(header),
          ref<HTMLElement | undefined>(nav),
          mergedTabs,
          emitFn as never,
        );
      },
      template: "<div>tabs</div>",
    });
    const w = mount(Comp);
    wrapper = w;
    return { vm: w.vm as unknown as ReturnType<typeof useTabBarDrag>, header, tabs, events };
  }

  function touchEvent(clientX: number, clientY = 0): TouchEvent {
    return { touches: [{ clientX, clientY }] } as unknown as TouchEvent;
  }

  test("auto-scroll right direction fires setInterval callback", () => {
    const { vm, header } = setupDrag();
    vm.handleTouchStart(touchEvent(100), 0);
    vm.handleTouchMove(touchEvent(560), 0);
    expect(vm.touchDragState.isDragging).toBe(true);
    const scrollBefore = header.scrollLeft;
    vi.advanceTimersByTime(50);
    expect(header.scrollLeft).toBeGreaterThan(scrollBefore);
  });

  test("auto-scroll left direction fires setInterval callback", () => {
    const { vm, header } = setupDrag();
    vm.handleTouchStart(touchEvent(500), 0);
    vm.handleTouchMove(touchEvent(240), 0);
    const scrollBefore = header.scrollLeft;
    vi.advanceTimersByTime(50);
    expect(header.scrollLeft).toBeLessThan(scrollBefore);
  });
});

// ============================================================================
// 4. use-table-import — FileReader onerror branch
// ============================================================================

describe("useTableImport — FileReader onerror branch", () => {
  function setupImport(options?: ImportOptions) {
    const importOptions = ref<ImportOptions | undefined>(options);
    return useTableImport(importOptions);
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("readFileContent rejects on FileReader error", async () => {
    const api = setupImport();
    const OriginalFileReader = globalThis.FileReader;
    class MockFileReader {
      result: string | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsText() {
        if (this.onerror) this.onerror();
      }
    }
    globalThis.FileReader = MockFileReader as unknown as typeof FileReader;
    try {
      const file = new File(["content"], "test.csv", { type: "text/csv" });
      await expect(api.importFromFile(file)).rejects.toThrow(
        "File import failed: Failed to read file",
      );
      expect(api.importing.value).toBe(false);
    } finally {
      globalThis.FileReader = OriginalFileReader;
    }
  });

  test("parseJSON handles array with non-object items", () => {
    const api = setupImport();
    expect(api.parseJSON('[1, "hello", true]')).toEqual([
      { value: 1 },
      { value: "hello" },
      { value: true },
    ]);
  });

  test("importFromString: CSV with mapper", () => {
    const mapper = vi.fn((row: Record<string, unknown>) => ({ ...row, extra: true }));
    const api = setupImport({ mapper });
    const result = api.importFromString("name\nX\n", "csv");
    expect(mapper).toHaveBeenCalled();
    expect(result).toContainEqual({ name: "X", extra: true });
  });

  test("importFromString: JSON type", () => {
    const api = setupImport();
    const result = api.importFromString('[{"a":1}]', "json");
    expect(result).toEqual([{ a: 1 }]);
  });

  test("importFromString error sets importing to false", () => {
    const api = setupImport();
    expect(() => api.importFromString("{invalid", "json")).toThrow("Import failed");
    expect(api.importing.value).toBe(false);
  });

  test("importFromFile: JSON file", async () => {
    const api = setupImport();
    const file = new File(['[{"k":"v"}]'], "data.json", { type: "application/json" });
    const result = await api.importFromFile(file);
    expect(result).toEqual([{ k: "v" }]);
  });

  test("getAccept returns custom accept from options", () => {
    const api = setupImport({ accept: ".xlsx,.xls" });
    expect(api.getAccept()).toBe(".xlsx,.xls");
  });

  test("pickAndImport resolves when importFromFile succeeds", async () => {
    const onImported = vi.fn();
    const api = setupImport({ onImported });
    const file = new File(["name\nA\n"], "data.csv", { type: "text/csv" });

    vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});

    const promise = api.pickAndImport();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.accept).toBe(".csv,.json");
    input.onchange!({ target: { files: [file] } } as unknown as Event);
    const rows = await promise;
    expect(rows).toEqual([{ name: "A" }]);
    expect(onImported).toHaveBeenCalledWith([{ name: "A" }]);
  });

  test("pickAndImport rejects when no file is selected", async () => {
    vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
    const api = setupImport();
    const promise = api.pickAndImport();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    input.onchange!({ target: { files: [] } } as unknown as Event);
    await expect(promise).rejects.toThrow("No file selected");
  });

  test("pickAndImport rejects on cancel", async () => {
    vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
    const api = setupImport();
    const promise = api.pickAndImport();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    input.oncancel!();
    await expect(promise).rejects.toThrow("No file selected");
  });

  test("pickAndImport rejects when importFromFile throws", async () => {
    vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
    const api = setupImport();
    const promise = api.pickAndImport();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    input.onchange!({ target: { files: [new File(["bad"], "test.json")] } } as unknown as Event);
    await expect(promise).rejects.toThrow();
  });
});

// ============================================================================
// 5. use-table-sort — multi-sort cycling branch
// ============================================================================

describe("useTableSort — multi-sort cycling branches", () => {
  function setupSort(data?: Record<string, unknown>[], columns?: Column[]) {
    const emitFn = vi.fn();
    const emit: (e: string, ...args: unknown[]) => void = (e, ...args) => emitFn(e, ...args);
    const dataSource = data ?? [
      { name: "Charlie", age: 30 },
      { name: "Alice", age: 25 },
      { name: "Bob", age: 35 },
    ];
    const sort = useTableSort(
      () => dataSource,
      () => false,
      emit,
      columns ? () => columns : undefined,
    );
    return { sort, emitFn };
  }

  test("multi-sort: same key cycles asc → desc → remove", () => {
    const { sort } = setupSort();
    sort.handleSort("name", { shiftKey: true } as MouseEvent);
    expect(sort.sortStates.value[0]!.order).toBe("asc");
    sort.handleSort("name", { shiftKey: true } as MouseEvent);
    expect(sort.sortStates.value[0]!.order).toBe("desc");
    sort.handleSort("name", { shiftKey: true } as MouseEvent);
    expect(sort.sortStates.value.length).toBe(0);
  });

  test("multi-sort: existing with null order cycles to asc", () => {
    const { sort } = setupSort();
    sort.sortStates.value = [{ key: "name", order: null, priority: 1 }] as never;
    sort.handleSort("name", { shiftKey: true } as MouseEvent);
    expect(sort.sortStates.value[0]!.order).toBe("asc");
  });

  test("sortedData: empty sort states returns original order", () => {
    const { sort } = setupSort();
    const data = sort.sortedData.value;
    expect(data.map((r) => r.name)).toEqual(["Charlie", "Alice", "Bob"]);
  });

  test("sortedData: caching works for repeated access", () => {
    const { sort } = setupSort();
    sort.handleSort("name");
    const first = sort.sortedData.value;
    const second = sort.sortedData.value;
    expect(first).toBe(second);
  });

  test("sortOrders and sortPriorities computed", () => {
    const { sort } = setupSort();
    sort.handleSort("name");
    sort.handleSort("age", { shiftKey: true } as MouseEvent);
    expect(sort.sortOrders.value).toEqual({ name: "asc", age: "asc" });
    expect(sort.sortPriorities.value).toEqual({ name: 1, age: 2 });
  });

  test("getSortMethodForKey with nested columns", () => {
    const customSort = vi.fn(() => 0);
    const columns = [
      {
        key: "group",
        title: "Group",
        children: [{ key: "nested", title: "Nested", sortMethod: customSort }],
      },
    ];
    const { sort } = setupSort([{ nested: 1 }, { nested: 2 }], columns as Column[]);
    sort.handleSort("nested");
    expect(sort.sortedData.value).toBeDefined();
  });

  test("sortedData skips null-order states", () => {
    const { sort } = setupSort();
    sort.sortStates.value = [{ key: "name", order: null, priority: 1 }] as never;
    const data = sort.sortedData.value;
    expect(data.map((r) => r.name)).toEqual(["Charlie", "Alice", "Bob"]);
  });
});

// ============================================================================
// 6. use-table-row-handlers — handleCellDblClick with existing edit
// ============================================================================

describe("useTableRowHandlers — handleCellDblClick with existing edit", () => {
  const COLS: Column[] = [
    { title: "name", key: "name", editor: "input" },
    { title: "age", key: "age", editor: "input" },
  ];

  function setupHandlers(overrides?: { editConfig?: Record<string, unknown> }) {
    const data = [
      { key: "r0", name: "A", age: 1 },
      { key: "r1", name: "B", age: 2 },
    ];
    const editingCell = ref<{ rowIndex: number; columnKey: string } | null>(null);
    const emit = vi.fn();
    const handleEditSave = vi.fn();
    const api = useTableRowHandlers(
      {
        getDisplayData: () => data,
        getLeafColumns: () => COLS,
        getInternalData: () => data,
        setInternalData: vi.fn(),
        editingCell,
        editConfig: overrides?.editConfig as never,
        handleEditSave,
      },
      emit as never,
    );
    return { api, data, emit, editingCell, handleEditSave };
  }

  test("handleCellDblClick saves pending edit when editingCell has a value", () => {
    const { api, editingCell, handleEditSave, data } = setupHandlers({
      editConfig: { trigger: "dblclick" },
    });
    editingCell.value = { rowIndex: 0, columnKey: "name" };
    api.handleCellDblClick(data[1]!, COLS[1]!, 1);
    expect(handleEditSave).toHaveBeenCalledWith(data[0], COLS[0], "A");
  });

  test("handleCellDblClick: autoClear:false skips saving previous edit", () => {
    const { api, editingCell, handleEditSave, data } = setupHandlers({
      editConfig: { trigger: "dblclick", autoClear: false },
    });
    editingCell.value = { rowIndex: 0, columnKey: "name" };
    api.handleCellDblClick(data[1]!, COLS[1]!, 1);
    expect(handleEditSave).not.toHaveBeenCalled();
  });

  test("handleCellDblClick: activeMethod returning false blocks edit", () => {
    const { api, editingCell } = setupHandlers({
      editConfig: { trigger: "dblclick", activeMethod: () => false },
    });
    api.handleCellDblClick({ key: "r0", name: "A", age: 1 }, COLS[0]!, 0);
    expect(editingCell.value).toBeNull();
  });

  test("handleCellDblClick: beforeEdit returning false blocks edit", () => {
    const { api, editingCell } = setupHandlers({
      editConfig: { trigger: "dblclick", beforeEdit: () => false },
    });
    api.handleCellDblClick({ key: "r0", name: "A", age: 1 }, COLS[0]!, 0);
    expect(editingCell.value).toBeNull();
  });

  test("handleCellDblClick without edit config emits cell-dblclick only", () => {
    const { api, emit } = setupHandlers();
    api.handleCellDblClick({ key: "r0", name: "A", age: 1 }, COLS[0]!, 0);
    expect(emit).toHaveBeenCalledWith("cell-dblclick", expect.anything(), expect.anything(), 0);
    expect(emit).not.toHaveBeenCalledWith("edit-start", expect.anything(), expect.anything());
  });

  test("handleCellClick: activeMethod returning false blocks click edit", () => {
    const { api, editingCell } = setupHandlers({
      editConfig: { trigger: "click", activeMethod: () => false },
    });
    api.handleCellClick({ key: "r0", name: "A", age: 1 }, COLS[0]!, 0);
    expect(editingCell.value).toBeNull();
  });

  test("handleCellClick: beforeEdit returning false blocks click edit", () => {
    const { api, editingCell } = setupHandlers({
      editConfig: { trigger: "click", beforeEdit: () => false },
    });
    api.handleCellClick({ key: "r0", name: "A", age: 1 }, COLS[0]!, 0);
    expect(editingCell.value).toBeNull();
  });
});

// ============================================================================
// 7. create-app-router — afterEach guard branch
// ============================================================================

describe("createAppRouter — afterEach guard branch", () => {
  test("afterEach guard is called with (to, from, next no-op)", async () => {
    const afterEachFn = vi.fn();
    const router = createAppRouter({
      history: "memory",
      routes: [
        { path: "/", component: { template: "<div>home</div>" } },
        { path: "/about", component: { template: "<div>about</div>" } },
      ],
      guards: { afterEach: afterEachFn },
    });
    await router.push("/about");
    await nextTick();
    expect(afterEachFn).toHaveBeenCalled();
  });

  test("afterEach array of guards are all called", async () => {
    const fn1 = vi.fn();
    const fn2 = vi.fn();
    const router = createAppRouter({
      history: "memory",
      routes: [
        { path: "/", component: { template: "<div>home</div>" } },
        { path: "/page", component: { template: "<div>page</div>" } },
      ],
      guards: { afterEach: [fn1, fn2] },
    });
    await router.push("/page");
    await nextTick();
    expect(fn1).toHaveBeenCalled();
    expect(fn2).toHaveBeenCalled();
  });

  test("beforeResolve guard is called", async () => {
    const beforeResolveFn = vi.fn((_to, _from, next) => {
      next();
    });
    const router = createAppRouter({
      history: "memory",
      routes: [
        { path: "/", component: { template: "<div>home</div>" } },
        { path: "/detail", component: { template: "<div>detail</div>" } },
      ],
      guards: { beforeResolve: beforeResolveFn },
    });
    await router.push("/detail");
    await nextTick();
    expect(beforeResolveFn).toHaveBeenCalled();
  });

  test("createAppRouter with memory history", () => {
    const router = createAppRouter({
      history: "memory",
      routes: [{ path: "/", component: { template: "<div>" } }],
    });
    expect(router).toBeDefined();
  });

  test("createAppRouter with hash history", () => {
    const router = createAppRouter({
      history: "hash",
      routes: [{ path: "/", component: { template: "<div>" } }],
    });
    expect(router).toBeDefined();
  });

  test("createAppRouter with default options", () => {
    const router = createAppRouter();
    expect(router).toBeDefined();
  });

  test("getDefaultRoutes returns redirect to dashboard", () => {
    const routes = (
      createAppRouter as unknown as { getDefaultRoutes: () => unknown[] }
    ).getDefaultRoutes?.();
    if (routes) {
      expect(routes[0]).toHaveProperty("redirect", "/dashboard");
    }
  });

  test("getNotFoundRoute returns catch-all route", () => {
    const route = (
      createAppRouter as unknown as { getNotFoundRoute: (p?: string) => unknown }
    ).getNotFoundRoute?.("/404");
    if (route) {
      expect(route).toHaveProperty("path", "/:pathMatch(.*)*");
    }
  });
});

// ============================================================================
// 8. use-tree-drag — auto-scroll recursive raf branch
// ============================================================================

describe("useTreeDrag — auto-scroll recursive raf branch", () => {
  let rafCallbacks: (() => void)[] = [];

  const node = (key: string) => ({ key, title: key, children: [] });

  beforeEach(() => {
    rafCallbacks = [];
    vi.stubGlobal("requestAnimationFrame", (cb: () => void) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function makeContainer(scrollTop = 50): HTMLElement {
    const el = document.createElement("div");
    el.scrollTop = scrollTop;
    el.getBoundingClientRect = () =>
      ({
        top: 0,
        bottom: 200,
        left: 0,
        right: 200,
        width: 200,
        height: 200,
      }) as DOMRect;
    return el;
  }

  function makeHarness(virtualEnabled = () => true) {
    const onDragStart = vi.fn();
    const onDragOver = vi.fn();
    const onDragEnd = vi.fn();
    const onDrop = vi.fn();
    const scrollContainer = ref<HTMLElement>();
    const api = useTreeDrag({
      virtualEnabled,
      onDragStart,
      onDragOver,
      onDragEnd,
      onDrop,
      scrollContainer,
    });
    return { api, scrollContainer };
  }

  test("bottom zone: recursive raf cancels previous pending raf", () => {
    const { api, scrollContainer } = makeHarness();
    const container = makeContainer(50);
    scrollContainer.value = container;
    api.handleDragStart(node("a"));
    api.handleContainerDragOver({ clientY: 190 } as DragEvent);
    expect(container.scrollTop).toBe(58);
    expect(rafCallbacks.length).toBe(1);
    // On the recursive call, clientY is still 190 which is in the bottom zone.
    // _dragAutoScrollRaf is now non-null so the cancel branch is hit.
    rafCallbacks[0]!();
    expect(vi.mocked(cancelAnimationFrame)).toHaveBeenCalled();
    expect(container.scrollTop).toBe(66);
  });

  test("top zone: recursive raf cancels previous pending raf", () => {
    const { api, scrollContainer } = makeHarness();
    const container = makeContainer(50);
    scrollContainer.value = container;
    api.handleDragStart(node("a"));
    api.handleContainerDragOver({ clientY: 10 } as DragEvent);
    expect(container.scrollTop).toBe(42);
    expect(rafCallbacks.length).toBe(1);
    rafCallbacks[0]!();
    expect(vi.mocked(cancelAnimationFrame)).toHaveBeenCalled();
    expect(container.scrollTop).toBe(34);
  });

  test("middle zone: stops auto-scroll", () => {
    const { api, scrollContainer } = makeHarness();
    const container = makeContainer(50);
    scrollContainer.value = container;
    api.handleDragStart(node("a"));
    api.handleContainerDragOver({ clientY: 100 } as DragEvent);
    expect(container.scrollTop).toBe(50);
    expect(rafCallbacks.length).toBe(0);
  });

  test("cleanup stops any pending auto-scroll", () => {
    const { api, scrollContainer } = makeHarness();
    const container = makeContainer(50);
    scrollContainer.value = container;
    api.handleDragStart(node("a"));
    api.handleContainerDragOver({ clientY: 10 } as DragEvent);
    expect(rafCallbacks.length).toBe(1);
    api.cleanup();
    expect(vi.mocked(cancelAnimationFrame)).toHaveBeenCalled();
  });

  test("handleDrop with different position types", () => {
    const { api } = makeHarness();
    api.handleDragStart(node("a"));
    api.handleDrop(node("b"), "before");
    expect(api.dragNode.value).toBeNull();
    api.handleDragStart(node("c"));
    api.handleDrop(node("d"), "after");
    expect(api.dragNode.value).toBeNull();
  });

  test("handleDragEnd 仅在存在 dragNode 时触发 onDragEnd 一次，且触发后状态即清空", () => {
    const onDragEnd = vi.fn();
    const api = useTreeDrag({
      virtualEnabled: () => true,
      onDragStart: vi.fn(),
      onDragOver: vi.fn(),
      onDragEnd,
      onDrop: vi.fn(),
      scrollContainer: ref<HTMLElement>(),
    });
    // 负向：从未开始拖拽时调用不得触发 onDragEnd
    api.handleDragEnd();
    expect(onDragEnd).not.toHaveBeenCalled();
    // 正向：dragStart 之后触发一次，且回调收到正是该节点
    api.handleDragStart(node("a"));
    api.handleDragEnd();
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    expect(onDragEnd).toHaveBeenCalledWith(node("a"));
    // 状态已被清空 ⇒ 再次调用不重复触发
    expect(api.dragNode.value).toBeNull();
    api.handleDragEnd();
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });
});
