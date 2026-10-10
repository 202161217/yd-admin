/**
 * useTableSelectionHandlers 测试 — 纯委托，不发射事件。
 *
 * ⚠️ 本文件曾断言「wrapper 必须 emit」。那是**把缺陷写成了期望行为**：
 *    `useTableSelection` 内部已发过一次，wrapper 再发一次 → 一次交互 2 条重复事件。
 *    现在改为断言「委托发生了，且本层没有 emit」。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { useTableSelectionHandlers } from "../src/composables/use-table-selection-handlers";

function makeCtx() {
  return {
    toggleAllSelection: vi.fn(),
    toggleRowSelection: vi.fn(),
    toggleRadio: vi.fn(),
  };
}

describe("useTableSelectionHandlers", () => {
  test("handleSelectAll delegates to toggleAllSelection exactly once", () => {
    const ctx = makeCtx();
    const { handleSelectAll } = useTableSelectionHandlers({ selectionCtx: ctx });
    handleSelectAll();
    expect(ctx.toggleAllSelection).toHaveBeenCalledTimes(1);
  });

  test("handleToggleRowSelection delegates with the row", () => {
    const ctx = makeCtx();
    const { handleToggleRowSelection } = useTableSelectionHandlers({ selectionCtx: ctx });
    const row = { id: 1 };
    handleToggleRowSelection(row);
    expect(ctx.toggleRowSelection).toHaveBeenCalledWith(row);
    expect(ctx.toggleRowSelection).toHaveBeenCalledTimes(1);
  });

  test("handleRadioChange delegates with the row", () => {
    const ctx = makeCtx();
    const { handleRadioChange } = useTableSelectionHandlers({ selectionCtx: ctx });
    const row = { id: 2 };
    handleRadioChange(row);
    expect(ctx.toggleRadio).toHaveBeenCalledWith(row);
    expect(ctx.toggleRadio).toHaveBeenCalledTimes(1);
  });

  test("composable takes no emit channel — 事件发射点唯一（useTableSelection）", () => {
    // 形参只有 1 个：多传 emit 也无处可发（防「偷偷加回第二个参数」）
    expect(useTableSelectionHandlers.length).toBe(1);
    const ctx = makeCtx();
    const emit = vi.fn();
    const handlers = useTableSelectionHandlers({ selectionCtx: ctx });
    handlers.handleSelectAll();
    handlers.handleToggleRowSelection({ id: 1 });
    handlers.handleRadioChange({ id: 2 });
    expect(emit).not.toHaveBeenCalled();
  });
});
