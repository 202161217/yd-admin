/**
 * useMenuInteractive 测试 — 菜单交互：键盘导航、选择/路由、子菜单开关、
 * 异步子菜单、悬停定时、点击外部、下拉定位与瀑布流样式。
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import { defineComponent, h, nextTick, ref, reactive } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { routerKey } from "vue-router";
import { useMenuInteractive } from "../src/composables/use-menu-interactive";
import type { MenuItem } from "../src/composables/use-menu-interactive";

beforeEach(() => {
  // ResizeObserver 桩由 tests/setup.ts 全局提供
  for (const key of Object.keys(focusCalls)) delete focusCalls[key];
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const ITEMS: MenuItem[] = [
  { label: "Home", key: "home" },
  { label: "Docs", key: "docs", children: [{ label: "Guide", key: "guide" }] },
  { label: "Hidden", key: "hidden", hidden: true },
  {
    label: "Async",
    key: "async",
    children: async () => [{ label: "Loaded", key: "loaded" }],
  },
];

function setup(
  overrides: {
    props?: Record<string, unknown>;
    items?: MenuItem[];
    routerPush?: ReturnType<typeof vi.fn>;
    onMount?: (api: ReturnType<typeof useMenuInteractive>) => void;
  } = {},
) {
  const props = reactive({
    mode: "vertical",
    collapsed: false,
    waterfall: false,
    imageStyle: "default",
    router: false,
    size: "default",
    keyboardNavigation: true,
    popupAlign: "trigger",
    layout: "auto",
    ...overrides.props,
  });
  const items = ref<MenuItem[]>(overrides.items ?? ITEMS);
  const emit = vi.fn();
  const slot = {} as Record<string, unknown>;
  const e = (cls: string) => `yd-menu__${cls}`;

  const Comp = defineComponent({
    setup() {
      const api = useMenuInteractive(props as never, emit as never, e, () => items.value);
      slot.api = api;
      return () => h("div");
    },
  });
  const mountOptions = overrides.routerPush
    ? { global: { provide: { [routerKey as symbol]: { push: overrides.routerPush } } } }
    : undefined;
  const wrapper = mount(Comp, mountOptions);
  if (overrides.onMount) overrides.onMount(slot.api as ReturnType<typeof useMenuInteractive>);
  return { api: slot.api as ReturnType<typeof useMenuInteractive>, props, items, emit, wrapper };
}

describe("useMenuInteractive — classes", () => {
  test("menuClasses reflect mode, collapsed and size", () => {
    const { api } = setup({ props: { collapsed: true, size: "small" } });
    expect(api.menuClasses.value).toContain("yd-menu--vertical");
    expect(api.menuClasses.value).toContain("yd-menu--collapsed");
    expect(api.menuClasses.value).toContain("yd-menu--small");
  });

  test("dropdownGridClasses reflect layout and image style", () => {
    const { api } = setup({ props: { layout: "classic", imageStyle: "category" } });
    expect(api.dropdownGridClasses.value).toContain("yd-menu__dropdown-grid");
    expect(api.dropdownGridClasses.value).toContain("--classic");
    expect(api.dropdownGridClasses.value).toContain("--image-category");
  });
});

describe("useMenuInteractive — keyboard navigation", () => {
  test("arrow keys cycle focus and focus the matching element", () => {
    const { api } = setup({ onMount: (a) => setMenuEl(a, ["home", "docs", "hidden", "async"]) });
    api.handleKeydown(keyEvent("ArrowDown"));
    expect(api.focusedIndex.value).toBe(0);
    expect(focusCalls["home"]).toBe(true);
    api.handleKeydown(keyEvent("ArrowDown"));
    api.handleKeydown(keyEvent("ArrowDown"));
    expect(api.focusedIndex.value).toBe(2);
    api.handleKeydown(keyEvent("ArrowUp"));
    expect(api.focusedIndex.value).toBe(1);
    expect(focusCalls["docs"]).toBe(true);
  });

  test("hidden items are skipped in keyboard cycling", () => {
    const { api } = setup({ onMount: (a) => setMenuEl(a, ["home", "docs", "hidden", "async"]) });
    api.handleKeydown(keyEvent("ArrowDown"));
    api.handleKeydown(keyEvent("ArrowDown"));
    expect(api.focusedIndex.value).toBe(1);
  });

  test("Enter selects a leaf item", () => {
    const { api, emit } = setup({ onMount: (a) => setMenuEl(a, ["home"]) });
    api.handleKeydown(keyEvent("ArrowDown"));
    api.handleKeydown(keyEvent("Enter"));
    expect(emit).toHaveBeenCalledWith("update:modelValue", "home");
    expect(emit).toHaveBeenCalledWith("select", expect.objectContaining({ key: "home" }));
  });

  test("Enter toggles a submenu for parent items", () => {
    const { api } = setup({ onMount: (a) => setMenuEl(a, ["home", "docs"]) });
    api.handleKeydown(keyEvent("ArrowDown"));
    api.handleKeydown(keyEvent("ArrowDown"));
    api.handleKeydown(keyEvent("Enter"));
    expect(api.activeSubmenu.value).toBe("docs");
  });

  test("Escape closes the open submenu", () => {
    const { api } = setup();
    api.toggleSubmenu("docs");
    api.handleKeydown(keyEvent("Escape"));
    expect(api.activeSubmenu.value).toBeNull();
  });
});

describe("useMenuInteractive — selection", () => {
  test("handleSelect emits modelValue and select", () => {
    const { api, emit } = setup();
    api.handleSelect(ITEMS[0]!);
    expect(emit).toHaveBeenCalledWith("update:modelValue", "home");
    expect(emit).toHaveBeenCalledWith("select", ITEMS[0]);
  });

  test("disabled items cannot be selected", () => {
    const { api, emit } = setup();
    api.handleSelect({ label: "X", key: "x", disabled: true });
    expect(emit).not.toHaveBeenCalled();
  });

  test("router mode pushes the item route", () => {
    const routerPush = vi.fn();
    const { api } = setup({ props: { router: true }, routerPush });
    api.handleSelect({ label: "Home", key: "home", route: "/home" });
    expect(routerPush).toHaveBeenCalledWith("/home");
  });

  test("horizontal mode closes the submenu after selection", () => {
    const { api } = setup({ props: { mode: "horizontal" } });
    api.toggleSubmenu("docs");
    expect(api.activeSubmenu.value).toBeNull();
  });
});

describe("useMenuInteractive — submenu toggle & hover", () => {
  test("toggleSubmenu opens, then closes", () => {
    const { api } = setup();
    api.toggleSubmenu("docs");
    expect(api.activeSubmenu.value).toBe("docs");
    api.toggleSubmenu("docs");
    expect(api.activeSubmenu.value).toBeNull();
  });

  test("handleSubmenuEnter opens for horizontal and waterfall", () => {
    const { api } = setup({ props: { mode: "horizontal" } });
    api.handleSubmenuEnter("docs");
    expect(api.activeSubmenu.value).toBe("docs");
  });

  test("handleSubmenuLeave closes after a delay", () => {
    vi.useFakeTimers();
    const { api } = setup({ props: { mode: "horizontal" } });
    api.handleSubmenuEnter("docs");
    api.handleSubmenuLeave("docs");
    vi.advanceTimersByTime(250);
    expect(api.activeSubmenu.value).toBeNull();
  });

  test("re-entering before the close timer cancels it", () => {
    vi.useFakeTimers();
    const { api } = setup({ props: { mode: "horizontal" } });
    api.handleSubmenuEnter("docs");
    api.handleSubmenuLeave("docs");
    api.handleSubmenuEnter("docs");
    vi.advanceTimersByTime(250);
    expect(api.activeSubmenu.value).toBe("docs");
  });
});

describe("useMenuInteractive — async children", () => {
  test("resolveAsyncChildren loads and caches children", async () => {
    const { api, items } = setup();
    const asyncItem = items.value.find((i) => i.key === "async")!;
    api.toggleSubmenu("async");
    await flushPromises();
    expect(api.getItemChildren(asyncItem)).toEqual([{ label: "Loaded", key: "loaded" }]);
    expect(api.asyncChildrenLoading.value["async"]).toBe(false);
  });

  test("resolveAsyncChildren caches failures as empty", async () => {
    const { api } = setup({
      items: [
        {
          label: "Broken",
          key: "broken",
          children: (() => Promise.reject(new Error("network"))) as never,
        },
      ],
    });
    const item = api.findItemByKey("broken")!;
    api.ensureChildrenLoaded(item);
    await flushPromises();
    expect(api.asyncChildrenCache.value["broken"]).toEqual([]);
  });

  test("loadAsyncChildren replaces function children with the result", async () => {
    const { api, items } = setup();
    const asyncItem = items.value.find((i) => i.key === "async")!;
    await api.loadAsyncChildren(asyncItem);
    expect(Array.isArray(asyncItem.children)).toBe(true);
    expect((asyncItem.children as MenuItem[])[0]!.key).toBe("loaded");
    expect(asyncItem._loading).toBe(false);
  });
});

describe("useMenuInteractive — positioning & outside click", () => {
  test("getDropdownStyle uses stored position and offsetY", () => {
    const { api } = setup();
    api.submenuPositions.value["docs"] = { top: 40, left: 30 };
    const style = api.getDropdownStyle("docs");
    expect(style.position).toBe("fixed");
    expect(style.top).toBe("44px");
    expect(style.left).toBe("30px");
    expect(style.zIndex).toBeGreaterThan(0);
  });

  test("getDropdownStyle returns empty object without a position", () => {
    const { api } = setup();
    expect(api.getDropdownStyle("missing")).toEqual({});
  });

  test("getDropdownStyle 应用 popupOffsetX（水平菜单弹层左偏移）", () => {
    const { api } = setup({ props: { mode: "horizontal", popupOffsetX: 12 } });
    api.submenuPositions.value["docs"] = { top: 40, left: 30 };
    const style = api.getDropdownStyle("docs");
    expect(style.left).toBe("42px");
    // popupOffsetX 不该影响纵向定位
    expect(style.top).toBe("44px");
  });

  test("handleClickOutside closes the submenu for horizontal menus", () => {
    const { api } = setup({ props: { mode: "horizontal" } });
    api.toggleSubmenu("docs");
    api.handleClickOutside(new MouseEvent("click"));
    expect(api.activeSubmenu.value).toBeNull();
  });

  test("vertical non-waterfall ignores outside clicks", () => {
    const { api } = setup();
    api.toggleSubmenu("docs");
    api.handleClickOutside(new MouseEvent("click"));
    expect(api.activeSubmenu.value).toBe("docs");
  });

  test("masonry item style returns empty object without positions", () => {
    const { api } = setup({ props: { layout: "masonry" } });
    expect(api.getMasonryItemStyle(0)).toEqual({});
  });
});

describe("useMenuInteractive — helpers", () => {
  test("handleIconError flags the item and emits", () => {
    const { api, emit } = setup();
    const event = new Event("error");
    api.handleIconError(ITEMS[0]!, event);
    expect(ITEMS[0]!._iconError).toBe(true);
    expect(emit).toHaveBeenCalledWith("icon-error", ITEMS[0], event);
  });

  test("hasChildren and getItemChildren handle arrays and async", () => {
    const { api } = setup();
    expect(api.hasChildren(ITEMS[1]!)).toBe(true);
    expect(api.hasChildren(ITEMS[0]!)).toBe(false);
    expect(api.getItemChildren(ITEMS[1]!)).toEqual([{ label: "Guide", key: "guide" }]);
    const freshAsync = { label: "F", key: "f", children: async () => [{ label: "x", key: "x" }] };
    expect(api.getItemChildren(freshAsync)).toEqual([]);
  });

  test("findItemByKey searches nested children", () => {
    const { api } = setup();
    expect(api.findItemByKey("guide")?.label).toBe("Guide");
    expect(api.findItemByKey("nope")).toBeUndefined();
  });
});

describe("useMenuInteractive — 瀑布流宽度口径（方案 B'：列数受分组数钳制）", () => {
  test("弹窗宽度跟随分组数收窄（组数少于可容纳列数时不再恒为全宽）", () => {
    const { api } = setup({ props: { layout: "masonry" } });
    api.submenuPositions.value["docs"] = { top: 40, left: 30 };
    // docs 只有 1 个二级分组 → 列数钳到 1 → contentWidth(1)=166 → 钳到最小弹窗宽 200
    const style = api.getDropdownStyle("docs");
    expect(style.width).toBe("200px");
  });

  test("异步 children 解析后重算定位缓存，宽度同步收窄", async () => {
    // 独立数据：共享 ITEMS 常量会被 loadAsyncChildren 用例原地替换 children，造成串染
    const { api } = setup({
      props: { layout: "masonry" },
      items: [{ label: "Async", key: "async", children: async () => [{ label: "L", key: "l" }] }],
    });
    // 固定视口宽度，使「可容纳列数」可预期（happy-dom 默认值随环境浮动）
    const originalWidth = window.innerWidth;
    window.innerWidth = 1024;
    try {
      api.submenuPositions.value["async"] = { top: 40, left: 30 };
      // 打开前缓存未填充（组数 0）→ 不钳制 → 按可容纳列数给全宽
      const before = api.getDropdownStyle("async");
      const beforeWidth = Number.parseInt(String(before.width), 10);
      expect(beforeWidth).toBeGreaterThan(200);

      api.toggleSubmenu("async");
      await flushPromises();
      // 组数 0→1 触发宽度缓存重算 → 钳到最小弹窗宽
      const after = api.getDropdownStyle("async");
      expect(Number.parseInt(String(after.width), 10)).toBe(200);
      expect(Number.parseInt(String(after.width), 10)).toBeLessThan(beforeWidth);
    } finally {
      window.innerWidth = originalWidth;
    }
  });

  test("关闭弹层后 masonry 布局状态清空（切换子菜单不串用旧定位）", async () => {
    const { api } = setup({ props: { layout: "masonry" } });
    // 种入真实容器与两张卡，让打开→关闭的全链路可观测
    const container = document.createElement("div");
    Object.defineProperty(container, "clientWidth", { value: 400, configurable: true });
    for (const height of [100, 100]) {
      const group = document.createElement("div");
      group.className = "yd-menu__dropdown-group";
      Object.defineProperty(group, "offsetHeight", { value: height, configurable: true });
      container.appendChild(group);
    }
    document.body.appendChild(container);
    api.dropdownContainerRef.value = container;

    api.toggleSubmenu("docs");
    await flushPromises();
    await nextTick();
    expect(api.activeSubmenu.value).toBe("docs");
    expect(api.masonryContainerHeight.value).toBeGreaterThan(0);

    api.toggleSubmenu("docs"); // 再次触发 → 关闭 → reset
    await nextTick();
    expect(api.activeSubmenu.value).toBeNull();
    expect(api.masonryContainerHeight.value).toBe(0);
  });
});

// ==================== Helpers ====================

function keyEvent(key: string): KeyboardEvent {
  return new KeyboardEvent("keydown", { key, cancelable: true, bubbles: true });
}

const focusCalls: Record<string, boolean> = {};

function setMenuEl(api: ReturnType<typeof useMenuInteractive>, keys: string[]) {
  const container = document.createElement("div");
  for (const key of keys) {
    const el = document.createElement("button");
    el.dataset.menuKey = key;
    el.focus = () => {
      focusCalls[key] = true;
    };
    el.scrollIntoView = () => {};
    container.appendChild(el);
  }
  document.body.appendChild(container);
  api.menuRef.value = container;
}
