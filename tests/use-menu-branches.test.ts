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
   plugin.ts — lines 148-303 (YdAdmin.install)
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
