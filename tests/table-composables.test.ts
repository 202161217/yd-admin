import { describe, test, expect, vi } from "vite-plus/test";
import { useTableSort } from "../src/composables/use-table-sort";
import { useTableSelection } from "../src/composables/use-table-selection";
import { useTableFilter } from "../src/composables/use-table-filter";
import { useTableExpand } from "../src/composables/use-table-expand";
import { useTableKeyboard } from "../src/composables/use-table-keyboard";

// ── useTableSort ──────────────────────────────────────────────────────────

describe("useTableSort", () => {
  const dataSource = [
    { id: 1, name: "Charlie", age: 30 },
    { id: 2, name: "Alice", age: 25 },
    { id: 3, name: "Bob", age: 35 },
  ];

  function setup(sortFn?: (a: any, b: any, key: string) => number) {
    const emit = vi.fn();
    const columns = sortFn ? [{ key: "name", title: "Name", sortMethod: sortFn }] : [];
    const { sortedData, handleSort, sortBy, clearSort, isColumnSorted, getSortOrder, sortStates } =
      useTableSort(
        () => dataSource,
        () => false,
        emit as any,
        () => columns as any,
      );
    return {
      sortedData,
      handleSort,
      sortBy,
      clearSort,
      isColumnSorted,
      getSortOrder,
      sortStates,
      emit,
    };
  }

  test("returns unsorted data initially", () => {
    const { sortedData } = setup();
    expect(sortedData.value.map((r) => r.name)).toEqual(["Charlie", "Alice", "Bob"]);
  });

  test("handleSort sorts ascending on first click", () => {
    const { sortedData, handleSort } = setup();
    handleSort("name");
    expect(sortedData.value.map((r) => r.name)).toEqual(["Alice", "Bob", "Charlie"]);
  });

  test("handleSort sorts descending on second click", () => {
    const { sortedData, handleSort } = setup();
    handleSort("name");
    handleSort("name");
    expect(sortedData.value.map((r) => r.name)).toEqual(["Charlie", "Bob", "Alice"]);
  });

  test("handleSort clears sort on third click", () => {
    const { sortedData, handleSort } = setup();
    handleSort("name");
    handleSort("name");
    handleSort("name");
    expect(sortedData.value.map((r) => r.name)).toEqual(["Charlie", "Alice", "Bob"]);
  });

  test("sortBy sets explicit sort order", () => {
    const { sortedData, sortBy } = setup();
    sortBy("name", "desc");
    expect(sortedData.value.map((r) => r.name)).toEqual(["Charlie", "Bob", "Alice"]);
  });

  test("clearSort resets to original order", () => {
    const { sortedData, sortBy, clearSort } = setup();
    sortBy("name", "asc");
    expect(sortedData.value.map((r) => r.name)).toEqual(["Alice", "Bob", "Charlie"]);
    clearSort();
    expect(sortedData.value.map((r) => r.name)).toEqual(["Charlie", "Alice", "Bob"]);
  });

  test("isColumnSorted returns correct state", () => {
    const { isColumnSorted, sortBy } = setup();
    expect(isColumnSorted("name")).toBe(false);
    sortBy("name", "asc");
    expect(isColumnSorted("name")).toBe(true);
  });

  test("getSortOrder returns correct order", () => {
    const { getSortOrder, sortBy } = setup();
    expect(getSortOrder("name")).toBeNull();
    sortBy("name", "asc");
    expect(getSortOrder("name")).toBe("asc");
    sortBy("name", "desc");
    expect(getSortOrder("name")).toBe("desc");
  });

  test("multi-sort with shift key", () => {
    const { sortedData, handleSort } = setup();
    // First sort by name asc
    handleSort("name");
    // Then add age sort with shift
    handleSort("age", { shiftKey: true } as MouseEvent);
    expect(sortedData.value).toHaveLength(3);
  });

  test("sorts numbers correctly", () => {
    const { sortedData, sortBy } = setup();
    sortBy("age", "asc");
    expect(sortedData.value.map((r) => r.age)).toEqual([25, 30, 35]);
  });

  test("uses custom sortMethod when provided", () => {
    const customSort = (a: any, b: any) => b.name.localeCompare(a.name);
    const { sortedData, handleSort } = setup(customSort);
    handleSort("name");
    expect(sortedData.value.map((r) => r.name)).toEqual(["Charlie", "Bob", "Alice"]);
  });

  test("remote mode returns unsorted data", () => {
    const emit = vi.fn();
    const { sortedData, handleSort } = useTableSort(
      () => dataSource,
      () => true, // isRemote = true
      emit as any,
    );
    handleSort("name");
    // Remote mode: data not sorted locally
    expect(sortedData.value.map((r) => r.name)).toEqual(["Charlie", "Alice", "Bob"]);
  });

  test("emits sort and sort-change events", () => {
    const { handleSort, emit } = setup();
    handleSort("name");
    expect(emit).toHaveBeenCalledWith("sort", "name", "asc");
    expect(emit).toHaveBeenCalledWith("sort-change", expect.any(Array));
  });
});

// ── useTableSelection ─────────────────────────────────────────────────────

describe("useTableSelection", () => {
  const data = [
    { id: 1, name: "Alice" },
    { id: 2, name: "Bob" },
    { id: 3, name: "Charlie" },
  ];

  function setup(opts?: { disabled?: (row: any) => boolean }) {
    const emit = vi.fn();
    const {
      selectedKeys,
      isAllChecked,
      isIndeterminate,
      toggleRowSelection,
      toggleAllSelection,
      clearSelection,
      setSelection,
      getSelectedRows,
      isRowSelected,
      radioValue,
      toggleRadio,
      clearRadio,
      isRowRadioSelected,
    } = useTableSelection(
      {
        getData: () => data,
        rowKey: "id",
        checkboxConfig: opts?.disabled ? { disabled: opts.disabled } : undefined,
      },
      emit as any,
    );
    return {
      selectedKeys,
      isAllChecked,
      isIndeterminate,
      toggleRowSelection,
      toggleAllSelection,
      clearSelection,
      setSelection,
      getSelectedRows,
      isRowSelected,
      radioValue,
      toggleRadio,
      clearRadio,
      isRowRadioSelected,
      emit,
    };
  }

  test("no rows selected initially", () => {
    const { selectedKeys, isAllChecked, isIndeterminate } = setup();
    expect(selectedKeys.value.size).toBe(0);
    expect(isAllChecked.value).toBe(false);
    expect(isIndeterminate.value).toBe(false);
  });

  test("toggleRowSelection selects a row", () => {
    const { toggleRowSelection, isRowSelected, selectedKeys } = setup();
    toggleRowSelection(data[0]);
    expect(selectedKeys.value.size).toBe(1);
    expect(isRowSelected(data[0])).toBe(true);
  });

  test("toggleRowSelection deselects a row", () => {
    const { toggleRowSelection, selectedKeys } = setup();
    toggleRowSelection(data[0]);
    toggleRowSelection(data[0]);
    expect(selectedKeys.value.size).toBe(0);
  });

  test("toggleAllSelection selects all rows", () => {
    const { toggleAllSelection, isAllChecked } = setup();
    toggleAllSelection();
    expect(isAllChecked.value).toBe(true);
  });

  test("toggleAllSelection deselects all when all selected", () => {
    const { toggleAllSelection, isAllChecked, selectedKeys } = setup();
    toggleAllSelection();
    toggleAllSelection();
    expect(isAllChecked.value).toBe(false);
    expect(selectedKeys.value.size).toBe(0);
  });

  test("isIndeterminate when some selected", () => {
    const { toggleRowSelection, isIndeterminate } = setup();
    toggleRowSelection(data[0]);
    expect(isIndeterminate.value).toBe(true);
  });

  test("clearSelection clears all", () => {
    const { toggleRowSelection, clearSelection, selectedKeys } = setup();
    toggleRowSelection(data[0]);
    toggleRowSelection(data[1]);
    clearSelection();
    expect(selectedKeys.value.size).toBe(0);
  });

  test("setSelection sets specific keys", () => {
    const { setSelection, isRowSelected } = setup();
    setSelection([1, 3]);
    expect(isRowSelected(data[0])).toBe(true);
    expect(isRowSelected(data[1])).toBe(false);
    expect(isRowSelected(data[2])).toBe(true);
  });

  test("getSelectedRows returns correct rows", () => {
    const { toggleRowSelection, getSelectedRows } = setup();
    toggleRowSelection(data[0]);
    toggleRowSelection(data[2]);
    const rows = getSelectedRows();
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r.id)).toEqual([1, 3]);
  });

  test("skips disabled rows", () => {
    const { toggleRowSelection, isRowSelected } = setup({
      disabled: (row: any) => row.id === 2,
    });
    toggleRowSelection(data[1]);
    expect(isRowSelected(data[1])).toBe(false);
    toggleRowSelection(data[0]);
    expect(isRowSelected(data[0])).toBe(true);
  });

  test("emits selection-change event", () => {
    const { toggleRowSelection, emit } = setup();
    toggleRowSelection(data[0]);
    expect(emit).toHaveBeenCalledWith("selection-change", [1]);
  });

  // Radio tests
  test("toggleRadio selects a row", () => {
    const { toggleRadio, isRowRadioSelected, radioValue } = setup();
    toggleRadio(data[0]);
    expect(radioValue.value).toBe(1);
    expect(isRowRadioSelected(data[0])).toBe(true);
  });

  test("toggleRadio replaces selection", () => {
    const { toggleRadio, isRowRadioSelected } = setup();
    toggleRadio(data[0]);
    toggleRadio(data[1]);
    expect(isRowRadioSelected(data[0])).toBe(false);
    expect(isRowRadioSelected(data[1])).toBe(true);
  });

  test("clearRadio clears radio selection", () => {
    const { toggleRadio, clearRadio, radioValue } = setup();
    toggleRadio(data[0]);
    clearRadio();
    expect(radioValue.value).toBeNull();
  });

  test("emits radio-change event", () => {
    const { toggleRadio, emit } = setup();
    toggleRadio(data[0]);
    expect(emit).toHaveBeenCalledWith("radio-change", 1);
  });

  // ── 行 key 解析（默认 __key 缺失时不串键）─────────────────────────────────

  test("rows without the rowKey field do not share one selection key", () => {
    const emit = vi.fn();
    const noKeyData = [{ name: "A" }, { name: "B" }, { name: "C" }];
    const { toggleRowSelection, isRowSelected, selectedKeys } = useTableSelection(
      {
        getData: () => noKeyData,
        rowKey: "__key",
        getRowKey: (row) => `__row_${noKeyData.indexOf(row)}`,
      },
      emit as any,
    );
    toggleRowSelection(noKeyData[0]!);
    expect(selectedKeys.value.size).toBe(1);
    expect(isRowSelected(noKeyData[0]!)).toBe(true);
    expect(isRowSelected(noKeyData[1]!)).toBe(false);
    expect(isRowSelected(noKeyData[2]!)).toBe(false);
  });

  test("radio does not cross-select when keys fall back to index", () => {
    const emit = vi.fn();
    const noKeyData = [{ name: "A" }, { name: "B" }];
    const { toggleRadio, isRowRadioSelected } = useTableSelection(
      {
        getData: () => noKeyData,
        rowKey: "__key",
        getRowKey: (row) => `__row_${noKeyData.indexOf(row)}`,
      },
      emit as any,
    );
    toggleRadio(noKeyData[0]!);
    expect(isRowRadioSelected(noKeyData[0]!)).toBe(true);
    expect(isRowRadioSelected(noKeyData[1]!)).toBe(false);
  });
});

// ── useTableFilter ────────────────────────────────────────────────────────

describe("useTableFilter", () => {
  const data = [
    { id: 1, name: "Alice", age: 25, dept: "Engineering" },
    { id: 2, name: "Bob", age: 30, dept: "Marketing" },
    { id: 3, name: "Charlie", age: 25, dept: "Engineering" },
  ];

  const columns = [
    { key: "name", filterable: true, filterType: "text" as const },
    { key: "age", filterable: true, filterType: "number" as const },
    { key: "dept", filterable: true, filterType: "select" as const },
  ];

  function setup() {
    const emit = vi.fn();
    const currentPage = { value: 1 };
    const {
      filterStates,
      toggleFilterDropdown,
      isColumnFiltered,
      getUniqueValues,
      applyFilter,
      clearFilter,
      clearAllFilters,
      toggleSelectValue,
      selectAllValues,
      clearSelectValues,
      activeFilterCount,
    } = useTableFilter(
      {
        columns: { value: columns } as any,
        dataSource: { value: data } as any,
        remote: { value: false } as any,
        getCurrentPage: () => currentPage as any,
        e: (c: string) => c,
      },
      emit as any,
    );
    return {
      filterStates,
      toggleFilterDropdown,
      isColumnFiltered,
      getUniqueValues,
      applyFilter,
      clearFilter,
      clearAllFilters,
      toggleSelectValue,
      selectAllValues,
      clearSelectValues,
      activeFilterCount,
      emit,
      currentPage,
    };
  }

  test("no filters initially", () => {
    const { filterStates, activeFilterCount } = setup();
    expect(Object.keys(filterStates.value)).toHaveLength(0);
    expect(activeFilterCount.value).toBe(0);
  });

  test("isColumnFiltered returns false when no filter", () => {
    const { isColumnFiltered } = setup();
    expect(isColumnFiltered("name")).toBe(false);
  });

  test("applyFilter sets filter state", () => {
    const { applyFilter, isColumnFiltered, filterStates } = setup();
    applyFilter("name", { type: "text", value: "Ali" });
    expect(isColumnFiltered("name")).toBe(true);
    expect(filterStates.value.name.value).toBe("Ali");
  });

  test("clearFilter removes specific filter", () => {
    const { applyFilter, clearFilter, isColumnFiltered } = setup();
    applyFilter("name", { type: "text", value: "Ali" });
    applyFilter("age", { type: "number", min: 20 });
    clearFilter("name");
    expect(isColumnFiltered("name")).toBe(false);
    expect(isColumnFiltered("age")).toBe(true);
  });

  test("clearAllFilters removes all", () => {
    const { applyFilter, clearAllFilters, activeFilterCount } = setup();
    applyFilter("name", { type: "text", value: "Ali" });
    applyFilter("age", { type: "number", min: 20 });
    clearAllFilters();
    expect(activeFilterCount.value).toBe(0);
  });

  test("getUniqueValues returns unique column values", () => {
    const { getUniqueValues } = setup();
    const values = getUniqueValues("dept");
    expect(values).toEqual(["Engineering", "Marketing"]);
  });

  test("toggleSelectValue toggles filter value", () => {
    const { toggleSelectValue, filterStates } = setup();
    toggleSelectValue("dept", "Engineering");
    expect(filterStates.value.dept.selectedValues).toContain("Engineering");
    toggleSelectValue("dept", "Engineering");
    expect(filterStates.value.dept.selectedValues).not.toContain("Engineering");
  });

  test("selectAllValues selects all unique values", () => {
    const { selectAllValues, filterStates } = setup();
    selectAllValues("dept");
    expect(filterStates.value.dept.selectedValues).toHaveLength(2);
  });

  test("clearSelectValues clears select filter", () => {
    const { toggleSelectValue, clearSelectValues, filterStates } = setup();
    toggleSelectValue("dept", "Engineering");
    clearSelectValues("dept");
    expect(filterStates.value.dept.selectedValues).toHaveLength(0);
  });

  test("activeFilterCount tracks filter count", () => {
    const { applyFilter, activeFilterCount } = setup();
    applyFilter("name", { type: "text", value: "A" });
    expect(activeFilterCount.value).toBe(1);
    applyFilter("age", { type: "number", min: 20 });
    expect(activeFilterCount.value).toBe(2);
  });

  test("resets page to 1 on filter apply (non-remote)", () => {
    const { applyFilter, currentPage } = setup();
    currentPage.value = 5;
    applyFilter("name", { type: "text", value: "A" });
    expect(currentPage.value).toBe(1);
  });

  test("emits filter-change event", () => {
    const { applyFilter, emit } = setup();
    applyFilter("name", { type: "text", value: "A" });
    expect(emit).toHaveBeenCalledWith("filter-change", expect.any(Object));
  });
});

// ── useTableExpand ────────────────────────────────────────────────────────

describe("useTableExpand", () => {
  const data = [
    { id: 1, name: "Alice" },
    { id: 2, name: "Bob" },
    { id: 3, name: "Charlie" },
  ];

  function setup(expandable = true) {
    const emit = vi.fn();
    const { expandedRows, isAllExpanded, toggleExpand, toggleExpandAll } = useTableExpand(
      {
        getDisplayData: () => data,
        getRowKey: (row: any) => row.id,
        expandable,
      },
      emit as any,
    );
    return { expandedRows, isAllExpanded, toggleExpand, toggleExpandAll, emit };
  }

  test("no rows expanded initially", () => {
    const { expandedRows, isAllExpanded } = setup();
    expect(expandedRows.value.size).toBe(0);
    expect(isAllExpanded.value).toBe(false);
  });

  test("toggleExpand expands a row", () => {
    const { expandedRows, toggleExpand } = setup();
    toggleExpand(0);
    expect(expandedRows.value.has(1)).toBe(true);
  });

  test("toggleExpand collapses a row", () => {
    const { expandedRows, toggleExpand } = setup();
    toggleExpand(0);
    toggleExpand(0);
    expect(expandedRows.value.has(1)).toBe(false);
  });

  test("isAllExpanded true when all expanded", () => {
    const { isAllExpanded, toggleExpand } = setup();
    toggleExpand(0);
    toggleExpand(1);
    toggleExpand(2);
    expect(isAllExpanded.value).toBe(true);
  });

  test("toggleExpandAll expands all", () => {
    const { isAllExpanded, toggleExpandAll } = setup();
    toggleExpandAll();
    expect(isAllExpanded.value).toBe(true);
  });

  test("toggleExpandAll collapses all when all expanded", () => {
    const { isAllExpanded, expandedRows, toggleExpandAll } = setup();
    toggleExpandAll();
    toggleExpandAll();
    expect(isAllExpanded.value).toBe(false);
    expect(expandedRows.value.size).toBe(0);
  });

  test("emits expand event", () => {
    const { toggleExpand, emit } = setup();
    toggleExpand(0);
    expect(emit).toHaveBeenCalledWith("expand", data[0], 0);
  });

  test("isAllExpanded returns false when not expandable", () => {
    const { isAllExpanded } = setup(false);
    expect(isAllExpanded.value).toBe(false);
  });

  test("isAllExpanded returns false with empty data", () => {
    const emit = vi.fn();
    const { isAllExpanded } = useTableExpand(
      {
        getDisplayData: () => [],
        getRowKey: (row: any) => row.id,
        expandable: true,
      },
      emit as any,
    );
    expect(isAllExpanded.value).toBe(false);
  });
});

// ── useTableKeyboard ──────────────────────────────────────────────────────

describe("useTableKeyboard", () => {
  const columns = [
    { key: "name", title: "Name" },
    { key: "age", title: "Age" },
    { key: "dept", title: "Dept" },
  ];

  const data = [
    { id: 1, name: "Alice", age: 25, dept: "Eng" },
    { id: 2, name: "Bob", age: 30, dept: "Mkt" },
  ];

  function setup(config?: { enabled?: boolean; loop?: boolean; enterAction?: "edit" | "next" }) {
    const keyboardConfig = {
      value: {
        enabled: config?.enabled ?? true,
        loop: config?.loop,
        enterAction: config?.enterAction,
      },
    };
    const {
      focusedCell,
      editingCell,
      focusCell,
      startEdit,
      cancelEdit,
      completeEdit,
      handleKeydown,
      clearFocus,
      moveFocusRight,
      moveFocusLeft,
      moveFocusDown,
      moveFocusUp,
    } = useTableKeyboard(
      keyboardConfig as any,
      () => columns as any,
      () => data as any,
    );
    return {
      focusedCell,
      editingCell,
      focusCell,
      startEdit,
      cancelEdit,
      completeEdit,
      handleKeydown,
      clearFocus,
      moveFocusRight,
      moveFocusLeft,
      moveFocusDown,
      moveFocusUp,
    };
  }

  test("focusedCell is null initially", () => {
    const { focusedCell } = setup();
    expect(focusedCell.value).toBeNull();
  });

  test("focusCell sets focused cell", () => {
    const { focusCell, focusedCell } = setup();
    focusCell(0, "name");
    expect(focusedCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
  });

  test("focusCell respects bounds", () => {
    const { focusCell, focusedCell } = setup();
    focusCell(-1, "name");
    expect(focusedCell.value).toBeNull();
    focusCell(99, "name");
    expect(focusedCell.value).toBeNull();
  });

  test("moveFocusRight moves to next column", () => {
    const { focusCell, moveFocusRight, focusedCell } = setup();
    focusCell(0, "name");
    moveFocusRight();
    expect(focusedCell.value?.columnKey).toBe("age");
  });

  test("moveFocusLeft moves to prev column", () => {
    const { focusCell, moveFocusLeft, focusedCell } = setup();
    focusCell(0, "age");
    moveFocusLeft();
    expect(focusedCell.value?.columnKey).toBe("name");
  });

  test("moveFocusDown moves to next row", () => {
    const { focusCell, moveFocusDown, focusedCell } = setup();
    focusCell(0, "name");
    moveFocusDown();
    expect(focusedCell.value?.rowIndex).toBe(1);
  });

  test("moveFocusUp moves to prev row", () => {
    const { focusCell, moveFocusUp, focusedCell } = setup();
    focusCell(1, "name");
    moveFocusUp();
    expect(focusedCell.value?.rowIndex).toBe(0);
  });

  test("loop wraps right to next row", () => {
    const { focusCell, moveFocusRight, focusedCell } = setup({ loop: true });
    focusCell(0, "dept"); // last column
    moveFocusRight();
    expect(focusedCell.value).toEqual({ rowIndex: 1, columnKey: "name" });
  });

  test("loop wraps left to prev row", () => {
    const { focusCell, moveFocusLeft, focusedCell } = setup({ loop: true });
    focusCell(1, "name"); // first column
    moveFocusLeft();
    expect(focusedCell.value).toEqual({ rowIndex: 0, columnKey: "dept" });
  });

  test("loop wraps down to first row", () => {
    const { focusCell, moveFocusDown, focusedCell } = setup({ loop: true });
    focusCell(1, "name"); // last row
    moveFocusDown();
    expect(focusedCell.value?.rowIndex).toBe(0);
  });

  test("loop wraps up to last row", () => {
    const { focusCell, moveFocusUp, focusedCell } = setup({ loop: true });
    focusCell(0, "name"); // first row
    moveFocusUp();
    expect(focusedCell.value?.rowIndex).toBe(1);
  });

  test("no loop stops at edges", () => {
    const { focusCell, moveFocusRight, focusedCell } = setup({ loop: false });
    focusCell(0, "dept"); // last column
    moveFocusRight();
    expect(focusedCell.value?.columnKey).toBe("dept"); // unchanged
  });

  test("startEdit enters editing mode", () => {
    const { focusCell, startEdit, editingCell } = setup();
    focusCell(0, "name");
    startEdit();
    expect(editingCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
  });

  test("startEdit does nothing when no focused cell", () => {
    const { startEdit, editingCell } = setup();
    startEdit();
    expect(editingCell.value).toBeNull();
  });

  test("cancelEdit exits editing mode", () => {
    const { focusCell, startEdit, cancelEdit, editingCell } = setup();
    focusCell(0, "name");
    startEdit();
    cancelEdit();
    expect(editingCell.value).toBeNull();
  });

  test("completeEdit exits editing mode", () => {
    const { focusCell, startEdit, completeEdit, editingCell } = setup();
    focusCell(0, "name");
    startEdit();
    completeEdit();
    expect(editingCell.value).toBeNull();
  });

  test("completeEdit moves down when enterAction=next", () => {
    const { focusCell, startEdit, completeEdit, focusedCell } = setup({ enterAction: "next" });
    focusCell(0, "name");
    startEdit();
    completeEdit();
    expect(focusedCell.value?.rowIndex).toBe(1);
  });

  test("clearFocus clears both focus and edit", () => {
    const { focusCell, startEdit, clearFocus, focusedCell, editingCell } = setup();
    focusCell(0, "name");
    startEdit();
    clearFocus();
    expect(focusedCell.value).toBeNull();
    expect(editingCell.value).toBeNull();
  });

  test("Escape clears focus in handleKeydown", () => {
    const { focusCell, handleKeydown, focusedCell } = setup();
    focusCell(0, "name");
    handleKeydown({ key: "Escape", preventDefault: vi.fn() } as any);
    expect(focusedCell.value).toBeNull();
  });

  test("disabled keyboard config ignores keydown", () => {
    const keyboardConfig = { value: { enabled: false } };
    const { focusCell, handleKeydown, focusedCell } = useTableKeyboard(
      keyboardConfig as any,
      () => columns as any,
      () => data as any,
    );
    focusCell(0, "name");
    handleKeydown({ key: "ArrowRight", preventDefault: vi.fn() } as any);
    // focus should not move because keyboard is disabled
    expect(focusedCell.value?.columnKey).toBe("name");
  });
});
