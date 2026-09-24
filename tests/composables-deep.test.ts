import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { ref } from "vue";
import { useCrudPageFilter } from "../src/composables/use-crud-page-filter";
import { useTableSort } from "../src/composables/use-table-sort";
import { useFormValidate } from "../src/composables/use-form-validate";
import { useTableRowHandlers } from "../src/composables/use-table-row-handlers";

afterEach(() => {
  document.body.innerHTML = "";
});

function makeCrudProps(overrides: Record<string, unknown> = {}) {
  return {
    filters: [] as unknown[],
    modelValue: {},
    pageSize: 20,
    showQueryButton: true,
    showResetButton: true,
    ...overrides,
  };
}

function makeEmit() {
  return vi.fn();
}

// ── useCrudPageFilter ─────────────────────────────────────────────

describe("useCrudPageFilter", () => {
  function setup(propsOverrides: Record<string, unknown> = {}) {
    const props = makeCrudProps(propsOverrides);
    const emit = makeEmit();
    const internalPage = ref(1);
    const result = useCrudPageFilter(props, emit, internalPage);
    return { props, emit, internalPage, ...result };
  }

  test("getFilterBindings returns correct shape for input type", () => {
    const { getFilterBindings } = setup({
      filters: [{ field: "name", type: "input", label: "Name" }],
    });
    const bindings = getFilterBindings({ field: "name", type: "input", label: "Name" } as any);
    expect(bindings).toHaveProperty("clearable");
    expect(bindings).toHaveProperty("variant");
    expect(bindings.variant).toBe("bordered");
    expect(bindings).toHaveProperty("size");
  });

  test("getFilterBindings for select type", () => {
    const opts = [{ label: "A", value: 1 }];
    const { getFilterBindings } = setup({
      filters: [{ field: "status", type: "select", options: opts }],
    });
    const bindings = getFilterBindings({
      field: "status",
      type: "select",
      options: opts,
    } as any);
    expect(bindings.options).toEqual(opts);
    expect(bindings).toHaveProperty("clearable");
  });

  test("getFilterBindings for checkbox type", () => {
    const opts = [{ label: "X", value: "x" }];
    const { getFilterBindings } = setup({
      filters: [{ field: "tags", type: "checkbox", options: opts }],
    });
    const bindings = getFilterBindings({
      field: "tags",
      type: "checkbox",
      options: opts,
      label: "Tags",
    } as any);
    expect(bindings.options).toEqual(opts);
    expect(bindings.label).toBe("Tags");
  });

  test("getFilterBindings for radio type", () => {
    const opts = [{ label: "M", value: "m" }];
    const { getFilterBindings } = setup({
      filters: [{ field: "gender", type: "radio", options: opts }],
    });
    const bindings = getFilterBindings({
      field: "gender",
      type: "radio",
      options: opts,
      label: "Gender",
    } as any);
    expect(bindings.options).toEqual(opts);
  });

  test("getFilterBindings for date type", () => {
    const { getFilterBindings } = setup({
      filters: [{ field: "created", type: "date" }],
    });
    const bindings = getFilterBindings({ field: "created", type: "date" } as any);
    expect(bindings).toHaveProperty("variant");
    expect(bindings).toHaveProperty("placeholder");
  });

  test("getFilterBindings for daterange type", () => {
    const { getFilterBindings } = setup({
      filters: [{ field: "range", type: "daterange" }],
    });
    const bindings = getFilterBindings({ field: "range", type: "daterange" } as any);
    expect(bindings).toHaveProperty("placeholder");
    expect(Array.isArray(bindings.placeholder)).toBe(true);
  });

  test("getFilterBindings for time type", () => {
    const { getFilterBindings } = setup({
      filters: [{ field: "clock", type: "time" }],
    });
    const bindings = getFilterBindings({ field: "clock", type: "time" } as any);
    expect(bindings).toHaveProperty("variant");
    expect(bindings).toHaveProperty("placeholder");
  });

  test("getFilterBindings for timerange type", () => {
    const { getFilterBindings } = setup({
      filters: [{ field: "tr", type: "timerange" }],
    });
    const bindings = getFilterBindings({ field: "tr", type: "timerange" } as any);
    expect(Array.isArray(bindings.placeholder)).toBe(true);
  });

  test("getFilterBindings for unknown type falls to default", () => {
    const { getFilterBindings } = setup({
      filters: [{ field: "x", type: "custom", props: { foo: 1 } }],
    });
    const bindings = getFilterBindings({
      field: "x",
      type: "custom",
      props: { foo: 1 },
    } as any);
    expect(bindings.foo).toBe(1);
  });

  test("handleReset clears values and resets enabled", () => {
    const props = makeCrudProps({
      filters: [{ field: "a", type: "input", enabled: true, showCheckbox: true }],
      modelValue: { a: "hello" },
    });
    const emit = makeEmit();
    const internalPage = ref(3);
    const { handleReset, enabledFilters, filterValues } = useCrudPageFilter(
      props,
      emit,
      internalPage,
    );

    enabledFilters.a = false;
    filterValues.a = "hello";

    handleReset();

    expect(filterValues.a).toBeUndefined();
    expect(emit).toHaveBeenCalledWith("update:modelValue", expect.any(Object));
    expect(emit).toHaveBeenCalledWith("reset");
    expect(internalPage.value).toBe(1);
  });
});

// ── useTableSort ──────────────────────────────────────────────────

describe("useTableSort", () => {
  function setupSort(
    data: Record<string, unknown>[] = [
      { id: 1, name: "c" },
      { id: 2, name: "a" },
      { id: 3, name: "b" },
    ],
    columns?: () => any[],
  ) {
    const emit = vi.fn();
    const isRemote = () => false;
    const getDataSource = () => data;
    return useTableSort(getDataSource, isRemote, emit, columns);
  }

  test("handleSort asc then desc then clears", () => {
    const { handleSort, sortStates, getSortOrder } = setupSort();
    handleSort("name");
    expect(sortStates.value).toHaveLength(1);
    expect(getSortOrder("name")).toBe("asc");

    handleSort("name");
    expect(getSortOrder("name")).toBe("desc");

    handleSort("name");
    expect(sortStates.value).toHaveLength(0);
  });

  test("handleSort with shift for multi-sort", () => {
    const { handleSort, sortStates } = setupSort();
    handleSort("name");
    handleSort("id", { shiftKey: true } as MouseEvent);
    expect(sortStates.value).toHaveLength(2);
    expect(sortStates.value[0].key).toBe("name");
    expect(sortStates.value[1].key).toBe("id");
  });

  test("multi-sort removes existing key on third click", () => {
    const { handleSort, sortStates } = setupSort();
    handleSort("name", { shiftKey: true } as MouseEvent);
    expect(sortStates.value).toHaveLength(1);
    expect(sortStates.value[0].order).toBe("asc");

    handleSort("name", { shiftKey: true } as MouseEvent);
    expect(sortStates.value).toHaveLength(1);
    expect(sortStates.value[0].order).toBe("desc");

    handleSort("name", { shiftKey: true } as MouseEvent);
    expect(sortStates.value).toHaveLength(0);
  });

  test("sortBy sets specific order", () => {
    const { sortBy, getSortOrder, sortStates } = setupSort();
    sortBy("name", "desc");
    expect(sortStates.value).toHaveLength(1);
    expect(getSortOrder("name")).toBe("desc");
  });

  test("clearSort resets", () => {
    const { sortBy, clearSort, sortStates } = setupSort();
    sortBy("name", "asc");
    expect(sortStates.value).toHaveLength(1);
    clearSort();
    expect(sortStates.value).toHaveLength(0);
  });

  test("defaultCompare handles null values", () => {
    const data = [
      { id: 1, name: "a" },
      { id: 2, name: null },
      { id: 3, name: "b" },
    ];
    const { sortedData, sortBy } = setupSort(data);
    sortBy("name", "asc");
    const result = sortedData.value;
    expect(result[0].name).toBeNull();
    expect(result[1].name).toBe("a");
    expect(result[2].name).toBe("b");
  });

  test("defaultCompare handles string values", () => {
    const data = [
      { id: 1, name: "banana" },
      { id: 2, name: "apple" },
      { id: 3, name: "cherry" },
    ];
    const { sortedData, sortBy } = setupSort(data);
    sortBy("name", "asc");
    const names = sortedData.value.map((r) => r.name);
    expect(names).toEqual(["apple", "banana", "cherry"]);
  });

  test("sortedData with custom sortMethod", () => {
    const data = [
      { id: 1, val: 10 },
      { id: 2, val: 2 },
      { id: 3, val: 30 },
    ];
    const customSort = (a: Record<string, unknown>, b: Record<string, unknown>) =>
      (a.val as number) - (b.val as number);
    const columns = () => [{ key: "val", title: "Val", sortMethod: customSort }];
    const { sortedData, sortBy } = setupSort(data, columns);
    sortBy("val", "asc");
    expect(sortedData.value.map((r) => r.val)).toEqual([2, 10, 30]);
  });
});

// ── useFormValidate ───────────────────────────────────────────────

describe("useFormValidate", () => {
  test("validateField returns null for valid field", async () => {
    const rules = { name: { required: true, message: "required" } };
    const model = { name: "Alice" };
    const { validateField } = useFormValidate(rules, model);
    const err = await validateField("name");
    expect(err).toBeNull();
  });

  test("validateField returns error for invalid field", async () => {
    const rules = { name: { required: true, message: "name is required" } };
    const model = { name: "" };
    const { validateField } = useFormValidate(rules, model);
    const err = await validateField("name");
    expect(err).not.toBeNull();
    expect(err!.message).toContain("required");
  });

  test("clearValidate with fields array clears specific errors", () => {
    const rules = { a: { required: true }, b: { required: true } };
    const model = { a: "", b: "" };
    const { errors, clearValidate } = useFormValidate(rules, model);
    errors.a = [{ message: "err", field: "a" }];
    errors.b = [{ message: "err", field: "b" }];

    clearValidate(["a"]);
    expect(errors.a).toEqual([]);
    expect(errors.b).toHaveLength(1);
  });

  test("clearValidate without fields clears all errors", () => {
    const rules = { a: { required: true }, b: { required: true } };
    const model = { a: "", b: "" };
    const { errors, clearValidate } = useFormValidate(rules, model);
    errors.a = [{ message: "err", field: "a" }];
    errors.b = [{ message: "err", field: "b" }];

    clearValidate();
    expect(errors.a).toEqual([]);
    expect(errors.b).toEqual([]);
  });

  test("registerItem and unregisterItem manage items list", () => {
    const { items, registerItem, unregisterItem } = useFormValidate({}, {});
    const item1 = {
      validate: vi.fn(),
      resetField: vi.fn(),
      clearValidate: vi.fn(),
      prop: "x",
      modelValue: "v",
    };
    const item2 = {
      validate: vi.fn(),
      resetField: vi.fn(),
      clearValidate: vi.fn(),
      prop: "y",
      modelValue: "v2",
    };

    registerItem(item1 as any);
    registerItem(item2 as any);
    expect(items.value).toHaveLength(2);

    unregisterItem(item1 as any);
    expect(items.value).toHaveLength(1);
    expect(items.value[0].prop).toBe("y");
  });
});

// ── useTableRowHandlers ──────────────────────────────────────────

describe("useTableRowHandlers", () => {
  function setupHandlers(opts: Record<string, unknown> = {}) {
    const emit = vi.fn() as any;
    const editingCell = ref<{ rowIndex: number; columnKey: string } | null>(null);
    const displayData = [
      { id: 1, name: "Alice" },
      { id: 2, name: "Bob" },
    ];
    const leafColumns = [
      { key: "id", title: "ID" },
      { key: "name", title: "Name", editor: "input" as const },
    ];
    const internalData = [...displayData];
    const defaultOpts = {
      getDisplayData: () => displayData,
      getLeafColumns: () => leafColumns,
      getInternalData: () => internalData,
      setInternalData: (rows: any[]) => {
        internalData.length = 0;
        internalData.push(...rows);
      },
      editingCell,
      handleEditSave: vi.fn(),
      ...opts,
    };
    const { handleCellClick, handleCellDblClick, handleRowDragEnd } = useTableRowHandlers(
      defaultOpts,
      emit,
    );
    return {
      emit,
      editingCell,
      defaultOpts,
      handleCellClick,
      handleCellDblClick,
      handleRowDragEnd,
      internalData,
    };
  }

  test("handleCellClick with activeMethod returning false skips edit", () => {
    const { handleCellClick, editingCell } = setupHandlers({
      editConfig: {
        trigger: "click",
        activeMethod: () => false,
      },
    });
    const row = { id: 1, name: "Alice" };
    const column = { key: "name", title: "Name", editor: "input" as const };
    handleCellClick(row, column, 0);
    expect(editingCell.value).toBeNull();
  });

  test("handleCellClick with beforeEdit returning false skips edit", () => {
    const { handleCellClick, editingCell } = setupHandlers({
      editConfig: {
        trigger: "click",
        beforeEdit: () => false,
      },
    });
    const row = { id: 1, name: "Alice" };
    const column = { key: "name", title: "Name", editor: "input" as const };
    handleCellClick(row, column, 0);
    expect(editingCell.value).toBeNull();
  });

  test("handleCellDblClick with editConfig trigger dblclick enters edit", () => {
    const { handleCellDblClick, editingCell } = setupHandlers({
      editConfig: { trigger: "dblclick" },
    });
    const row = { id: 1, name: "Alice" };
    const column = { key: "name", title: "Name", editor: "input" as const };
    handleCellDblClick(row, column, 0);
    expect(editingCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
  });

  test("handleRowDragEnd with onDragEnd returning false does not change data", () => {
    const { handleRowDragEnd, emit, internalData } = setupHandlers({
      rowDrag: { onDragEnd: () => false },
    });
    const originalData = [...internalData];
    handleRowDragEnd({
      dragRow: internalData[0],
      dropRow: internalData[1],
      oldIndex: 0,
      newIndex: 1,
    });
    expect(internalData).toEqual(originalData);
    expect(emit).not.toHaveBeenCalled();
  });

  test("handleRowDragEnd with onDragEnd returning new data updates data", () => {
    const newData = [
      { id: 2, name: "Bob" },
      { id: 1, name: "Alice" },
    ];
    const { handleRowDragEnd, internalData } = setupHandlers({
      rowDrag: { onDragEnd: () => newData },
    });
    handleRowDragEnd({
      dragRow: internalData[0],
      dropRow: internalData[1],
      oldIndex: 0,
      newIndex: 1,
    });
    expect(internalData).toEqual(newData);
  });
});
