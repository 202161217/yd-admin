/**
 * useTableSelectionHandlers — YdTable 选择事件处理器
 *
 * 把 `useTableSelection` 的方法包成模板友好的事件处理器名。
 *
 * ⚠️ **本 composable 只做委托，不发射任何事件。** 事件由 `useTableSelection` 唯一负责。
 *
 * 历史实现里这里又 `emit` 了一遍（`selection-change` / `radio-change` / `select-all`），
 * 而 composable 内部已经各发过一次 → **一次交互收到 2 条重复事件**。更糟的是：
 * 被 `disabled` / `beforeCheck` 拦下的点击，composable 会提前 `return`（不发事件），
 * 这里却**无条件照发** → 消费者收到一条「其实什么都没变」的 `selection-change`。
 *
 * 同族的 `useTableFilterHandlers` 本来就是纯委托，这里对齐它 ——
 * 判据：**发射点必须唯一，且必须在「真的知道状态变了没有」的那一层**。
 */

// ============================================================
// Types
// ============================================================

interface UseTableSelectionHandlersOptions {
  /** Selection context from useTableSelection */
  selectionCtx: {
    toggleAllSelection: () => void;
    toggleRowSelection: (row: Record<string, unknown>) => void;
    toggleRadio: (row: Record<string, unknown>) => void;
  };
}

interface UseTableSelectionHandlersReturn {
  /** Handle select-all checkbox */
  handleSelectAll: () => void;
  /** Handle individual row selection toggle */
  handleToggleRowSelection: (row: Record<string, unknown>) => void;
  /** Handle radio button change */
  handleRadioChange: (row: Record<string, unknown>) => void;
}

// ============================================================
// Composable
// ============================================================

export function useTableSelectionHandlers(
  options: UseTableSelectionHandlersOptions,
): UseTableSelectionHandlersReturn {
  function handleSelectAll() {
    options.selectionCtx.toggleAllSelection();
  }

  function handleToggleRowSelection(row: Record<string, unknown>) {
    options.selectionCtx.toggleRowSelection(row);
  }

  function handleRadioChange(row: Record<string, unknown>) {
    options.selectionCtx.toggleRadio(row);
  }

  return {
    handleSelectAll,
    handleToggleRowSelection,
    handleRadioChange,
  };
}
