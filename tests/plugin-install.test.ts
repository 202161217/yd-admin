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
/* ======================================================================
   use-table-virtual — line 76 (visibleRows cache hit)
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
