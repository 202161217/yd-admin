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
