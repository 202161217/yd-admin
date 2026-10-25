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
