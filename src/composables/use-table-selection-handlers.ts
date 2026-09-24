/**
 * useTableSelectionHandlers — Selection event handler wrappers for YdTable
 *
 * Wraps useTableSelection's methods into template-friendly event handlers
 * that also emit the appropriate events.
 */

// ============================================================
// Types
// ============================================================

interface UseTableSelectionHandlersOptions {
  /** Selection context from useTableSelection */
  selectionCtx: {
    toggleAllSelection: () => void;
    isAllChecked: { value: boolean };
    toggleRowSelection: (row: Record<string, unknown>) => void;
    selectedKeys: { value: Set<string | number> };
    toggleRadio: (row: Record<string, unknown>) => void;
    radioValue: { value: string | number | null };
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
  emit: {
    (e: "select-all", checked: boolean): void;
    (e: "selection-change", keys: (string | number)[]): void;
    (e: "radio-change", key: string | number | null): void;
  },
): UseTableSelectionHandlersReturn {
  function handleSelectAll() {
    options.selectionCtx.toggleAllSelection();
    emit("select-all", options.selectionCtx.isAllChecked.value);
  }

  function handleToggleRowSelection(row: Record<string, unknown>) {
    options.selectionCtx.toggleRowSelection(row);
    emit("selection-change", Array.from(options.selectionCtx.selectedKeys.value));
  }

  function handleRadioChange(row: Record<string, unknown>) {
    options.selectionCtx.toggleRadio(row);
    emit("radio-change", options.selectionCtx.radioValue.value);
  }

  return {
    handleSelectAll,
    handleToggleRowSelection,
    handleRadioChange,
  };
}
