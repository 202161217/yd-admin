/**
 * Targeted tests for uncovered lines in high-impact composables + plugin.
 *
 * use-table-validation  lines 105,111  — numeric min, string max
 * use-table-keyboard    lines 172-173,185-195 — Enter-during-edit, arrow keys in handleKeydown
 * use-menu              lines 151,174,191,262 — sort comparator, basePath join, recursive children, role search
 * plugin.ts             lines 148-303  — YdAdmin.install
 * use-table-virtual     line 76        — visibleRows cache hit
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";
import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";

// ── use-table-validation ──────────────────────────────────────────────
import { useTableValidation } from "../src/composables/use-table-validation";
import type { EditRules } from "../src/components/data-display/table/types";
import type { TableRow } from "../src/types";

// ── use-table-keyboard ────────────────────────────────────────────────
import { useTableKeyboard } from "../src/composables/use-table-keyboard";
import type { KeyboardConfig, Column } from "../src/components/data-display/table/types";

// ── use-menu ──────────────────────────────────────────────────────────
import { mapMenuItems, menuToRoutes, searchMenuItems } from "../src/composables/use-menu";
import type { MenuItem, UserPermissions } from "../src/components/layout/layout/layout-types";

// ── plugin ────────────────────────────────────────────────────────────
import YdAdmin from "../src/plugin";

// ── use-table-virtual ─────────────────────────────────────────────────
import { useTableVirtual } from "../src/composables/use-table-virtual";

/* ======================================================================
   use-table-validation — lines 105 (number < min) & 111 (string > max)
   ====================================================================== */
describe("use-table-validation — uncovered branches", () => {
  function setup(rules: EditRules) {
    const data = ref<TableRow[]>([{ id: 1, val: "" }]);
    const editRules = ref<EditRules | undefined>(rules);
    return useTableValidation(data, editRules);
  }

  test("line 105: numeric value below min triggers error", () => {
    const api = setup({ val: [{ min: 10, message: "too small" }] });
    const errors = api.validateCell(0, "val", 5, { id: 1, val: 5 } as TableRow);
    expect(errors).toHaveLength(1);
    expect(errors[0]!.message).toBe("too small");
  });

  test("line 111: string exceeding max length triggers error", () => {
    const api = setup({ val: [{ max: 3, message: "too long" }] });
    const errors = api.validateCell(0, "val", "abcdef", { id: 1, val: "abcdef" } as TableRow);
    expect(errors).toHaveLength(1);
    expect(errors[0]!.message).toBe("too long");
  });

  test("numeric min passes when value is in range", () => {
    const api = setup({ val: [{ min: 10, message: "too small" }] });
    const errors = api.validateCell(0, "val", 15, { id: 1, val: 15 } as TableRow);
    expect(errors).toHaveLength(0);
  });

  test("string max passes when within limit", () => {
    const api = setup({ val: [{ max: 10, message: "too long" }] });
    const errors = api.validateCell(0, "val", "abc", { id: 1, val: "abc" } as TableRow);
    expect(errors).toHaveLength(0);
  });
});

/* ======================================================================
   use-table-keyboard — lines 172-173 (Enter during edit)
                        lines 185-195 (ArrowLeft/Down/Up in handleKeydown)

   ⚠️ 0.4.10：`keyboardConfig.enabled` 改为 **opt-in**（`=== true` 才启用）。
   此前判据是 `!== false`（未配置即视为开），但那条路径从未接线 ——
   「默认开」只是纸面语义。接线后若仍默认开，会无理由吞掉所有用户的
   方向键与页面滚动。故本组用例必须显式传 `{ enabled: true }`。
   ====================================================================== */
describe("use-table-keyboard — uncovered branches", () => {
  const COLS: Column[] = [
    { title: "name", key: "name" },
    { title: "age", key: "age" },
  ];
  const DATA: TableRow[] = [
    { id: 1, name: "A", age: 10 },
    { id: 2, name: "B", age: 20 },
  ];
  /** 0.4.10 起键盘导航是 opt-in —— 本组用例统一显式开启 */
  const ENABLED: KeyboardConfig = { enabled: true };

  function setup(
    opts: {
      config?: KeyboardConfig;
      onCellEdit?: () => void;
      onCellCancel?: () => void;
    } = {},
  ) {
    const keyboardConfig = ref<KeyboardConfig | undefined>(opts.config);
    return useTableKeyboard(
      keyboardConfig,
      () => COLS,
      () => DATA,
      { onCellEdit: opts.onCellEdit, onCellCancel: opts.onCellCancel },
    );
  }

  function evt(key: string) {
    return new KeyboardEvent("keydown", { key, cancelable: true, bubbles: true });
  }

  test("Enter during editing completes edit and prevents default", () => {
    const api = setup({ config: ENABLED });
    api.focusCell(0, "name");
    api.startEdit();
    expect(api.editingCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
    const e = evt("Enter");
    api.handleKeydown(e);
    expect(e.defaultPrevented).toBe(true);
    expect(api.editingCell.value).toBeNull();
  });

  test("ArrowLeft in handleKeydown moves focus left", () => {
    const api = setup({ config: ENABLED });
    api.focusCell(0, "age");
    const e = evt("ArrowLeft");
    api.handleKeydown(e);
    expect(e.defaultPrevented).toBe(true);
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
  });

  test("ArrowDown in handleKeydown moves focus down", () => {
    const api = setup({ config: ENABLED });
    api.focusCell(0, "name");
    const e = evt("ArrowDown");
    api.handleKeydown(e);
    expect(e.defaultPrevented).toBe(true);
    expect(api.focusedCell.value).toEqual({ rowIndex: 1, columnKey: "name" });
  });

  test("ArrowUp in handleKeydown moves focus up", () => {
    const api = setup({ config: ENABLED });
    api.focusCell(1, "name");
    const e = evt("ArrowUp");
    api.handleKeydown(e);
    expect(e.defaultPrevented).toBe(true);
    expect(api.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
  });

  // 负例正对照：未开启时**任何键都不拦**（否则接线后会吞掉页面滚动）
  test("未开启键盘导航时方向键不被拦截（opt-in 负例）", () => {
    const api = setup(); // 无 config
    api.focusCell(0, "age");
    const e = evt("ArrowLeft");
    api.handleKeydown(e);
    expect(e.defaultPrevented).toBe(false);
  });
});

/* ======================================================================
   use-menu — lines 151 (sort comparator), 174 (basePath join),
              191 (recursive children), 262 (role search filter)
   ====================================================================== */
describe("use-menu — uncovered branches", () => {
  test("mapMenuItems sorts by order field (line 151)", () => {
    const raw = [
      { id: "c", name: "C", order: 30 },
      { id: "a", name: "A", order: 10 },
      { id: "b", name: "B" },
    ];
    const result = mapMenuItems(raw);
    expect(result.map((i) => i.key)).toEqual(["b", "a", "c"]);
  });

  test("menuToRoutes joins basePath with child path (line 174)", () => {
    const items: MenuItem[] = [
      {
        key: "settings",
        label: "Settings",
        path: "settings",
        children: [{ key: "profile", label: "Profile", path: "profile" }],
      },
    ];
    const routes = menuToRoutes(items, "/admin");
    expect(routes[0]!.path).toBe("/admin/settings");
    expect((routes[0]!.children as Record<string, unknown>[])[0]!.path).toBe(
      "/admin/settings/profile",
    );
  });

  test("menuToRoutes generates nested children routes (line 191)", () => {
    const items: MenuItem[] = [
      {
        key: "level1",
        label: "Level 1",
        path: "/l1",
        children: [
          {
            key: "level2",
            label: "Level 2",
            path: "l2",
            children: [{ key: "level3", label: "Level 3", path: "l3" }],
          },
        ],
      },
    ];
    const routes = menuToRoutes(items, "");
    const l2 = (routes[0]!.children as Record<string, unknown>[])[0]!;
    expect(l2.path).toBe("/l1/l2");
    const l3 = (l2.children as Record<string, unknown>[])[0]!;
    expect(l3.path).toBe("/l1/l2/l3");
  });

  test("searchMenuItems filters by roles (line 262)", () => {
    const items: MenuItem[] = [
      { key: "admin-only", label: "Admin Panel", roles: ["admin"] },
      { key: "user-only", label: "User Panel", roles: ["user"] },
      { key: "open", label: "Open Panel" },
    ];
    const perms: UserPermissions = { permissions: [], roles: ["user"] };
    const result = searchMenuItems(items, "Panel", perms);
    expect(result.map((i) => i.key)).toEqual(["user-only", "open"]);
  });
});

/* ======================================================================
   plugin.ts — lines 148-303 (YdAdmin.install)
   ====================================================================== */
describe("YdAdmin plugin install", () => {
  function createMockApp() {
    const registered: Record<string, unknown> = {};
    const provided: Record<string, unknown> = {};
    const gp: Record<string, unknown> = {};
    return {
      component: vi.fn((name: string, comp: unknown) => {
        registered[name] = comp;
      }),
      provide: vi.fn((key: unknown, value: unknown) => {
        provided[String(key)] = value;
      }),
      use: vi.fn(),
      config: { globalProperties: gp },
      _registered: registered,
      _provided: provided,
      _gp: gp,
    };
  }

  test("registers all components by name", () => {
    const app = createMockApp();
    YdAdmin.install(app as never);
    const names = Object.keys(app._registered);
    expect(names.length).toBeGreaterThan(50);
    expect(names).toContain("YdButton");
    expect(names).toContain("YdTable");
    expect(names).toContain("YdModal");
    expect(names).toContain("YdMenu");
  });

  test("provides global config with default values", () => {
    const app = createMockApp();
    YdAdmin.install(app as never);
    expect(app.provide).toHaveBeenCalled();
    const config = Object.values(app._provided)[0] as {
      size: { value: string };
      locale: { value: string };
    };
    expect(config.size.value).toBe("medium");
    expect(config.locale.value).toBe("zh-CN");
  });

  test("respects custom size and locale options", () => {
    const app = createMockApp();
    YdAdmin.install(app as never, { size: "small", locale: "en-US" });
    const config = Object.values(app._provided)[0] as {
      size: { value: string };
      locale: { value: string };
    };
    expect(config.size.value).toBe("small");
    expect(config.locale.value).toBe("en-US");
  });

  test("mounts imperative APIs to globalProperties", () => {
    const app = createMockApp();
    YdAdmin.install(app as never);
    expect(app._gp.$message).toBeDefined();
    expect(app._gp.$notice).toBeDefined();
    expect(app._gp.$notification).toBeDefined();
    expect(app._gp.$modal).toBeDefined();
    expect(app._gp.$loadingBar).toBeDefined();
    expect(typeof app._gp.$ydLocale).toBe("function");
  });
});

/* ======================================================================
   use-table-virtual — line 76 (visibleRows cache hit)
   ====================================================================== */
describe("use-table-virtual — cache hit (line 76)", () => {
  const ROWS = Array.from({ length: 50 }, (_, i) => ({ key: `r${i}` }));

  test("returns cachedResult when startIndex/count/data unchanged", () => {
    const emit = vi.fn();

    const slot: Record<string, unknown> = {};
    const Comp = defineComponent({
      setup() {
        const api = useTableVirtual(
          () => true,
          () => 40,
          () => 3,
          () => ROWS,
          () => false,
          () => false,
          emit as never,
        );
        slot.api = api;
        return () => h("div");
      },
    });
    const wrapper = mount(Comp);
    const el = wrapper.element as HTMLElement;
    Object.defineProperty(el, "clientHeight", { value: 400, configurable: true });
    const a = slot.api as ReturnType<typeof useTableVirtual>;
    a.scrollContainer.value = el;

    // First access — getter runs, populates internal cache
    const first = a.visibleRows.value;
    expect(first.length).toBe(16);

    // Force startIndex to change then return to the same value.
    // scrollTop=300 → startIndex=floor(300/40)-3=4, then back to 0→startIndex=0
    // The synchronous pair dirties startIndex twice; the final value (0) matches
    // the cached startIndex, so when visibleRows re-evaluates it finds
    // start=0,count=16,data=same → cache hit on line 76.
    a.scrollTop.value = 300;
    a.scrollTop.value = 0;

    const second = a.visibleRows.value;
    expect(second).toBe(first);

    wrapper.unmount();
  });
});
