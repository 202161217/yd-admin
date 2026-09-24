/**
 * useTableSelectionHandlers 测试 — 委托 selection 上下文并发射对应事件。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";
import { useTableSelectionHandlers } from "../src/composables/use-table-selection-handlers";

function makeCtx(overrides: Record<string, unknown> = {}) {
  return {
    toggleAllSelection: vi.fn(),
    isAllChecked: ref(false),
    toggleRowSelection: vi.fn(),
    selectedKeys: ref(new Set<string | number>()),
    toggleRadio: vi.fn(),
    radioValue: ref<string | number | null>(null),
    ...overrides,
  };
}

function makeEmit() {
  return vi.fn();
}

describe("useTableSelectionHandlers", () => {
  test("handleSelectAll toggles all and emits select-all with the new state", () => {
    const ctx = makeCtx();
    const emit = makeEmit();
    const { handleSelectAll } = useTableSelectionHandlers(
      { selectionCtx: ctx } as never,
      emit as never,
    );
    ctx.isAllChecked.value = true;
    handleSelectAll();
    expect(ctx.toggleAllSelection).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith("select-all", true);
  });

  test("handleToggleRowSelection delegates and emits current keys", () => {
    const ctx = makeCtx();
    ctx.selectedKeys.value = new Set(["k1", "k2"]);
    const emit = makeEmit();
    const { handleToggleRowSelection } = useTableSelectionHandlers(
      { selectionCtx: ctx } as never,
      emit as never,
    );
    const row = { id: 1 };
    handleToggleRowSelection(row);
    expect(ctx.toggleRowSelection).toHaveBeenCalledWith(row);
    expect(emit).toHaveBeenCalledWith("selection-change", ["k1", "k2"]);
  });

  test("handleRadioChange delegates and emits the radio value", () => {
    const ctx = makeCtx();
    ctx.radioValue.value = "r1";
    const emit = makeEmit();
    const { handleRadioChange } = useTableSelectionHandlers(
      { selectionCtx: ctx } as never,
      emit as never,
    );
    const row = { id: 2 };
    handleRadioChange(row);
    expect(ctx.toggleRadio).toHaveBeenCalledWith(row);
    expect(emit).toHaveBeenCalledWith("radio-change", "r1");
  });
});
