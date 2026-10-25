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
   use-menu — lines 151 (sort comparator), 174 (basePath join),
              191 (recursive children), 262 (role search filter)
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
